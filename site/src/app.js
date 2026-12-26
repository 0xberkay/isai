const API = (import.meta.env.VITE_API_URL || "http://127.0.0.1:7860").replace(/\/+$/, "");
const $ = (id) => document.getElementById(id);
const nf = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1 });

const VERDICTS = {
  proven_ai: ["ai", "Yapay zekâ üretimi", "Dosyada üreticinin bıraktığı bir işaret var. Bu, model tahmininden daha güçlü bir kanıttır."],
  ai_edited: ["ai", "Yapay zekâ ile düzenlenmiş", "Dosyadaki kayıt, görselin bir bölümünün yapay zekâ ile değiştirildiğini söylüyor."],
  likely_ai: ["ai", "Büyük olasılıkla yapay zekâ", "Dosyada açık bir işaret yok; sonuç modellerin piksel incelemesine dayanıyor."],
  uncertain: ["unsure", "Kesin bir şey söylenemiyor", "Modeller net bir sonuca varamıyor veya birbiriyle çelişiyor. Görselin daha büyük ve sıkıştırılmamış bir kopyası yardımcı olabilir."],
  likely_real: ["real", "Yapay zekâ izi bulunmadı", "Bu, gerçek olduğunun kanıtı değildir: yeni üreticiler ve küçük düzenlemeler gözden kaçabilir."],
  unknown: ["unsure", "Değerlendirilemedi", "Hiçbir model çalışmadı. Ayrıntılar aşağıda."],
};
const TONES = { ai: "yapay zekâ", real: "gerçek", unsure: "belirsiz", info: "bilgi" };
const SHORT_TONES = { ai: "AI", real: "gerçek", unsure: "belirsiz" };
const LAYERS = {
  image: ["Görsel", ""],
  regions: ["Bölgeler", "Smaug modelinin bölge bölge puanı. Kırmızı yerler yapay zekâya, mavi yerler gerçeğe benziyor. Küçük bölgelerde puan daha az güvenilirdir."],
  ela: ["Sıkıştırma farkı", "Yeniden JPEG’lenince farklı davranan yerler parlar. Kenarların parlaması normaldir; düz bir alanda tek başına parlayan parça sonradan eklenmiş olabilir."],
  noise: ["Gürültü", "Kamera gürültüsü karede benzer dağılır. Komşu alanlar arasında sert sınır, birleştirme belirtisi olabilir."],
  spectrum: ["Frekans", "Merkezden uzakta düzenli parlak noktalar, bazı üreticilerin ve yeniden boyutlandırmanın bıraktığı tekrar desenidir."],
};
const SOURCE_TAGS = { c2pa: "C2PA", watermark: "Filigran", metadata: "Metadata", plain: "Bilgi" };
const PARAMS = { prompt: "Prompt", negative: "Negatif prompt", model: "Model", steps: "Adım", sampler: "Örnekleyici", "cfg scale": "CFG", seed: "Seed", size: "Boyut" };
const BADGES = [["exif", "EXIF"], ["xmp", "XMP"], ["iptc", "IPTC"], ["icc", "ICC"], ["c2pa", "C2PA"], ["gps", "GPS"], ["png_text", "PNG metin"]];

const items = [];
let current = null, layer = "image", selecting = false, running = false, ready = false, last = null, band = [0.45, 0.7], officialAuto = true;
let rain = null, coded = null, settled = null, dropPoint = null; // coded: bitlerine ayrılmış, sonucu beklenen görsel

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = value;
    else if (key === "data" || key === "dataset") Object.assign(node.dataset, value);
    else if (key === "style") for (const [k, v] of Object.entries(value)) k.startsWith("--") ? node.style.setProperty(k, v) : (node.style[k] = v);
    else if (key.startsWith("on")) node.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key in node) node[key] = value;
    else node.setAttribute(key, value);
  }
  for (const kid of children.flat()) if (kid != null && kid !== false) node.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  return node;
}

