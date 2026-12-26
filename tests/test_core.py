import os
import io

import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw, PngImagePlugin

from isai import detectors, features, fusion, loader, provenance, screens
from isai.pipeline import Analyzer
from isai.server import create_app
from isai.watermark import WatermarkWorker
from isai.watermark.finder import PATTERNS, SynthIDFinder
from isai.watermark.finder.pattern_detector.patterns import load_info, load_patterns


def photo(w, h, seed=0):
    """Tonlara yayılan, pürüzsüz ama gürültülü sahte fotoğraf."""
    rng = np.random.default_rng(seed)
    base = np.asarray(Image.fromarray(rng.integers(0, 255, (6, 8, 3), np.uint8)).resize((w, h), Image.BICUBIC), float)
    return Image.fromarray(np.clip(base + rng.normal(0, 5, (h, w, 3)), 0, 255).astype(np.uint8))


def encode(image, fmt="PNG", **kw):
    b = io.BytesIO()
    image.save(b, fmt, **kw)
    return b.getvalue()


@pytest.fixture(scope="module")
def worker():
    w = WatermarkWorker()
    yield w
    w.close()


def test_finds_photos_inside_screenshot():
    page = Image.new("RGB", (1600, 1000), "#f4f4f4")
    draw = ImageDraw.Draw(page)
    for i in range(20):
        draw.text((60, 60 + i * 40), "Bu bir arayüz metnidir ve fotoğraf değildir " * 2, fill="black")
    page.paste(photo(700, 500), (800, 200))
    (x, y, w, h), = screens.find_panels(page)
    assert abs(x - 800) < 25 and abs(y - 200) < 25 and abs(w - 700) < 50 and abs(h - 500) < 50


def test_plain_photo_and_text_page_have_no_panels():
    assert screens.find_panels(photo(1200, 800)) == []
    page = Image.new("RGB", (1200, 900), "white")
    draw = ImageDraw.Draw(page)
    for i in range(50):
        draw.text((20, 15 + i * 17), "yalnızca metin " * 12, fill="black")
    assert screens.find_panels(page) == []


def test_a1111_parameters(worker):
    info = PngImagePlugin.PngInfo()
    info.add_text("parameters", "a cat, masterpiece\nNegative prompt: blurry\nSteps: 28, Sampler: Euler a, CFG scale: 7, Seed: 42, Size: 512x512, Model: dreamshaper")
    raw = encode(photo(256, 256), pnginfo=info)
    original, image = loader.open_image(raw)
    params = provenance.inspect(raw, original)["params"]
    assert params["prompt"] == "a cat, masterpiece" and params["seed"] == "42" and params["model"] == "dreamshaper"
    assert worker.request("scan", image, raw)["metadata"] == "stable-diffusion"


def test_generator_name_only_counts_in_creator_fields():
    assert provenance.generators_in("Made with Google AI") == ["Google AI"]
    info = PngImagePlugin.PngInfo()
    info.add_text("Description", "Midjourney hakkında bir yazı için kapak")
    raw = encode(photo(128, 128), pnginfo=info)
    assert provenance.inspect(raw, loader.open_image(raw)[0])["generators"] == []


def test_clean_image_has_no_marks_and_worker_survives(worker):
    image = photo(640, 480)
    for _ in range(2):
        r = worker.request("scan", image, encode(image))
        assert not (r["metadata"] or r["invisible"] or r["visible"] or r["bytedance"] or r["errors"])
        assert all(s["score"] < s["threshold"] for s in r["synthid"])
    worker.proc.kill()
    worker.proc.wait()
    assert worker.request("scan", image)["errors"] == []


def test_c2pa_summary_prefers_edit():
    source = "http://cv.iptc.org/newscodes/digitalsourcetype/"
    store = {"active_manifest": "a", "validation_state": "Valid", "manifests": {"a": {"assertions": [{"label": "c2pa.actions.v2", "data": {"actions": [
        {"action": "c2pa.created", "digitalSourceType": source + "digitalCapture"},
        {"action": "c2pa.edited", "digitalSourceType": source + "compositeWithTrainedAlgorithmicMedia", "softwareAgent": {"name": "X"}}]}}]}}}
    assert provenance.summarize_c2pa(store)["ai"] == "edited"


def test_fusion_is_monotonic_and_survives_missing_models():
    ids = fusion.CALIBRATION["weights"]
    assert fusion.fuse({k: 9 for k in ids}) > 0.95 and fusion.fuse({k: -9 for k in ids}) < 0.05
    strongest = max(ids, key=ids.get)
    assert fusion.fuse({strongest: 9}) > 0.9 and fusion.fuse({}) is None


