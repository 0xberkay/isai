"""Dosya künyesi: EXIF, XMP, IPTC, PNG metin alanları, ICC, kapsayıcı yapısı ve gizli veri izleri."""

import re
from collections import OrderedDict

NOISE_GROUPS = {"ExifTool", "System", "SourceFile", "File", "Composite", "JUMBF", "CBOR", "ICC-header", "ICC_Profile", "ICC_Profile:ProfileDescription"}
CAMERA_GROUPS = {"IFD0", "ExifIFD"}
SOFTWARE_FIELDS = {
    "Software": "Software", "CreatorTool": "CreatorTool", "OriginatingProgram": "IPTC", "ProcessingSoftware": "ProcessingSoftware",
    "HistorySoftwareAgent": "Geçmiş aracı", "EncodingApplication": "Kodlayıcı", "CompressorName": "Sıkıştırıcı",
}
PNG_STRUCTURAL = {"ImageWidth", "ImageHeight", "BitDepth", "ColorType", "Compression", "Filter", "Interlace", "BitsPerSample", "ColorComponents", "EncodingProcess"}
PNG_CHUNK_LABELS = {
    "IHDR": "başlık", "IDAT": "piksel verisi", "IEND": "son", "PLTE": "palet", "tRNS": "saydamlık", "tEXt": "metin", "zTXt": "sıkıştırılmış metin",
    "iTXt": "uluslararası metin", "iCCP": "ICC profili", "sRGB": "sRGB", "gAMA": "gama", "cHRM": "kromatiklik", "eXIf": "EXIF", "pHYs": "çözünürlük",
    "tIME": "zaman", "caBX": "C2PA", "c2pa": "C2PA", "jumb": "C2PA", "sPLT": "önerilen palet", "bKGD": "arka plan", "hIST": "histogram", "oFFs": "konum",
}
FIELD_LABELS = {
    ("XMP-xmp", "CreatorTool"): "Oluşturan araç", ("XMP-xmp", "CreateDate"): "Oluşturma tarihi", ("XMP-xmp", "ModifyDate"): "Değiştirme tarihi",
    ("XMP-xmp", "MetadataDate"): "Metadata tarihi", ("XMP-xmp", "Rating"): "Puan", ("XMP-xmp", "Label"): "Etiket", ("XMP-xmp", "Marked"): "İşaretli",
    ("XMP-dc", "Creator"): "Yaratıcı", ("XMP-dc", "Description"): "Açıklama", ("XMP-dc", "Title"): "Başlık", ("XMP-dc", "Subject"): "Etiketler",
    ("XMP-dc", "Rights"): "Haklar", ("XMP-dc", "Publisher"): "Yayıncı", ("XMP-dc", "Format"): "Biçim",
    ("XMP-xmpRights", "Marked"): "Telif işaretli", ("XMP-xmpRights", "WebStatement"): "Lisans adresi", ("XMP-xmpRights", "UsageTerms"): "Kullanım şartları",
    ("XMP-photoshop", "Credit"): "Kredi", ("XMP-photoshop", "Source"): "Kaynak", ("XMP-photoshop", "Headline"): "Manşet",
    ("XMP-photoshop", "DateCreated"): "Oluşturma tarihi", ("XMP-photoshop", "ColorMode"): "Renk modu", ("XMP-photoshop", "AuthorsPosition"): "Yazarın konumu",
    ("XMP-photoshop", "CaptionWriter"): "Başlık yazarı", ("XMP-photoshop", "Instructions"): "Talimatlar", ("XMP-photoshop", "City"): "Şehir", ("XMP-photoshop", "Country"): "Ülke",
    ("XMP-iptcExt", "DigitalSourceType"): "Dijital kaynak türü", ("XMP-iptcExt", "AISystemUsed"): "Kullanılan AI sistemi",
    ("XMP-iptcExt", "AISystemVersionUsed"): "AI sürümü", ("XMP-iptcExt", "AIPromptInformation"): "AI prompt bilgisi", ("XMP-iptcExt", "AIPromptWriterName"): "AI prompt yazarı",
    ("XMP-x", "XMPToolkit"): "XMP araç seti", ("XMP-xmpMM", "HistorySoftwareAgent"): "Geçmiş araçları", ("XMP-xmpMM", "DocumentID"): "Belge kimliği",
    ("XMP-xmpMM", "OriginalDocumentID"): "Özgün belge kimliği", ("XMP-xmpMM", "DerivedFrom"): "Türetildiği belge",
}
IPTC_LABELS = {
    "By-line": "Yazar", "By-lineTitle": "Yazarın unvanı", "Credit": "Kredi", "Source": "Kaynak", "Caption-Abstract": "Açıklama", "Headline": "Manşet",
    "Keywords": "Etiketler", "CopyrightNotice": "Telif hakkı", "DateCreated": "Tarih", "TimeCreated": "Saat", "OriginatingProgram": "Üreten yazılım",
    "ProgramVersion": "Program sürümü", "City": "Şehir", "Country-PrimaryLocationName": "Ülke", "SpecialInstructions": "Talimatlar", "ObjectName": "Nesne adı",
    "Category": "Kategori", "Writer-Editor": "Editör", "FixtureId": "Çekim kimliği", "DigitalCreationDate": "Dijital oluşturma tarihi",
}
AI_FIELDS = {"AISystemUsed", "AISystemVersionUsed", "AIPromptInformation", "AIPromptWriterName"}
COLOR_TYPES = {"0": "gri", "2": "RGB", "3": "paletli", "4": "gri + alfa", "6": "RGB + alfa"}
COLOR_SPACES = {1: "sRGB", 2: "Adobe RGB", 65535: "kalibre değil"}