const pct = (p) => (p == null ? "—" : `%${Math.round(p * 100)}`);
const tone = (p) => (p >= band[1] ? "ai" : p < band[0] ? "real" : "unsure");
const fmtBytes = (n) => (n >= 1048576 ? `${nf.format(n / 1048576)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const fmtDate = (t) => (t ? String(t).replace("T", " ").slice(0, 19) : "");
/** Etkin filtrenin bu görsel için "yapay zekâ mı, gerçek mi" yönündeki kısa yorumu. */
function layerFinding(report, key) {
  const verdict = VERDICTS[report.verdict] ?? VERDICTS.unknown;
  if (key === "image") {
    const prob = report.probability == null ? "" : ` Birleşik olasılık: ${pct(report.probability)}.`;
    return { tone: verdict[0], label: TONES[verdict[0]] ?? "belirsiz", text: `${verdict[1]}.${prob}` };
  }
  if (key === "regions") {
    const smaug = report.models?.find((m) => m.id === "smaug")?.probability;
    const focus = report.focus != null ? report.panels?.[report.focus] : null;
    const p = focus ? focus.probability : smaug ?? report.probability;
    if (p == null) return { tone: "info", label: "puan yok", text: "Bölge puanı bu görsel için hesaplanamadı." };
    const t = tone(p);
    const scope = focus ? `${report.focus + 1}. fotoğraf` : "Gösterilen görsel";
    const source = focus ? "bölge puanı" : "Smaug puanı";
    return { tone: t, label: TONES[t], text: `${scope} için ${source} ${pct(p)}; haritada kırmızı yapay zekâya, mavi gerçeğe yaklaşır.` };
  }
  if (key === "noise" || key === "spectrum") {
    const name = key === "noise" ? "Gürültü" : "Frekans";
    const v = report.signals?.[key];
    if (v == null) return { tone: "info", label: "ölçüm yok", text: `${name} ölçümü bu görsel için hesaplanamadı.` };
    const t = v >= 0.3 ? "ai" : v <= -0.3 ? "real" : "unsure";
    const desc = t === "ai" ? "yapay zekâya benziyor" : t === "real" ? "gerçek fotoğrafa benziyor" : "belirgin bir yön göstermiyor";
    const peak = key === "spectrum" && report.forensics?.spectral_peak != null ? ` En güçlü düzenli tepe ${nf.format(report.forensics.spectral_peak)}σ.` : "";
    return { tone: t, label: t === "unsure" ? "belirgin iz yok" : TONES[t], text: `${name} ölçümü ${desc}.${peak} Tek başına kanıt değil.` };
  }
  if (key === "ela") {
    const marked = report.evidence?.some((e) => e.kind === "edited" || e.kind === "generated");
    if (marked) return { tone: "ai", label: "düzenleme işareti", text: "Dosyada yapay zekâ kaydı var; parlak alanlar sonradan değiştirilmiş ya da eklenmiş bölümlere işaret ediyor olabilir." };
    return { tone: "info", label: "sonuca oy vermez", text: "Yeniden sıkıştırma farkı tek başına yapay zekâ ya da gerçek ayırmaz; kenarların parlaması normaldir." };
  }
  return { tone: "info", label: "bilgi", text: "" };
}

async function api(path, body) {
  let response;
  try {
    response = await fetch(API + path, { method: body === undefined ? "GET" : "POST", body });
  } catch {
    throw new Error("Sunucuya ulaşılamıyor. Terminalde “isai api” çalışıyor mu?");
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const detail = body?.detail;
    const error = new Error(typeof detail === "string" ? detail : `Sunucu hatası (${response.status}).`);
    if (body?.signin) error.signin = body.signin;
    throw error;
  }
  return response;
}
function form(fields) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  return data;
}
function say(text, isError = false) {
  const status = $("status");
  status.textContent = text;
  status.dataset.state = isError ? "error" : "loading";
}
function showStatus() {
  if (!last) return;
  const status = $("status");
  if (!last.ready) {
    status.dataset.state = "loading";
    status.textContent = `Modeller yükleniyor · ${last.loaded}/${last.total}${last.stage && last.stage !== "hazır" ? ` · ${last.stage}` : ""}`;
    return;
  }
  const failed = Object.keys(last.failed ?? {}).length;
  status.dataset.state = "ready";
  status.textContent = `${last.loaded}/${last.total} model hazır · ${last.device === "cuda" ? "ekran kartı" : "işlemci"}${failed ? ` · ${failed} yüklenemedi` : ""}`;
}

/* Dosya kuyruğu */
function add(blob, name) {
  const item = { blob, name, url: URL.createObjectURL(blob), state: "waiting", report: null, error: null, crop: null, openai: null, official: null };
  items.push(item);
  return item;
}
function addFiles(files) {
  const usable = [...files].filter((f) => f.type.startsWith("image/") || /\.(jpe?g|png|webp|avif|heic|heif|tiff?|bmp|gif)$/i.test(f.name));
  if (!usable.length) return say("Görsel dosyası bulunamadı.", true);
  const added = usable.map((f) => add(f, f.name || "Yapıştırılan görsel"));
  select(added[0]);
  run();
}
async function run() {
  if (running) return;
  running = true;
  for (let item; (item = items.find((i) => i.state === "waiting")); ) {
    item.state = "running";
    render();
    const crop = item.crop;
    try {
      const fields = { file: item.blob };
      if (crop) fields.crop = crop.join(",");
      item.report = await (await api("/api/analyze", form(fields))).json();
      item.error = null;
      item.openai = null;
      item.official = null;
    } catch (error) {
      item.report = null;
      item.error = error.message;
    }
    item.state = item.crop === crop ? "done" : "waiting";
    if (item.state === "done" && item.report && officialAuto) startOfficial(item);
    render();
  }
  running = false;
}
function reanalyze(item, crop) {
  item.crop = crop;
  item.openai = null;
  item.official = null;
  if (item.state !== "running") item.state = "waiting";
  layer = "image";
  render();
  run();
}
function select(item) {
  current = item;
  layer = "image";
  setSelecting(false);
  render();
}
async function obtain(button, busyText, load) {
  button.disabled = true;
  say(busyText);
  try {
    const [blob, name] = await load();
    showStatus();
    select(add(blob, name));
    run();
    return true;
  } catch (error) {
    say(error.message, true);
    return false;
  } finally {
    button.disabled = false;
  }
}

/* Görsel ve katmanlar */
function setSelecting(on) {
  selecting = on;
  $("crop").setAttribute("aria-pressed", String(on));
  $("figure").classList.toggle("selecting", on);
  $("selection").hidden = true;
}

function render() {
  $("main").dataset.state = current ? "open" : "empty";
  $("invite").hidden = !!current;
  $("figure").hidden = !current;
  renderStrip();
  if (!current) return;
  const busy = current.state !== "done";
  const showing = current.report && !busy ? current.report : null;
  const whole = !current.crop;
  const layers = showing?.layers ?? {};
  const keys = Object.keys(LAYERS).filter((k) => layers[k]);
  if (showing && !keys.includes(layer)) layer = "image";
  $("figure").classList.toggle("busy", busy);
  $("view").alt = current.name;
  let source = current.url;
  if (showing && layer !== "image" && layers[layer]) source = layers[layer];
  else if (showing && !whole && layers.image) source = layers.image;
  if ($("view").getAttribute("src") !== source) $("view").src = source;

  const panels = showing && whole && layer === "image" ? showing.panels ?? [] : [];
  $("boxes").replaceChildren(...panels.map((panel, i) => {
    const [x, y, w, h] = panel.box, { width, height } = showing.file;
    const t = tone(panel.probability);
    const level = TONES[t] ?? "belirsiz";
    return el("button", {
      type: "button", class: `panel-box${i === showing.focus ? " focus" : ""}`, title: "Yalnızca bu fotoğrafı incele",
      "aria-label": `${i + 1}. fotoğraf: ${pct(panel.probability)} ${level}. Yalnızca bunu incelemek için tıkla.`,
      data: { tone: t },
      style: { left: `${(x / width) * 100}%`, top: `${(y / height) * 100}%`, width: `${(w / width) * 100}%`, height: `${(h / height) * 100}%` },
      onclick: () => { if (!selecting) reanalyze(current, panel.box); },
    }, el("span", { text: `${pct(panel.probability)} ${SHORT_TONES[t] ?? ""}` }));
  }));

  const findings = showing ? Object.fromEntries(keys.map((key) => [key, layerFinding(showing, key)])) : {};
  const finding = findings[layer];
  const findingEl = $("finding");
  findingEl.hidden = !finding;
  if (finding) {
    findingEl.dataset.tone = finding.tone;
    findingEl.replaceChildren(el("span", { class: "finding-tag", text: finding.label }), el("span", { text: finding.text }));
  } else {
    findingEl.replaceChildren();
  }

  $("tools").hidden = !showing;
  $("layers").replaceChildren(...keys.map((key) => {
    const f = findings[key];
    return el("button", {
      type: "button", class: "seg", "aria-pressed": String(layer === key),
      title: f ? `${LAYERS[key][0]}: ${f.text}` : LAYERS[key][0],
      "aria-label": f ? `${LAYERS[key][0]} — ${f.label}: ${f.text}` : LAYERS[key][0],
      onclick: () => { layer = key; setSelecting(false); render(); },
    }, el("span", { text: LAYERS[key][0] }), f ? el("span", { class: "seg-dot", data: { tone: f.tone }, "aria-hidden": "true" }) : null);
  }));
  $("crop").hidden = !showing || !!current.crop || layer !== "image";
  $("uncrop").hidden = !current.crop;
  $("crop").setAttribute("aria-pressed", String(selecting));

  let hint = "";
  if (selecting) hint = "İncelemek istediğin alanı görselin üzerinde sürükleyerek çiz. Vazgeçmek için Esc.";
  else if (showing && layer !== "image") hint = LAYERS[layer][1] + (panels.length ? " En yüksek puanlı fotoğraf gösteriliyor." : "");
  else if (panels.length) hint = "Ekran görüntüsündeki fotoğraflar ayrı ayrı puanlandı. Birini incelemek için üzerine tıkla.";
  else if (current.crop) hint = "Yalnızca seçilen alan inceleniyor. Bütün görsele dönmek için “Bütün görsele dön”e bas.";
  $("hint").textContent = hint;

  renderReport(showing);
  renderRain(busy);
}

/* İnceleme sürerken görsel bitlerine ayrılır, sonuç gelince birleşir. WebGL yoksa arayüz efektsiz çalışır. */
function renderRain(busy) {
  if (!rain) return;
  if (busy) {
    if (coded === current) return;
    coded = current;
    rain.shatter(current.blob, dropPoint);
    dropPoint = null;
  } else {
    rain.settle(VERDICTS[current.report?.verdict]?.[0] ?? "idle", coded === current || settled === current);
    settled = current;
    coded = null;
  }
}

function renderStrip() {
  $("strip").hidden = items.length < 2;
  document.body.classList.toggle("has-strip", items.length >= 2);
  $("strip").replaceChildren(...items.map((item) => {
    const verdict = item.report ? VERDICTS[item.report.verdict] : null;
    const status = verdict ? verdict[1] : item.state === "done" ? "incelenemedi" : "sırada";
    return el("button", {
      type: "button", class: "thumb", title: `${item.name}: ${status}`, "aria-label": `${item.name}: ${status}`,
      "aria-current": String(item === current), data: { tone: verdict?.[0] ?? "" },
      style: { backgroundImage: `url("${item.url}")` }, onclick: () => select(item),
    });
  }));
}

/* Rapor */
function renderReport(report) {
  const box = $("report");
  if (!report) {
    const failed = current.state === "done";
    const pending = el("article", { class: "result pending" },
      el("h2", { class: "headline", text: failed ? "İncelenemedi" : !ready ? "Modeller yükleniyor" : "İnceleniyor" }),
      el("p", { text: failed ? current.error ?? "Bilinmeyen bir hata oluştu." : !ready
        ? "İlk açılışta modeller indirilir ve belleğe alınır. Görsel sırada; hazır olunca inceleme başlayacak."
        : "Dosya bilgileri, filigranlar ve modeller sırayla denetleniyor." }),
      failed ? null : el("div", { class: "pending-bar" }));
    box.replaceChildren(pending);
    return;
  }
  const verdict = VERDICTS[report.verdict] ?? VERDICTS.unknown;
  const article = el("article", { class: "result", data: { tone: verdict[0] } },
    ...([verdictBlock, evidenceBlock, modelsBlock, metadataBlock, extrasBlock, officialBlock, fineprintBlock].map((part) => part(report)).filter(Boolean)));
  box.replaceChildren(article);
}

function verdictBlock(report) {
  const [, , text] = VERDICTS[report.verdict] ?? VERDICTS.unknown;
  const p = report.probability;
  const gauge = p == null ? null : el("div", {},
    el("div", { class: "score" }, el("span", { class: "score-num", text: pct(p) }), el("span", { class: "score-cap", text: "birleşik yapay zekâ olasılığı" })),
    el("div", { class: "gauge", style: { "--lo": `${band[0] * 100}%`, "--hi": `${band[1] * 100}%` }, role: "img", "aria-label": `Ölçekte ${pct(p)}; belirsiz bölge ${pct(band[0])} ile ${pct(band[1])} arası` },
      el("span", { class: "tick", style: { left: `${band[0] * 100}%` } }),
      el("span", { class: "tick", style: { left: `${band[1] * 100}%` } }),
      el("span", { class: "gauge-mark", style: { left: `${p * 100}%` } })),
    el("div", { class: "gauge-ends" }, el("span", { text: "gerçek" }), el("span", { text: "yapay zekâ" })));
  return el("header", { class: "verdict" },
    el("div", { class: "verdict-top" },
      el("h2", { class: "headline", text: VERDICTS[report.verdict]?.[1] ?? "Değerlendirilemedi" }),
      copyButton("Raporu kopyala", () => reportText(current))),
    el("p", { class: "lead", text }),
    gauge);
}

function evidenceBlock(report) {
  const list = el("ul", { class: "evidence" });
  const add = (kind, tag, title, detail) => list.append(el("li", { class: "ev", data: { kind } },
    el("span", { class: "ev-tag", text: tag }),
    el("div", {}, el("strong", { text: title }), detail ? el("p", { text: detail }) : null)));
  for (const e of report.evidence) add(e.kind, SOURCE_TAGS[e.source] ?? "Bilgi", e.title, e.detail);
  const c2pa = report.provenance?.c2pa;
  if (c2pa && !c2pa.ai && !c2pa.error) add("plain", "Bilgi", `C2PA içerik kimliği: ${c2pa.issuer ?? c2pa.generator ?? "bilinmiyor"}`, "Kayıt var; yapay zekâ kullanımı bildirilmemiş.");
  const camera = report.metadata?.camera;
  if (camera?.title) add("plain", "Bilgi", `Kamera bilgisi: ${camera.title}`, "Gerçek çekime işaret eder ama dosyaya elle de eklenebilir; sonucu değiştirmez.");
  if (!report.evidence.length) add("plain", "Bilgi", "Filigran veya üretici kaydı yok", "Ekran görüntüsü almak ve sosyal medyaya yüklemek bu işaretleri çoğu zaman siler; yokluğu bir şey kanıtlamaz.");
  return el("section", { class: "block" }, el("div", { class: "block-head" }, el("h3", { text: "Dosyadaki işaretler" })), list);
}

const SIGNALS = { bayer: "Bayer izi", color: "renk ilişkisi", noise: "gürültü", spectrum: "frekans", texture: "doku" };

/** OpenCV ölçümlerinin puanı hangi yöne ittiği (logit payı; 0,3'ün altı kayda değer değil). */
function signalsText(signals) {
  const side = (sign) => Object.entries(signals).filter(([, v]) => v * sign >= 0.3).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).map(([k]) => SIGNALS[k] ?? k).join(", ");
  const [ai, real] = [side(1), side(-1)];
  if (!ai && !real) return "OpenCV ölçümleri: belirgin bir iz yok.";
  return `OpenCV ölçümleri: ${[ai && `yapay zekâya benzeyen: ${ai}`, real && `gerçek fotoğrafa benzeyen: ${real}`].filter(Boolean).join("; ")}. Küçültülmüş görsellerde bu ölçümler zayıflar.`;
}

function modelsBlock(report) {
  const models = [...report.models].sort((a, b) => b.weight - a.weight);
  const track = (p) => el("div", { class: "track" },
    el("div", { class: "band" }),
    p == null ? null : el("div", { class: "mark", data: { tone: tone(p) }, style: { left: `${p * 100}%` } }));
  const rows = models.map((m) => {
    const muted = !m.weight || m.probability == null;
    const t = m.probability == null ? null : tone(m.probability);
    return el("div", { class: `plot-row${muted ? " is-muted" : ""}`, title: m.error ?? m.note ?? "" },
      el("div", { class: "plot-name", text: `${m.name}${m.weight ? "" : " *"}` }),
      track(m.probability),
      el("div", { class: "plot-val", data: { tone: t ?? "" }, title: t ? `${TONES[t]} yönünde` : null, text: m.probability == null ? "—" : pct(m.probability) }));
  });
  const plot = el("div", { class: "plot", style: { "--lo": `${band[0] * 100}%`, "--hi": `${band[1] * 100}%` } },
    ...rows,
    el("div", { class: "plot-ends" }, el("div"), el("div", {}, el("span", { text: "gerçek" }), el("span", { text: "yapay zekâ" })), el("div")));
  const { ai, total } = report.votes;
  const hasUnweighted = models.some((m) => !m.weight);
  const unsure = report.verdict === "uncertain";
  const objections = report.objections ?? [];
  return el("section", { class: "block" },
    el("div", { class: "block-head" }, el("h3", { text: "Modeller ne diyor?" })), plot,
    el("p", { class: "hint-note", text: `Puana katılan ${total} modelden ${ai} tanesi yapay zekâ diyor. Model puanları ölçülen başarıya göre ağırlıklandırıldı; koyu bant belirsiz bölge.${hasUnweighted ? " * işaretliler katkı sağlamadı, yalnızca bilgi olarak gösteriliyor." : ""}` }),
    report.signals ? el("p", { class: "hint-note", text: signalsText(report.signals) }) : null,
    objections.length && unsure ? el("p", { class: "hint-note", text: `${objections.join(" ve ")} yapay zekâ olduğundan çok emin. Bu modeller gerçek fotoğraflarda nadiren yanıldığı için sonuç “iz yok” yerine belirsiz sayıldı.` }) : null,
    report.verdict === "likely_ai" && ai * 2 < total ? el("p", { class: "hint-note", text: "Modellerin çoğu yapay zekâ demese de puan yüksek: ölçümde gerçek fotoğraflar nadiren yapay zekâ sanıldı, yapay zekâ görselleri ise daha sık kaçırıldı. Görüş ayrılığı var; sonuca temkinli yaklaş." }) : null);
}

function metadataBlock(report) {
  const meta = report.metadata;
  if (!meta) return null;
  const { summary: s, markers, camera, software, description, keywords, notes, structure: struct } = meta;
  const section = el("section", { class: "block" },
    el("div", { class: "block-head" }, el("h3", { text: "Metadata" }),
      copyButton("Künyeyi kopyala", () => report.metadata ? metadataText(report.metadata) : "")),
    el("div", { class: "badges" }, ...BADGES.map(([key, label]) => el("span", {
      class: "badge", dataset: { on: String(!!markers?.[key]) }, title: markers?.[key] ? `${label}: var` : `${label}: yok`, text: label,
    }))));

  const facts = [];
  facts.push(["Biçim", `${s.format}${s.progressive ? " · ilerlemeli" : ""}`]);
  facts.push([`Piksel${s.megapixels ? ` · ${nf.format(s.megapixels)} MP` : ""}`, `${s.width} × ${s.height}`]);
  facts.push(["Renk", `${s.color}${s.bits ? ` · ${s.bits} bit` : ""}`]);
  if (s.dpi) facts.push(["Çözünürlük", `${s.dpi[0] === s.dpi[1] ? s.dpi[0] : s.dpi.join(" × ")} dpi`]);
  facts.push(["Dosya boyutu", fmtBytes(s.bytes)]);
  if (report.file?.jpeg_quality != null) facts.push(["JPEG kalitesi", `~${report.file.jpeg_quality}`]);
  if (meta.taken && !camera.taken) facts.push(["Çekim tarihi", meta.taken]);
  if (s.animated) facts.push(["Animasyon", `${s.frames} kare`]);
  section.append(el("dl", { class: "facts" }, ...facts.map(([label, value]) => el("div", { class: "fact" }, el("dt", { text: label }), el("dd", { text: value })))));

  if (Object.keys(camera ?? {}).length) {
    const stats = [["Pozlama", camera.exposure], ["Diyafram", camera.aperture], ["ISO", camera.iso?.replace(/^ISO\s*/, "")], ["Odak", camera.focal ? `${camera.focal}${camera.focal35 ? ` · eşd. ${camera.focal35}` : ""}` : null]].filter(([, v]) => v);
    const foot = [camera.taken && `Çekim ${camera.taken}`, camera.artist && `Yazar: ${camera.artist}`, camera.copyright].filter(Boolean).join(" · ");
    section.append(el("div", { class: "camera" },
      el("div", { class: "cam-title", text: camera.title ?? "Kamera" }),
      camera.lens ? el("div", { class: "cam-lens", text: camera.lens }) : null,
      stats.length ? el("div", { class: "cam-stats" }, ...stats.map(([label, value]) => el("div", { class: "cam-stat" }, el("b", { text: value }), el("span", { text: label })))) : null,
      foot ? el("div", { class: "cam-foot", text: foot }) : null));
  }

  const sw = [], seen = new Set();
  const c2pa = report.provenance?.c2pa;
  for (const entry of [...(software ?? []), ...(c2pa?.generator ? [{ field: "C2PA claim_generator", value: c2pa.generator }] : [])]) {
    if (!seen.has(entry.value)) { seen.add(entry.value); sw.push(entry); }
  }
  if (sw.length) {
    section.append(el("div", { class: "subhead", text: "Yazılım izleri" }),
      el("div", { class: "sw-list" }, ...sw.map((entry) => el("div", { class: "sw-item" }, el("span", { text: entry.value }), el("code", { text: entry.field })))));
  }
  if (description) section.append(el("p", { class: "desc", text: description }));
  if (keywords?.length) section.append(el("div", { class: "tags" }, ...keywords.map((k) => el("span", { class: "tag", text: k }))));

  const shownNotes = (notes ?? []).filter((n) => n.level !== "info");
  if (shownNotes.length) section.append(el("div", { class: "notes" }, ...shownNotes.map((n) => el("p", { class: "note", data: { level: n.level }, text: n.text }))));

  const accs = el("div", { class: "accs" });
  if (c2pa) accs.append(c2paAcc(c2pa));
  if (meta.xmp?.length) accs.append(fieldsAcc("XMP alanları", meta.xmp));
  if (meta.iptc?.length) accs.append(fieldsAcc("IPTC alanları", meta.iptc));
  if (meta.png?.length) accs.append(fieldsAcc("PNG metin alanları", meta.png));
  if (struct?.parts?.length) {
    const chips = struct.parts.map((p) => el("span", { class: "chip", title: `${p.id} · ${p.count} adet · ${fmtBytes(p.bytes)}` },
      el("b", { text: p.label || p.id }), p.count > 1 ? el("span", { text: `×${p.count}` }) : null));
    accs.append(acc("Kapsayıcı yapısı", `${struct.container} · ${struct.parts.length} parça`,
      el("p", { class: "hint-note", style: { marginTop: "0" }, text: "Dosyanın içindeki parçalar. Başlık, piksel verisi ve bitiş normaldir; JUMBF/C2PA imza, XMP/EXIF bilgi, ICC renk profili taşır." }),
      el("div", { class: "chips", style: { marginTop: ".6rem" } }, ...chips)));
  }
  const groups = meta.groups ?? {};
  const rawCount = Object.values(groups).reduce((n, group) => n + Object.keys(group).length, 0);
  if (rawCount) accs.append(rawAcc(groups, rawCount));
  if (accs.childElementCount) section.append(accs);

  const infoNotes = (notes ?? []).filter((n) => n.level === "info");
  for (const n of infoNotes) section.append(el("p", { class: "hint-note", text: n.text }));
  return section;
}

function acc(title, count, ...body) {
  return el("details", { class: "acc" }, el("summary", {}, title, count != null ? el("span", { class: "count", text: count }) : null), el("div", { class: "acc-body" }, ...body));
}
function fieldsAcc(title, entries) {
  return acc(title, `${entries.length} alan`, el("dl", { class: "pairs" },
    ...entries.flatMap((item) => [el("dt", { title: item.field, text: item.label ?? item.field }), el("dd", { text: item.value })])));
}
function pairList(pairs) {
  return el("dl", { class: "pairs" }, ...pairs.flatMap(([term, value]) => [el("dt", { text: term }), el("dd", { text: value })]));
}
function c2paAcc(c2pa) {
  if (c2pa.error) return acc("C2PA kaydı", "okunamadı", el("p", { class: "error", text: c2pa.error }));
  const states = { Trusted: "geçerli · imzalayan resmî güven listesinde", Valid: "geçerli · imzalayan güven listesinde değil", Invalid: "geçersiz imza" };
  const state = states[c2pa.state] ?? c2pa.state ?? "bilinmiyor";
  const actions = (c2pa.actions ?? []).map((a) => [a.action, a.agent, a.source].filter(Boolean).join(" · ")).join("\n");
  const pairs = [["İmza durumu", state], ["İmzalayan", c2pa.issuer], ["Sertifika adı", c2pa.signer], ["Üreten yazılım", c2pa.generator], ["İmza zamanı", fmtDate(c2pa.time)], ["İşlemler", actions], ["Uyarılar", (c2pa.problems ?? []).join(", ")]].filter(([, v]) => v);
  return acc("C2PA kaydı", state.split(" ")[0], pairList(pairs));
}
function rawAcc(groups, total) {
  const rows = [], input = el("input", { class: "filter", type: "search", placeholder: "Alan veya değer ara", "aria-label": "Ham metadata alanlarında ara" });
  for (const [group, fields] of Object.entries(groups)) {
    for (const [field, value] of Object.entries(fields)) {
      const name = `${group}:${field}`;
      rows.push(el("div", { class: "raw-row", data: { q: `${name} ${value}`.toLocaleLowerCase("tr") } }, el("code", { text: name }), el("span", { text: String(value) })));
    }
  }
  const list = el("div", { class: "raw-list" }, ...rows);
  const empty = el("p", { class: "raw-empty", hidden: true, text: "Eşleşen alan yok." });
  input.addEventListener("input", () => {
    const q = input.value.trim().toLocaleLowerCase("tr");
    let shown = 0;
    for (const row of rows) { const on = !q || row.dataset.q.includes(q); row.hidden = !on; if (on) shown++; }
    empty.hidden = shown > 0;
  });
  return acc("Ham metadata", `${total} alan`, input, list, empty);
}

function extrasBlock(report) {
  const params = report.provenance?.params ?? {};
  const attr = report.attribution;
  const keys = Object.keys(params);
  if (!keys.length && !attr) return null;
  const section = el("section", { class: "block" },
    el("div", { class: "block-head" }, el("h3", { text: "Üretim izleri" }), keys.length ? copyButton("Parametreleri kopyala", () => paramsText(params)) : null));
  if (keys.length) {
    const order = ["prompt", "negative", "model", "sampler", "steps", "cfg scale", "seed", "size"];
    const sorted = [...order.filter((k) => k in params), ...keys.filter((k) => !order.includes(k))];
    section.append(el("dl", { class: "pairs pairs--params" }, ...sorted.flatMap((k) => [
      el("dt", { text: PARAMS[k] ?? k }),
      el("dd", { class: k === "prompt" || k === "negative" ? "prompt" : "", text: String(params[k]) })])));
  }
  if (attr) {
    const title = attr.novel ? "Bilinen üretici ailelerinin hiçbirine yeterince benzemiyor; yeni bir üretici olabilir." : `Pikseller en çok ${attr.families[0].name} ailesine benziyor.`;
    section.append(el("div", { class: "attr" }, el("p", { text: title }),
      el("div", { class: "chips" }, ...attr.families.map((f) => el("span", { class: "chip", title: "Aile benzerliği, 0–1 arası" }, el("b", { text: f.name }), el("span", { text: f.similarity.toFixed(2) })))),
      el("p", { class: "hint-note", text: `En yakın model kaydı: ${attr.model}. Bu yalnızca bir tahmin; dosyadaki işaretler varsa onlara güven.` })));
  }
  return section;
}

/* Resmî doğrulama: openai.com/verify ve synthid.com Playwright ile otomatik doldurulur. */
const CONFIDENCE_LABELS = { very_high: "çok yüksek", high: "yüksek", medium: "orta" };
const SYNTHID_STATUS_TEXT = {
  not_detected: "Bu, görselin gerçek olduğunu veya başka bir yapay zekâ modeliyle üretilmediğini göstermez.",
  abstention: "SynthID bu görsel için sonuç veremedi.",
  empty: "Dosya boş görünüyor.",
  low_resolution: "Görselin çözünürlüğü çok düşük.",
  not_enough_detail: "Görselde filigranı algılamak için yeterli ayrıntı yok.",
  low_quality: "Görselin kalitesi çok düşük.",
  possible_tampering: "Görselde olası değiştirme izi var; sonuç güvenilir değil.",
};
const PARTNER_LABELS = { openai: "OpenAI", google: "Google AI", nvidia: "NVIDIA", apple: "Apple Intelligence", kakao: "Kakao", runway: "Runway", heygen: "HeyGen" };

function startOfficial(item) {
  item.official = { openai: null, synthid: null };
  officialCheck(item, "openai");
  officialCheck(item, "synthid");
}
async function officialCheck(item, site) {
  const entry = (item.official ??= { openai: null, synthid: null });
  entry[site] = { state: "busy" };
  if (current === item) render();
  let next;
  try {
    const data = await (await api(`/api/verify/${site}`, form({ file: item.blob }))).json();
    next = { state: "done", ...data };
  } catch (error) {
    next = { state: "error", error: error.message, signin: error.signin };
  }
  if (item.official !== entry) return; // görsel yeniden incelendiyse eski yanıtı yok say
  entry[site] = next;
  if (current === item) render();
}
async function startSynthidLogin(item) {
  const entry = item.official;
  if (!entry) return;
  entry.synthid = { state: "login" };
  render();
  try {
    await api("/api/verify/synthid/login", new FormData());
  } catch (error) {
    if (item.official === entry) { entry.synthid = { state: "error", error: error.message, signin: true }; if (current === item) render(); }
    return;
  }
  const watch = async () => {
    if (item.official !== entry || entry.synthid?.state !== "login") return;
    try {
      const status = await (await api("/api/verify/synthid/login")).json();
      if (status.running) { setTimeout(watch, 1500); return; }
      if (status.ok) { officialCheck(item, "synthid"); return; }
      entry.synthid = { state: "error", error: status.error || "Giriş tamamlanmadı.", signin: true };
    } catch (error) {
      entry.synthid = { state: "error", error: error.message, signin: true };
    }
    if (current === item) render();
  };
  setTimeout(watch, 1000);
}
function officialHead(title, href) {
  return el("div", { class: "official-head" },
    el("strong", { text: title }),
    el("a", { class: "official-link", href, target: "_blank", rel: "noreferrer", text: "sitede aç ↗" }));
}
function openaiCard(item, entry) {
  const card = el("div", { class: "official-card" }, officialHead("OpenAI Verify", "https://openai.com/verify/"));
  if (!entry) {
    if (!officialAuto) card.append(el("button", { type: "button", class: "btn btn--ghost", text: "OpenAI’da doğrula", onclick: () => officialCheck(item, "openai") }));
    return card;
  }
  if (entry.state === "busy") { card.append(el("p", { class: "official-pending", text: "Görsel OpenAI’a yükleniyor, sonuç bekleniyor…" })); return card; }
  if (entry.state === "error") {
    card.append(el("p", { class: "error", role: "alert", text: entry.error }));
    card.append(el("button", { type: "button", class: "btn btn--ghost", text: "Yeniden dene", onclick: () => officialCheck(item, "openai") }));
    return card;
  }
  card.append(
    el("p", { class: "official-verdict", data: { tone: entry.detected ? "ai" : "real" }, text: entry.detected ? "OpenAI kendi işaretini buldu." : "OpenAI kendi işaretini bulamadı." }),
    el("p", { class: "hint-note", text: entry.detected ? "İçerik OpenAI araçlarıyla üretilmiş ya da işlenmiş." : "Bu, görselin gerçek olduğunu veya başka bir üreticinin yapay zekâsı olmadığını göstermez." }));
  if (entry.signals?.length) card.append(el("ul", { class: "official-list" }, ...entry.signals.map((signal) =>
    el("li", {}, el("strong", { text: `${signal.name}: ${signal.detected ? "bulundu" : "bulunamadı"}` })))));
  return card;
}
function synthidCard(item, entry) {
  const card = el("div", { class: "official-card" }, officialHead("Google SynthID", "https://synthid.com/"));
  if (!entry) {
    if (!officialAuto) card.append(el("button", { type: "button", class: "btn btn--ghost", text: "SynthID’de doğrula", onclick: () => officialCheck(item, "synthid") }));
    return card;
  }
  if (entry.state === "busy") { card.append(el("p", { class: "official-pending", text: "Görsel SynthID’ye yükleniyor, sonuç bekleniyor…" })); return card; }
  if (entry.state === "login") { card.append(el("p", { class: "official-pending", text: "Giriş penceresi açıldı; tarayıcıda Google ya da ChatGPT hesabınla giriş yap…" })); return card; }
  if (entry.state === "error") {
    card.append(el("p", { class: "error", role: "alert", text: entry.error }));
    if (entry.signin) {
      card.append(
        el("p", { class: "hint-note", text: "SynthID sonuç için giriş ister. Açılan pencerede bir kez giriş yap; oturum bu bilgisayarda saklanır." }),
        el("button", { type: "button", class: "btn btn--ghost", text: "SynthID’de oturum aç", onclick: () => startSynthidLogin(item) }));
    } else {
      card.append(el("button", { type: "button", class: "btn btn--ghost", text: "Yeniden dene", onclick: () => officialCheck(item, "synthid") }));
    }
    return card;
  }
  const detected = !!entry.detected;
  const notDetected = entry.status === "not_detected";
  const headline = detected ? "SynthID filigranı bulundu." : notDetected ? "SynthID filigranı bulunamadı." : "SynthID sonuç veremedi.";
  card.append(el("p", { class: "official-verdict", data: { tone: detected ? "ai" : notDetected ? "real" : "unsure" }, text: headline }));
  const notes = [];
  if (detected && entry.confidence) notes.push(`Güven: ${CONFIDENCE_LABELS[entry.confidence] ?? entry.confidence}`);
  if (entry.partner) notes.push(`Üretici: ${PARTNER_LABELS[String(entry.partner).toLowerCase()] ?? entry.partner}`);
  if (!detected) notes.push(SYNTHID_STATUS_TEXT[entry.status] ?? "SynthID sonucu okunamadı.");
  if (notes.length) card.append(el("p", { class: "hint-note", text: notes.join(" · ") }));
  const extra = [];
  if (entry.c2pa === true) extra.push("Content Credentials bulundu.");
  else if (entry.c2pa === false) extra.push("Content Credentials yok.");
  if (extra.length) card.append(el("ul", { class: "official-list" }, ...extra.map((text) => el("li", {}, el("strong", { text })))));
  return card;
}
function openaiApiRow(item) {
  const result = item.openai;
  const row = el("div", { class: "official-card" });
  row.append(el("div", { class: "official-head" },
    el("strong", { text: "OpenAI API" }),
    el("button", {
      type: "button", class: "btn btn--ghost", text: result === "busy" ? "Gönderiliyor…" : "Anahtarla doğrula", disabled: result === "busy",
      onclick: async () => {
        item.openai = "busy";
        render();
        try {
          item.openai = await (await api("/api/openai", form({ file: item.blob }))).json();
        } catch (error) {
          item.openai = { error: error.message };
        }
        if (current === item) render();
      },
    })));
  if (result === "busy") row.append(el("p", { class: "official-pending", text: "Görsel OpenAI’a gönderiliyor ve yanıt bekleniyor…" }));
  else if (result?.error) row.append(el("p", { class: "error", role: "alert", text: result.error }));
  else if (result?.results) {
    const names = { c2pa: "C2PA", synthid: "SynthID" };
    row.append(el("div", { class: "official-result" },
      el("p", { text: result.detected ? "OpenAI kendi işaretini buldu." : "OpenAI kendi işaretini bulamadı. Bu, görselin gerçek olduğunu veya başka bir üreticinin yapay zekâsı olmadığını göstermez." }),
      el("ul", { class: "official-list" }, ...result.results.map((r) => {
        const extra = [r.validation_state && `durum: ${r.validation_state}`, r.issuer, r.model, r.generated_at && fmtDate(r.generated_at)].filter(Boolean).join(" · ");
        return el("li", {}, el("strong", { text: `${names[r.type] ?? r.type}: ${r.outcome === "detected" ? "bulundu" : "bulunamadı"}` }), extra ? el("span", { text: ` — ${extra}` }) : null);
      }))));
  }
  return row;
}
function officialBlock(report) {
  const item = current, state = item.official ?? {};
  const section = el("section", { class: "block" },
    el("div", { class: "block-head" }, el("h3", { text: "Resmî doğrulama" })),
    el("p", { class: "hint-note official-intro", text: officialAuto
      ? "Görsel, sonucu almak için otomatik olarak openai.com/verify ve synthid.com sitelerine bu bilgisayardan yüklenir. Siteler yalnızca kendi işaretlerini doğrular."
      : "Üreticiler kendi işaretlerini kendi araçlarında doğrular. Görseli yalnızca aşağıdaki düğmelere bastığında bu bilgisayardan çıkar." }),
    openaiCard(item, state.openai),
    synthidCard(item, state.synthid));
  if (last?.openai) section.append(openaiApiRow(item));
  return section;
}

function fineprintBlock(report) {
  const { file } = report;
  return el("footer", { class: "fineprint" },
    el("span", { text: `${file.width} × ${file.height} · ${fmtBytes(file.bytes)} · ${report.seconds.toLocaleString("tr-TR")} sn` }),
    el("code", { title: "SHA-256", text: `${file.sha256.slice(0, 16)}…` }),
    copyButton("Hash’i kopyala", () => file.sha256));
}

/* Metin çıktıları */
async function writeClipboard(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await Promise.race([navigator.clipboard.writeText(text), new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 900))]);
      return true;
    } catch { /* aşağıdaki yedek yol denenir */ }
  }
  const area = el("textarea", { value: text, style: { position: "fixed", opacity: "0", pointerEvents: "none" } });
  document.body.append(area);
  area.select();
  try { return document.execCommand("copy"); } catch { return false; } finally { area.remove(); }
}
function copyButton(label, getText) {
  const button = el("button", { type: "button", class: "btn btn--ghost", text: label });
  button.addEventListener("click", async () => {
    button.textContent = (await writeClipboard(getText())) ? "Kopyalandı" : "Kopyalanamadı";
    setTimeout(() => { button.textContent = label; }, 1400);
  });
  return button;
}
function paramsText(params) {
  const order = ["prompt", "negative", "model", "sampler", "steps", "cfg scale", "seed", "size"];
  const keys = [...order.filter((k) => k in params), ...Object.keys(params).filter((k) => !order.includes(k))];
  return keys.map((k) => `${PARAMS[k] ?? k}: ${params[k]}`).join("\n");
}
function metadataText(meta) {
  const s = meta.summary, lines = [`${s.format} · ${s.width} × ${s.height} · ${fmtBytes(s.bytes)} · ${s.color}${s.bits ? ` · ${s.bits} bit` : ""}`];
  if (meta.camera?.title) lines.push(`Kamera: ${[meta.camera.title, meta.camera.lens, meta.camera.exposure, meta.camera.aperture, meta.camera.iso, meta.camera.focal, meta.camera.taken].filter(Boolean).join(" · ")}`);
  if (meta.software?.length) lines.push(`Yazılım: ${meta.software.map((x) => x.value).join(", ")}`);
  for (const key of ["xmp", "iptc", "png"]) for (const item of meta[key] ?? []) lines.push(`${item.label ?? item.field}: ${item.value}`);
  for (const n of meta.notes ?? []) lines.push(`Not: ${n.text}`);
  return lines.join("\n");
}
function reportText(item) {
  if (!item?.report) return "";
  const r = item.report, out = [`isai raporu — ${item.name}`];
  const verdict = VERDICTS[r.verdict] ?? VERDICTS.unknown;
  out.push("", verdict[1] + (r.probability != null ? ` (${pct(r.probability)})` : ""), verdict[2]);
  if (r.evidence.length) {
    out.push("", "Dosyadaki işaretler:");
    for (const e of r.evidence) out.push(`- [${SOURCE_TAGS[e.source] ?? "Bilgi"}] ${e.title}: ${e.detail}`);
  }
  if (r.metadata) out.push("", "Metadata:", metadataText(r.metadata));
  const params = r.provenance?.params;
  if (params && Object.keys(params).length) out.push("", "Üretim parametreleri:", paramsText(params));
  if (r.attribution) out.push("", `Üretici tahmini: ${r.attribution.novel ? "bilinen ailelere benzemiyor" : r.attribution.families[0].name} (en yakın model: ${r.attribution.model})`);
  const official = item.official;
  if (official?.openai?.state === "done") {
    const o = official.openai;
    out.push("", "OpenAI Verify:", `- ${o.detected ? "OpenAI işareti bulundu" : "OpenAI işareti bulunamadı"}`);
    for (const s of o.signals ?? []) out.push(`  ${s.name}: ${s.detected ? "bulundu" : "bulunamadı"}`);
  }
  if (official?.synthid?.state === "done") {
    const s = official.synthid;
    const word = s.detected ? "SynthID filigranı bulundu" : s.status === "not_detected" ? "SynthID filigranı bulunamadı" : `SynthID sonuç veremedi (${s.status})`;
    out.push("", "Google SynthID:", `- ${word}${s.confidence ? ` · güven: ${CONFIDENCE_LABELS[s.confidence] ?? s.confidence}` : ""}${s.partner ? ` · üretici: ${PARTNER_LABELS[String(s.partner).toLowerCase()] ?? s.partner}` : ""}${s.c2pa === true ? " · Content Credentials bulundu" : s.c2pa === false ? " · Content Credentials yok" : ""}`);
  }
  if (r.models?.length) {
    out.push("", "Modeller:");
    for (const m of r.models) out.push(`- ${m.name}${m.weight ? "" : " *"}: ${m.probability == null ? "—" : pct(m.probability)}`);
  }
  return out.join("\n");
}

/* Olaylar */
$("pick").onclick = () => $("file").click();
$("file").onchange = () => { addFiles($("file").files); $("file").value = ""; };
$("shot").onclick = () => obtain($("shot"), "Ekranda bir alan seç. Vazgeçmek için Esc.", async () => [await (await api("/api/screenshot", new FormData())).blob(), "Ekran görüntüsü"]);
$("link").onsubmit = async (event) => {
  event.preventDefault();
  const url = $("url").value.trim();
  if (!url) return $("url").focus();
  const button = event.submitter ?? $("link").querySelector("button");
  if (await obtain(button, "Görsel indiriliyor…", async () => [await (await api("/api/fetch", form({ url }))).blob(), url])) $("url").value = "";
};
$("crop").onclick = () => { setSelecting(!selecting); render(); };
$("uncrop").onclick = () => current && reanalyze(current, null);
addEventListener("keydown", (event) => { if (event.key === "Escape" && selecting) { setSelecting(false); render(); } });

$("figure").addEventListener("pointerdown", (start) => {
  if (!selecting || !current) return;
  start.preventDefault();
  const frame = $("view").getBoundingClientRect(), box = $("selection");
  const at = (e) => [Math.min(Math.max(e.clientX - frame.left, 0), frame.width), Math.min(Math.max(e.clientY - frame.top, 0), frame.height)];
  const [x0, y0] = at(start);
  let area = null;
  const move = (e) => {
    const [x, y] = at(e);
    area = [Math.min(x, x0), Math.min(y, y0), Math.abs(x - x0), Math.abs(y - y0)];
    box.hidden = false;
    ["left", "top", "width", "height"].forEach((side, i) => { box.style[side] = `${area[i]}px`; });
  };
  const stop = (e) => {
    removeEventListener("pointermove", move);
    removeEventListener("pointerup", stop);
    removeEventListener("pointercancel", stop);
    const scaleX = current.report.file.width / frame.width, scaleY = current.report.file.height / frame.height;
    setSelecting(false);
    const crop = area?.map((v, i) => Math.round(v * (i % 2 ? scaleY : scaleX)));
    if (e.type === "pointerup" && crop && crop[2] >= 64 && crop[3] >= 64) reanalyze(current, crop);
    else { render(); $("hint").textContent = "Seçim çok küçük. En az 64 × 64 piksellik bir alan çiz."; }
  };
  addEventListener("pointermove", move);
  addEventListener("pointerup", stop);
  addEventListener("pointercancel", stop);
});

addEventListener("paste", (event) => {
  const files = [...(event.clipboardData?.files ?? [])].filter((f) => f.type.startsWith("image/"));
  if (files.length) { event.preventDefault(); addFiles(files); }
});
let dragDepth = 0;
function endDrag() { dragDepth = 0; $("drop").hidden = true; document.body.classList.remove("dragging"); rain?.drag(false); }
const hasFiles = (event) => [...(event.dataTransfer?.types ?? [])].includes("Files");
addEventListener("dragenter", (event) => { if (!hasFiles(event)) return; event.preventDefault(); dragDepth++; $("drop").hidden = false; document.body.classList.add("dragging"); rain?.drag(true, event.clientX, event.clientY); });
addEventListener("dragover", (event) => { if (!hasFiles(event)) return; event.preventDefault(); rain?.drag(true, event.clientX, event.clientY); });
addEventListener("dragleave", (event) => { if (!hasFiles(event)) return; dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) endDrag(); });
addEventListener("drop", (event) => { event.preventDefault(); endDrag(); dropPoint = { x: event.clientX, y: event.clientY }; addFiles(event.dataTransfer?.files ?? []); dropPoint = null; });

async function poll() {
  try {
    last = await (await api("/api/status")).json();
    band = last.band ?? band;
    officialAuto = last.official_auto !== false;
    showStatus();
  } catch (error) {
    say(error.message, true);
  }
  if (last?.ready) {
    ready = true;
    if (current) render();
  } else {
    setTimeout(poll, 1000);
  }
}
const bar = document.querySelector(".bar");
const syncBar = () => document.documentElement.style.setProperty("--bar-h", `${bar.getBoundingClientRect().height}px`);
new ResizeObserver(syncBar).observe(bar);
syncBar();
render();
poll();

/* Açılış sahnesi: seçilen kürenin içinden ana ekrana geçilir. */
const page = [document.querySelector(".bar"), $("main")];
let intro = null, introOpen = true;
function arrive(spot) {
  rain?.hold(false);
  if (!spot) return;
  for (const part of page) {
    const box = part.getBoundingClientRect();
    part.style.transformOrigin = `${spot.x - box.left}px ${spot.y - box.top}px`;
    part.classList.add("arriving");
    part.addEventListener("animationend", (event) => { if (event.target === part) { part.classList.remove("arriving"); part.style.transformOrigin = ""; } });
  }
}
function endIntro() {
  if (!introOpen) return;
  introOpen = false;
  intro?.close();
  $("intro").remove();
  for (const part of page) part.inert = false;
  document.body.classList.remove("intro-open");
  rain?.hold(false);
  $("pick").focus({ preventScroll: true, focusVisible: false });
}
if (matchMedia("(prefers-reduced-motion: reduce)").matches) endIntro();
else {
  for (const part of page) part.inert = true;
  document.body.classList.add("intro-open");
  $("skip").onclick = endIntro;
  addEventListener("keydown", (event) => { if (event.key === "Escape") endIntro(); });
  addEventListener("dragenter", endIntro);
  addEventListener("paste", endIntro);
  import("./intro.js").then((module) => { if (introOpen) intro = module.createIntro($("intro"), { onPick: (_, spot) => arrive(spot), onDone: endIntro }); })
    .catch((error) => { console.warn("Açılış sahnesi açılamadı:", error); endIntro(); });
}
import("./rain.js").then((module) => { rain = module.createRain($("rain"), $("view"), $("figure")); if (introOpen) rain.hold(true); render(); }).catch((error) => console.warn("Akış açılamadı:", error));