def test_verdict_marks_beat_models():
    assert fusion.verdict(0.01, [{"kind": "generated"}]) == "proven_ai"
    assert fusion.verdict(0.01, []) == "likely_real" and fusion.verdict(None, []) == "unknown"


def test_loader_rejects_bad_input():
    for raw in (b"", b"merhaba", encode(photo(64, 64))[:200]):
        with pytest.raises(loader.InputError):
            loader.open_image(raw)
    for url in ("http://127.0.0.1/x.png", "http://localhost:7860/", "http://192.168.1.1/a", "http://[::1]/", "file:///etc/passwd"):
        with pytest.raises(loader.InputError):
            loader.fetch(url)


class Fake:
    def logits(self, images):
        return [6.0] * len(images)


@pytest.fixture(scope="module")
def client():
    analyzer = Analyzer()
    analyzer.models = {"commfor": Fake()}
    analyzer.ready.set()
    with TestClient(create_app(analyzer, load=False), base_url="http://127.0.0.1:7860") as c:
        yield c


def test_api_analyze_and_crop(client):
    raw = encode(photo(400, 300), "JPEG", quality=85)
    r = client.post("/api/analyze", files={"file": raw}, data={"crop": "10,10,200,150"}).json()
    assert r["verdict"] == "likely_ai" and r["crop"] == [10, 10, 200, 150] and "ela" in r["layers"]
    assert abs(r["file"]["jpeg_quality"] - 85) <= 3
    assert client.post("/api/analyze", files={"file": raw}, data={"crop": "a,b"}).status_code == 400
    assert client.post("/api/analyze", files={"file": b"x"}).status_code == 400
    assert client.post("/api/analyze").status_code == 400


def test_api_refuses_other_origins(client):
    assert client.post("/api/screenshot", headers={"origin": "https://kotu.example"}).status_code == 403
    assert client.get("/api/status", headers={"host": "kotu.example"}).status_code == 403
    assert client.get("/api/status", headers={"sec-fetch-site": "cross-site"}).status_code == 403


def test_api_allows_only_the_site_origin(client):
    site = {"origin": "http://localhost:7861", "sec-fetch-site": "cross-site"}
    r = client.get("/api/status", headers=site)
    assert r.status_code == 200 and r.headers["access-control-allow-origin"] == site["origin"]
    r = client.post("/api/analyze", files={"file": b"x"}, headers=site)
    assert r.status_code == 400 and r.headers["access-control-allow-origin"] == site["origin"]
    r = client.get("/api/status", headers={**site, "origin": "http://localhost:5173"})
    assert r.status_code == 403 and "access-control-allow-origin" not in r.headers


def test_openai_check_hides_filename_and_reports(monkeypatch):
    import httpx

    from isai import official

    raw = encode(photo(64, 64))
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    with pytest.raises(loader.InputError):
        official.check_openai(raw)
    monkeypatch.setenv("OPENAI_API_KEY", "test")

    def reply(request):
        assert request.headers["authorization"] == "Bearer test" and b'filename="image"' in request.read()
        return httpx.Response(200, json={"results": [{"type": "c2pa", "outcome": "not_detected"}, {"type": "synthid", "outcome": "detected"}]})

    assert official.check_openai(raw, httpx.MockTransport(reply))["detected"]
    with pytest.raises(loader.InputError, match="sınırı"):
        official.check_openai(raw, httpx.MockTransport(lambda r: httpx.Response(429)))


def test_trust_list_loads():
    assert provenance.read_c2pa(encode(photo(64, 64)), "PNG") is None


def test_env_file_parsing_and_priority(tmp_path, monkeypatch):
    from isai import env

    values = env.parse('A=1\nexport B="iki kelime"\nC=üç # yorum\n# D=4\nE=\nF=\'x\'\n')
    assert values == {"A": "1", "B": "iki kelime", "C": "üç", "F": "x"}
    (tmp_path / ".env").write_text("ISAI_TEST_KEY=dosyadan\n", "utf-8")
    monkeypatch.chdir(tmp_path)
    monkeypatch.delenv("ISAI_TEST_KEY", raising=False)
    env.load()
    assert os.environ["ISAI_TEST_KEY"] == "dosyadan"
    monkeypatch.setenv("ISAI_TEST_KEY", "ortamdan")
    monkeypatch.delenv("ISAI_TEST_KEY")
    monkeypatch.setenv("ISAI_TEST_KEY", "ortamdan")
    env.load()
    assert os.environ["ISAI_TEST_KEY"] == "ortamdan"