def _txt(value) -> str:
    if isinstance(value, list):
        return ", ".join(_txt(v) for v in value)
    if isinstance(value, dict):
        return ", ".join(f"{k}={_txt(v)}" for k, v in value.items())
    return str(value)


def _short(text: str, limit: int) -> str:
    return text if len(text) <= limit else f"{text[:limit].rstrip()}… (+{len(text) - limit} karakter)"


def _num(value):
    try:
        return float(str(value).split()[0])
    except (ValueError, IndexError):
        return None


def _shutter(value) -> str | None:
    seconds = _num(value)
    if seconds is None or seconds <= 0:
        return None
    return f"1/{round(1 / seconds)} sn" if seconds < 1 else f"{seconds:g} sn"


def _date(value) -> str | None:
    text = str(value).strip()
    if not text:
        return None
    match = re.match(r"^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?", text)
    if match:
        year, month, day, hour, minute, second = match.groups()
        return f"{year}-{month}-{day} {hour}:{minute}" + (f":{second}" if second else "")
    match = re.match(r"^(\d{4}):(\d{2}):(\d{2})$", text)
    return f"{match[1]}-{match[2]}-{match[3]}" if match else text[:40]


def _pick(exif: dict, groups: set[str], field: str):
    for key, value in exif.items():
        group, _, name = key.partition(":")
        if name == field and group in groups and _txt(value).strip():
            return value
    return None


def _icc(exif: dict) -> str | None:
    for key, value in exif.items():
        if key.endswith(":ProfileDescription") or key == "ICC_Profile:ProfileDescription":
            text = _txt(value).strip()
            if text:
                return text
    return None


def _coord(lat, lat_ref, lon, lon_ref) -> dict | None:
    latitude, longitude = _num(lat), _num(lon)
    if latitude is None or longitude is None:
        return None
    if str(lat_ref or "N").strip().upper().startswith("S"):
        latitude = -latitude
    if str(lon_ref or "E").strip().upper().startswith("W"):
        longitude = -longitude
    return {"lat": round(latitude, 6), "lon": round(longitude, 6)}