def test_metadata_summary_camera_claims_and_gps():
    from isai import metadata

    exif = {
        "IFD0:Make": "Canon", "IFD0:Model": "Canon EOS R5", "IFD0:Software": "Adobe Lightroom 15", "IFD0:Artist": "Ayşe",
        "ExifIFD:ExposureTime": "0.004", "ExifIFD:FNumber": "2.8", "ExifIFD:ISO": "400", "ExifIFD:FocalLength": "50",
        "ExifIFD:DateTimeOriginal": "2026:01:02 03:04:05",
        "GPS:GPSLatitude": "36.8", "GPS:GPSLongitude": "30.7", "GPS:GPSLatitudeRef": "N", "GPS:GPSLongitudeRef": "E",
        "XMP-iptcExt:DigitalSourceType": "http://cv.iptc.org/newscodes/digitalsourcetype/compositeWithTrainedAlgorithmicMedia",
        "XMP-dc:Subject": ["travel", "kule"], "IPTC:Keywords": ["travel", "tarih"], "XMP-xmp:CreatorTool": "Adobe Photoshop 26.0",
    }
    meta = metadata.summarize(Image.new("RGB", (1200, 800)), exif, b"\xff\xd8\xff\xd9")
    camera = meta["camera"]
    assert camera["title"] == "Canon EOS R5" and camera["exposure"] == "1/250 sn"
    assert camera["aperture"] == "f/2.8" and camera["iso"] == "ISO 400" and camera["focal"] == "50 mm"
    assert camera["taken"] == "2026-01-02 03:04:05" and camera["artist"] == "Ayşe"
    assert meta["gps"] == {"lat": 36.8, "lon": 30.7}
    assert any("Konum" in note["text"] for note in meta["notes"])
    assert [claim["source_type"] for claim in meta["ai_claims"]] == ["compositeWithTrainedAlgorithmicMedia"]
    assert meta["keywords"] == ["travel", "kule", "tarih"]
    assert [item["value"] for item in meta["software"]] == ["Adobe Lightroom 15", "Adobe Photoshop 26.0"]
    for key in ("exif", "xmp", "iptc", "gps"):
        assert meta["markers"][key]
    assert "ICC" not in meta["groups"] and meta["groups"]["IFD0"]["Make"] == "Canon"


def test_exif_read_end_to_end_and_trailing_bytes():
    from isai import provenance

    image = photo(640, 480)
    exif = Image.Exif()
    exif[0x010F] = "Nikon"
    exif[0x0110] = "Z6_2"
    exif[0x0131] = "Adobe Photoshop 26.0"
    exif[0x013B] = "Deniz"
    exif[0x9003] = "2025:07:14 21:03:11"
    exif[0x829A] = 0.002
    exif[0x829D] = 4.0
    exif[0x8827] = 800
    exif[0x920A] = 35.0
    raw = encode(image, "JPEG", quality=92, exif=exif.tobytes())
    meta = provenance.inspect(raw, loader.open_image(raw)[0])["metadata"]
    assert meta["summary"]["format"] == "JPEG" and meta["markers"]["exif"]
    assert meta["camera"]["title"] == "Nikon Z6_2"
    assert meta["camera"]["exposure"] == "1/500 sn" and meta["camera"]["iso"] == "ISO 800"
    assert meta["software"][0]["value"] == "Adobe Photoshop 26.0"
    assert meta["summary"]["dpi"] is None or len(meta["summary"]["dpi"]) == 2

    padded = raw + b"gizli-veri!" * 4
    meta = provenance.inspect(padded, loader.open_image(padded)[0])["metadata"]
    assert meta["structure"]["trailing"] == 44
    assert any(n["level"] == "warn" and "44" in n["text"] for n in meta["notes"])


def test_png_structure_and_text_chunks():
    from isai import metadata, provenance

    info = PngImagePlugin.PngInfo()
    info.add_text("parameters", "a cat\nSteps: 28, Sampler: Euler a, CFG scale: 7, Seed: 42, Model: dreamshaper, Size: 512x512")
    info.add_text("Comment", "deneme")
    raw = encode(photo(128, 128), pnginfo=info)
    origin = provenance.inspect(raw, loader.open_image(raw)[0])
    meta = origin["metadata"]
    ids = [part["id"] for part in meta["structure"]["parts"]]
    assert ids[0] == "IHDR" and "tEXt" in ids and ids[-1] == "IEND" and meta["structure"]["trailing"] == 0
    assert meta["markers"]["png_text"] and any(item["field"] == "Comment" for item in meta["png"])
    assert origin["params"]["prompt"] == "a cat" and origin["params"]["seed"] == "42"


def stamped(name, w=1024, h=1024, strength=1.5):
    """Sahte fotoğrafa Finder'ın aradığı deseni zayıfça ekler."""
    luma = load_patterns(custom=False)[name][0]
    layer = np.asarray(Image.fromarray(luma / luma.std()).resize((w, h), Image.BICUBIC))
    return Image.fromarray(np.clip(np.asarray(photo(w, h), float) + strength * layer[..., None], 0, 255).astype(np.uint8))