def _dpi(exif: dict, image) -> list[int] | None:
    try:
        raw = image.info.get("dpi")
        if raw and all(16 <= float(v) <= 2400 for v in raw):
            return [round(float(v)) for v in raw]
    except (TypeError, ValueError):
        pass
    unit = _num(_pick(exif, {"JFIF", "IFD0"}, "ResolutionUnit") or 0)
    xres = _num(_pick(exif, {"JFIF", "IFD0"}, "XResolution"))
    yres = _num(_pick(exif, {"JFIF", "IFD0"}, "YResolution"))
    if unit in (1, 2) and xres and yres and xres > 1 and yres > 1:
        factor = 2.54 if unit == 2 else 1  # cm -> inç
        return [round(xres * factor), round(yres * factor)]
    return None


def _jpeg(raw: bytes) -> dict:
    parts: OrderedDict[str, dict] = OrderedDict()
    progressive = False

    def add(ident: str, label: str, size: int) -> None:
        entry = parts.setdefault(f"{ident} {label}".strip(), {"id": ident, "label": label, "count": 0, "bytes": 0})
        entry["count"] += 1
        entry["bytes"] += size

    i = 2
    while i + 3 < len(raw):
        if raw[i] != 0xFF:
            break
        while i < len(raw) and raw[i] == 0xFF:
            i += 1
        if i >= len(raw):
            break
        marker = raw[i]
        i += 1
        if marker == 0xD9:
            break
        if marker == 0x01 or 0xD0 <= marker <= 0xD7 or marker == 0xD8:
            continue
        if i + 2 > len(raw):
            break
        length = int.from_bytes(raw[i:i + 2], "big")
        head = raw[i + 2:i + min(length, 40)]
        i += length
        if marker == 0xDA:
            add("SOS", "taranmış veri", 0)
            break
        if 0xE0 <= marker <= 0xEF:
            n = marker - 0xE0
            label = {0: "JFIF" if head.startswith(b"JFIF") else "", 11: "JUMBF (C2PA)", 13: "IPTC/Photoshop" if head.startswith(b"Photoshop") else "", 14: "Adobe"}.get(n, "")
            if n == 1:
                label = "EXIF" if head.startswith(b"Exif") else "XMP" if b"xap" in head else ""
            elif n == 2 and head.startswith(b"ICC_PROFILE"):
                label = "ICC"
            add(f"APP{n}", label, max(0, length -2))
        elif marker == 0xFE:
            add("COM", "yorum", max(0, length -2))
        elif marker == 0xC2:
            progressive = True
            add("SOF2", "ilerlemeli JPEG", 0)
        elif marker == 0xC0:
            add("SOF0", "taban JPEG", 0)
        elif marker == 0xDB:
            add("DQT", "nicemleme tablosu", 0)
        elif marker == 0xC4:
            add("DHT", "Huffman tablosu", 0)
        elif marker == 0xDD:
            add("DRI", "yeniden başlatma aralığı", 0)
    eoi = raw.rfind(b"\xff\xd9")
    trailing = max(0, len(raw) - (eoi + 2)) if eoi > 0 else 0
    return {"container": "JPEG", "parts": list(parts.values()), "trailing": trailing, "progressive": progressive}


def _png(raw: bytes) -> dict:
    parts: OrderedDict[str, dict] = OrderedDict()
    i, end = 8, len(raw)
    while i + 12 <= len(raw):
        length = int.from_bytes(raw[i:i + 4], "big")
        name = raw[i + 4:i + 8].decode("latin1")
        entry = parts.setdefault(name, {"id": name, "label": PNG_CHUNK_LABELS.get(name, ""), "count": 0, "bytes": 0})
        entry["count"] += 1
        entry["bytes"] += length
        i += 12 + length
        if name == "IEND":
            end = min(i, len(raw))
            break
    else:
        end = len(raw)
    return {"container": "PNG", "parts": list(parts.values()), "trailing": max(0, len(raw) - end), "progressive": False}


def _webp(raw: bytes) -> dict:
    parts: OrderedDict[str, dict] = OrderedDict()
    labels = {"VP8 ": "kayıplı veri", "VP8L": "kayıpsız veri", "VP8X": "uzantılı başlık", "ICCP": "ICC profili", "EXIF": "EXIF", "XMP ": "XMP", "ALPH": "saydamlık", "ANIM": "animasyon", "ANMF": "kare"}
    i = 12
    while i + 8 <= len(raw):
        name = raw[i:i + 4].decode("latin1")
        size = int.from_bytes(raw[i + 4:i + 8], "little")
        entry = parts.setdefault(name, {"id": name.strip(), "label": labels.get(name, ""), "count": 0, "bytes": 0})
        entry["count"] += 1
        entry["bytes"] += size
        i += 8 + size + (size & 1)
    declared = 8 + int.from_bytes(raw[4:8], "little") if len(raw) >= 8 else len(raw)
    return {"container": "WebP", "parts": list(parts.values()), "trailing": max(0, len(raw) - declared), "progressive": False}


def _format(image, raw: bytes) -> str:
    if image.format:
        return "JPEG" if image.format == "MPO" else image.format
    head = raw[:16]
    if head.startswith(b"\x89PNG\r\n\x1a\n"):
        return "PNG"
    if head.startswith(b"\xff\xd8"):
        return "JPEG"
    if head[:4] == b"RIFF" and head[8:12] == b"WEBP":
        return "WebP"
    if head[:6] in (b"GIF87a", b"GIF89a"):
        return "GIF"
    if head[4:8] == b"ftyp":
        return "AVIF" if b"avif" in head or b"avis" in head else "HEIF"
    if head[:2] in (b"II", b"MM"):
        return "TIFF"
    if head[:2] == b"BM":
        return "BMP"
    return "bilinmiyor"


def structure(raw: bytes, image) -> dict:
    try:
        if raw[:8] == b"\x89PNG\r\n\x1a\n":
            return _png(raw)
        if raw[:2] == b"\xff\xd8":
            return _jpeg(raw)
        if raw[:4] == b"RIFF" and raw[8:12] == b"WEBP":
            return _webp(raw)
    except (IndexError, ValueError):
        pass
    return {"container": (image.format or "bilinmiyor"), "parts": [], "trailing": 0, "progressive": False}