@pytest.fixture(scope="module")
def finder():
    return SynthIDFinder()


def test_finder_knows_every_bundled_pattern():
    assert {p["name"] for p in load_info()["patterns"]} == set(PATTERNS)


@pytest.mark.parametrize("name", ["google", "openai", "openai-1.5"])
def test_finder_detects_pattern_but_not_plain_photo(finder, name):
    hit = finder.check(stamped(name), wide=False)
    assert hit["found"] == name and hit["score"] >= hit["threshold"]
    assert finder.check(photo(1024, 1024), wide=True)["found"] is None
    assert finder.check(photo(100, 100), wide=True)["too_small"]


def test_finder_evidence_survives_missing_worker(monkeypatch):
    analyzer = Analyzer()

    def broken(*_, **__):
        raise RuntimeError("bun yok")

    monkeypatch.setattr(analyzer.watermarks, "request", broken)
    evidence, detail = analyzer.scan_marks(b"", [stamped("google")], [{}])
    assert [e["title"] for e in evidence] == ["SynthID filigranı: Google (Gemini / Imagen)"]
    assert detail["errors"] == ["bun yok"] and detail["finder"][0]["found"] == "google"
    # Eski OpenAI desenleri filigran diye sunulmaz.
    evidence, _ = analyzer.scan_marks(b"", [stamped("openai-1.5")], [{}])
    assert evidence[0]["kind"] == "generated" and "SynthID" not in evidence[0]["title"]


def test_weak_crop_match_needs_model_support(monkeypatch):
    analyzer = Analyzer()
    clean = {"errors": [], "metadata": None, "synthid": [], "invisible": None, "bytedance": None, "visible": None, "provider": None}
    monkeypatch.setattr(analyzer.watermarks, "request", lambda *_, **__: clean)

    def kinds(score, stage, logit):
        found = {"found": "google", "stage": stage, "score": score, "threshold": 6.56, "too_small": False, "wide": False}
        monkeypatch.setattr(analyzer.finder, "check", lambda *_, **__: found)
        return [e["kind"] for e in analyzer.scan_marks(b"", [photo(300, 300)], [{"smaug": logit}])[0]]

    assert kinds(6.7, "native", -9) == ["note"]
    assert kinds(6.7, "native", 9) == kinds(12, "native", -9) == kinds(6.7, "whole", -9) == ["generated"]


def test_features_are_finite_and_stable():
    values = features.extract(photo(400, 300))
    assert values == features.extract(photo(400, 300))
    assert all(np.isfinite(v) for v in values.values())
    assert features.extract(photo(100, 300)) is None
    assert features.extract(Image.new("RGB", (300, 300), "white")) is not None  # düz görselde bölme hatası olmamalı


def test_bayer_trace_is_measured():
    """Demosaicing uygulanan görselde yeşil kanalın Bayer düzeni, uygulanmayana göre çok daha güçlü olmalı."""
    rng = np.random.default_rng(0)
    scene = cv2.GaussianBlur(rng.uniform(0, 255, (512, 512, 3)).astype(np.float32), (0, 0), 0.8).clip(0, 255).astype(np.uint8)
    mosaic = np.zeros((512, 512), np.uint8)
    mosaic[0::2, 0::2], mosaic[0::2, 1::2] = scene[0::2, 0::2, 0], scene[0::2, 1::2, 1]
    mosaic[1::2, 0::2], mosaic[1::2, 1::2] = scene[1::2, 0::2, 1], scene[1::2, 1::2, 2]
    camera = cv2.cvtColor(mosaic, cv2.COLOR_BayerRG2RGB)
    assert features.cfa(camera.astype(np.float32))["cfa_g_diag"] > 5 * features.cfa(scene.astype(np.float32))["cfa_g_diag"]


def test_forensic_explanation_adds_up():
    model = detectors.Forensic()
    result = model.explain(photo(400, 300))
    root = float(model.tree["bias"] + model.tree["value"][model.tree["roots"]].sum())
    assert abs(root + sum(result["groups"].values()) - result["logit"]) < 1e-9
    assert model.logits([photo(100, 100)]) == [0.0]


def test_trained_heads_match_code():
    with np.load(detectors.HERE / "pe_head.npz") as head:
        assert head["coef"].shape == head["mean"].shape == (1024,)
    assert detectors.Forensic().tree["feature"].max() < len(features.extract(photo(300, 300)))
    assert set(fusion.CALIBRATION["weights"]) == {c.id for c in detectors.ALL}