def summarize(image, exif: dict, raw: bytes) -> dict:
    """exiftool çıktısını (G1 gruplu) kullanıcıya gösterilecek künyeye çevirir."""
    camera = {}
    taken = _pick(exif, CAMERA_GROUPS, "DateTimeOriginal") or _pick(exif, {"XMP-photoshop"}, "DateCreated") or _pick(exif, {"XMP-xmp"}, "CreateDate")
    make = _pick(exif, CAMERA_GROUPS, "Make")
    model = _pick(exif, CAMERA_GROUPS, "Model")
    if make or model or _pick(exif, CAMERA_GROUPS, "ExposureTime") or _pick(exif, CAMERA_GROUPS, "LensModel"):
        if make:
            camera["make"] = _txt(make).strip()
        if model:
            camera["model"] = _txt(model).strip()
        if lens := _pick(exif, CAMERA_GROUPS | {"Composite"}, "LensModel"):
            camera["lens"] = _txt(lens).strip()
        if exposure := _shutter(_pick(exif, CAMERA_GROUPS, "ExposureTime")):
            camera["exposure"] = exposure
        if (fnum := _num(_pick(exif, CAMERA_GROUPS, "FNumber"))) and fnum > 0:
            camera["aperture"] = f"f/{fnum:g}"
        if iso := _pick(exif, CAMERA_GROUPS, "ISO"):
            camera["iso"] = f"ISO {_txt(iso).strip()}"
        if (focal := _num(_pick(exif, CAMERA_GROUPS, "FocalLength"))) and focal > 0:
            camera["focal"] = f"{focal:g} mm"
            focal35 = _num(_pick(exif, CAMERA_GROUPS | {"Composite"}, "FocalLength35efl") or _pick(exif, CAMERA_GROUPS, "FocalLengthIn35mmFormat"))
            if focal35 and abs(focal35 - focal) > 0.5:
                camera["focal35"] = f"{focal35:g} mm"
        if taken:
            camera["taken"] = _date(taken)
        for key, field in (("software", "Software"), ("artist", "Artist"), ("copyright", "Copyright"), ("description", "ImageDescription")):
            if value := _pick(exif, CAMERA_GROUPS, field):
                camera[key] = _txt(value).strip()[:300]
    if make and model and model.lower().startswith(make.lower()):
        camera["title"] = model
    elif make or model:
        camera["title"] = " ".join(x for x in (make, model) if x)
    if not (make or model):
        camera.pop("title", None)

    gps = _coord(_pick(exif, {"GPS"}, "GPSLatitude"), _pick(exif, {"GPS"}, "GPSLatitudeRef"), _pick(exif, {"GPS"}, "GPSLongitude"), _pick(exif, {"GPS"}, "GPSLongitudeRef"))
    if gps and (alt := _num(_pick(exif, {"GPS", "Composite"}, "GPSAltitude"))) is not None:
        gps["altitude"] = round(alt, 1)

    software, xmp, iptc, png_text, claims, notes = [], [], [], [], [], []
    keywords: list[str] = []
    descriptions: list[str] = []
    for key, value in exif.items():
        group, sep, field = key.partition(":")
        if not sep or group in NOISE_GROUPS:
            continue
        text = _txt(value).strip()
        if not text:
            continue
        if group.startswith("XMP"):
            label = FIELD_LABELS.get((group, field))
            xmp.append({"field": key, "label": label, "value": _short(text, 400)})
            if field == "DigitalSourceType":
                source = text.rsplit("/", 1)[-1].strip()
                if source in ("trainedAlgorithmicMedia", "compositeWithTrainedAlgorithmicMedia", "algorithmicMedia"):
                    claims.append({"field": key, "value": text[:200], "source_type": source})
            if field in AI_FIELDS:
                claims.append({"field": key, "value": text[:200], "source_type": "AISystemUsed"})
            if field in ("Subject",) and isinstance(value, list):
                keywords += [str(v).strip() for v in value if str(v).strip()]
            if field in ("Description", "Title"):
                descriptions.append(text)
        elif group == "IPTC":
            if field in ("ApplicationRecordVersion", "OriginalApplicationRecordVersion", "CharacterSet", "CodedCharacterSet", "ReferenceService", "ReferenceDate", "TimeSent", "ReferenceNumber"):
                continue
            iptc.append({"field": key, "label": IPTC_LABELS.get(field, field), "value": _short(text, 400)})
            if field == "Keywords":
                keywords += [str(v).strip() for v in value] if isinstance(value, list) else [x.strip() for x in text.split(",") if x.strip()]
            if field in ("Caption-Abstract", "Headline"):
                descriptions.append(text)
        elif group == "PNG":
            if field in PNG_STRUCTURAL:
                continue
            png_text.append({"field": field, "label": field, "value": _short(text, 300)})
            if field in ("Description", "Comment", "Title"):
                descriptions.append(text)
        if field in SOFTWARE_FIELDS:
            software.append({"field": key, "value": _short(text, 200)})
        if field == "XPKeywords" and isinstance(value, str):
            keywords += [k.strip() for k in text.split(";") if k.strip()]

    if desc := _pick(exif, CAMERA_GROUPS, "ImageDescription"):
        descriptions.insert(0, _txt(desc).strip())
    if png_description := _pick(exif, {"PNG"}, "Description"):
        descriptions.insert(0, _txt(png_description).strip())
    description = next((d for d in descriptions if d), None)
    keywords = list(dict.fromkeys(k for k in keywords if k))

    icc = _icc(exif)
    struct = structure(raw, image)
    frames = getattr(image, "n_frames", 1) or 1
    color_type = _pick(exif, {"PNG"}, "ColorType")
    color_space = _num(_pick(exif, CAMERA_GROUPS, "ColorSpace"))
    bits = _num(_pick(exif, {"File"}, "BitsPerSample") or _pick(exif, {"PNG"}, "BitDepth"))
    mode = image.mode
    alpha = mode in ("RGBA", "LA", "PA") or "transparency" in image.info or color_type in ("4", "6")
    if icc:
        color = icc
    elif color_space in COLOR_SPACES:
        color = COLOR_SPACES[color_space]
    elif color_type is not None and str(color_type) in COLOR_TYPES:
        color = COLOR_TYPES[str(color_type)]
    else:
        color = {"RGB": "RGB", "RGBA": "RGB + alfa", "L": "gri", "LA": "gri + alfa", "P": "paletli", "CMYK": "CMYK", "I;16": "16 bit gri"}.get(mode, mode)

    summary = {
        "format": _format(image, raw), "width": image.width, "height": image.height,
        "megapixels": round(image.width * image.height / 1e6, 1), "bytes": len(raw),
        "bits": int(bits) if bits else None, "color": color, "icc": icc, "dpi": _dpi(exif, image),
        "alpha": bool(alpha), "frames": frames, "animated": frames > 1, "progressive": struct.get("progressive", False),
    }
    markers = {
        "exif": any(k.partition(":")[0] in ("IFD0", "ExifIFD", "GPS") for k in exif),
        "xmp": bool(xmp), "iptc": bool(iptc), "icc": bool(icc), "png_text": bool(png_text),
        "gps": bool(gps), "c2pa": any(p["id"] in ("caBX", "c2pa", "jumb", "C2PA") or "JUMBF" in p["label"] or p["id"] == "APP11" for p in struct["parts"]),
    }
    if gps:
        notes.append({"level": "privacy", "text": f"Konum bilgisi içeriyor: {gps['lat']:.4f}, {gps['lon']:.4f}. Paylaşmadan önce kaldırmak isteyebilirsin."})
    personal = [f"{k.capitalize()} = {v}" for k, v in (("artist", camera.get("artist")), ("copyright", camera.get("copyright"))) if v]
    if personal:
        notes.append({"level": "privacy", "text": "Kişiye ait künye: " + "; ".join(personal)[:200]})
    if struct.get("trailing", 0) > 8:
        notes.append({"level": "warn", "text": f"Görsel verisinin ardından {struct['trailing']:,} bayt daha var. Buraya gizli veri eklenmiş olabilir.".replace(",", ".")})
    if not any(markers[k] for k in ("exif", "xmp", "iptc", "icc", "c2pa", "png_text")):
        notes.append({"level": "info", "text": "Dosyada EXIF, XMP, IPTC veya C2PA bilgisi yok. Platformlar ve ekran görüntüleri bu bilgileri çoğu zaman siler; yokluğu bir şey kanıtlamaz."})

    groups: OrderedDict[str, dict] = OrderedDict()
    for key, value in exif.items():
        group, sep, field = key.partition(":")
        if not sep or group in NOISE_GROUPS or group.startswith("ICC") or group == "Photoshop":
            continue
        groups.setdefault(group, {})[field] = _short(_txt(value).strip(), 400)

    return {
        "summary": summary, "markers": markers, "camera": camera, "gps": gps, "software": software,
        "description": description, "keywords": keywords, "xmp": xmp, "iptc": iptc, "png": png_text,
        "taken": _date(taken) if taken else None, "structure": struct, "notes": notes,
        "ai_claims": claims, "groups": groups,
    }
