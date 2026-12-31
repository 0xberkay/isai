<p align="center">
  <img src="docs/assets/logo.svg" alt="isai logosu" width="72">
</p>

<h1 align="center">isai</h1>

<p align="center">
  <a href="README.md"><img src="https://img.shields.io/badge/T%C3%BCrk%C3%A7e-46d17a?style=for-the-badge" alt="Türkçe"></a>
  <img alt="Python: 3.12+" src="https://img.shields.io/badge/python-3.12%2B-3776ab?style=for-the-badge&amp;logo=python&amp;logoColor=white">
  <img alt="API: FastAPI" src="https://img.shields.io/badge/API-FastAPI-009688?style=for-the-badge&amp;logo=fastapi&amp;logoColor=white">
  <img alt="Arayüz: Vite + three.js" src="https://img.shields.io/badge/aray%C3%BCz-Vite%20%2B%20three.js-6a3ff2?style=for-the-badge&amp;logo=threedotjs&amp;logoColor=white">
  <img alt="Çalışma: yerel" src="https://img.shields.io/badge/%C3%A7al%C4%B1%C5%9Fma-yerel-46d17a?style=for-the-badge">
  <img alt="Lisans: CC BY-NC 4.0" src="https://img.shields.io/badge/lisans-CC%20BY--NC%204.0-orange?style=for-the-badge">
</p>

<p align="center">
  <strong>Bir görselin yapay zekâ üretimi olup olmadığını kendi bilgisayarında, birden çok kanıtla inceler.</strong><br>
  <sub>dosya kaydı · metadata · filigran · 9 model · ekran görüntüsü ayrıştırma</sub>
</p>

<p align="center">
  <img src="docs/assets/home.png" alt="isai ana ekranı: siyah zemin üzerinde fosfor yeşili kod yağmuru ve Görseli buraya bırak başlığı" width="820">
</p>

Görseli sürükle, `Ctrl+V` ile yapıştır, adresini yaz ya da **Ekrandan al** ile alan seç. isai aynı görsel üzerinde dosya kaydını, metadata'yı, görünmez filigranları, 9 bağımsız modeli ve OpenCV izlerini birlikte değerlendirip tek bir sonuca indirger. İnceleme bu bilgisayarda yapılır; görsel yalnızca sonuç ekranındaki **Resmî doğrulama** bölümü kullanılırsa dışarı çıkar.

> **Yerelde çalışır, kesin hüküm vermez.** API ve arayüz aynı makinede koşar. Sonuç bir kanıt değerlendirmesidir; otomatik yüklemeyi kapatmak için `.env` içine `ISAI_OFFICIAL_AUTO=0` yaz.

## Demo

<p align="center">
  <img src="docs/assets/demo.gif" alt="isai tanıtımı: açılış sahnesinde Yalan küresine tıklanıyor, görsel yükleniyor, bitlerine ayrılıyor ve sonuç ekranı model oylarıyla açılıyor" width="860">
  <br>
  <sub><strong>Açılıştan sonuca</strong> — çalışan arayüzden alınan karelerle 10 saniyelik akış.</sub>
</p>

## Ekran görüntüleri

<p align="center">
  <a href="docs/assets/intro.jpg">Açılış sahnesi</a> ·
  <a href="docs/assets/home.png">Ana ekran</a> ·
  <a href="docs/assets/report.png">Sonuç ekranı</a> ·
  <a href="docs/assets/mobile.webp">Mobil</a>
</p>

<p align="center">
  <img src="docs/assets/intro.jpg" alt="isai açılış sahnesi: mercek başlı bir figür, avuçlarında gerçek için cam küre ve yalan için piksellerden küre tutuyor" width="720">
  <br>
  <sub>Açılış sahnesi: <strong>Gerçek mi, yalan mı?</strong> Seçim yapınca figür avucundan ana ekran açılır.</sub>
</p>

<p align="center">
  <img src="docs/assets/report.png" alt="isai sonuç ekranı: çiçek fotoğrafının incelenmesi, 9 modelin oyu ve yüzde 39 yapay zekâ olasılığı" width="760">
  <br>
  <sub>Sonuç ekranı: dosya işaretleri, model oyları, olasılık göstergesi ve katmanlı inceleme araçları.</sub>
</p>

<p align="center">
  <img src="docs/assets/mobile.webp" alt="isai mobil görünümü: tek sütunda sonuç, model oyları ve metadata özeti" width="230">
  <br>
  <sub>Telefon genişliğinde düzen tek sütuna iner.</sub>
</p>

## Neden isai

- **Yerelde ve tek ekranda.** API ve arayüz aynı makinede çalışır; sonuç görsel başına ortalama 1 saniyede, en fazla 5 saniyede gelir.
- **Açık işaretler model tahminini ezer.** C2PA imzası, üretici kaydı, XMP/PNG metni veya bulunan bir filigran varsa sonucu doğrudan o belirler; yokluğu gerçeklik kanıtı sayılmaz.
- **9 model, kalibre tek puan.** Smaug, OpenFake'un iki sürümü, Detectra, Haywoodsloan, Community Forensics, Ateeqq, Perception Encoder ve OpenCV karar ağaçları ayrı ayrı oy verir. 7'si ağırlıklı puana katılır, 2'si yalnızca bilgi olarak gösterilir.
- **Ekran görüntüsünü anlar.** Ekran görüntüsündeki fotoğrafları kendisi ayırır, her birini ayrı puanlar; en yüksek puanlı fotoğraf sonucu belirler. İstersen elle alan da seçebilirsin.
- **Canlı üç boyutlu arayüz.** Açılışta three.js ile çizilen **Gerçek mi, yalan mı?** sahnesi, bırakılan görseli kendi bitlerine ayırıp yeniden birleştirir. WebGL yoksa veya sistemde azaltılmış hareket açıksa arayüz efektsiz çalışır.
- **Ağırlıklar sabit ve denetlenebilir.** Modeller sabit revizyonlarda `safetensors`/ONNX olarak indirilir; depolardan kod çalıştırılmaz.

## Neye bakar

| Katman | İçerik | Sonuca etkisi |
|---|---|---|
| Dosya kaydı | C2PA içerik kimliği, IPTC/XMP yapay zekâ kayıtları, SD/ComfyUI/InvokeAI/NovelAI parametreleri, üretici adları | Bulunursa belirleyici |
| Metadata | EXIF kamera (makine, lens, pozlama, ISO, tarih), yazılım izleri, XMP/IPTC alanları, PNG metin alanları, etiketler, açıklama, ICC profili, kapsayıcı yapısı (PNG parçaları, JPEG segmentleri), dosya sonuna eklenmiş veri, konum ve kişisel bilgi uyarıları | Yapay zekâ kaydı varsa belirleyici; gerisi bilgi |
| Filigran | SynthID (Google, OpenAI; iki ayrı dedektörle), eski GPT Image desenleri, Nova Canvas, SD/SDXL/FLUX, ByteDance; görünür Gemini, Grok, Kling, Bing, Meta, Qwen, Doubao, Jimeng, DALL·E 2 işaretleri | Bulunursa belirleyici |
| Modeller | Smaug, OpenFake (iki sürüm), Detectra, Haywoodsloan, Community Forensics, Ateeqq, Perception Encoder (üstünde bu proje için eğitilmiş katman) | Kalibre edilmiş birleşik puan |
| Üretici tahmini | OpenFake atıf başlığı, 15 aile | Yalnızca bilgi |
| OpenCV izleri | 66 ölçüm: Bayer/demosaicing izi, gürültünün ışığa bağlılığı ve dağılımı, frekans tayfı, komşu piksel istatistikleri (SRM, LBP), kanallar arası renk ilişkisi; karar ağaçlarıyla birleştirilir | Kalibre edilmiş birleşik puan |
| Gözle inceleme | Bölge haritası, sıkıştırma farkı, gürültü, frekans | Yalnızca bilgi |

Metadata incelemesi `exiftool` ile yapılır. Sonuç ekranında bulunan bilgi aileleri (EXIF, XMP, IPTC, ICC, C2PA, GPS, PNG metin), dosya künyesi, kamera kartı, yazılım izleri, açıklama ve etiketler, gizlilik/şüphe uyarıları; ardından açılır bölümlerde C2PA kaydı, XMP, IPTC, PNG metin alanları, kapsayıcı yapısı ve aranabilir ham alan listesi gösterilir. Görseldeki tüm alanlar kopyalanabilir.

## Modeller

9 oy verici vardır. İkisi (`haywoodsloan`, `ateeqq`) ölçümde katkı vermediği için ağırlığı sıfırdır ve yalnızca bilgi olarak gösterilir; kalan 7'si kalibre edilmiş ortak puana katılır.

| Model | Ne yapar | Lisans | Ağırlık | Göreli pay |
|---|---|---|---:|---:|
| **Perception Encoder** | Meta'nın açık görme modeli; üstüne 60'tan fazla üreticiden 7.100 görselle bu proje için tek katman eğitildi | Apache-2.0 | 0,3364 | %25,9 |
| **OpenCV izleri** | Sinir ağı değil: Bayer/demosaicing, gürültü, frekans, SRM/LBP ve renk ilişkileri üzerine 66 ölçüm ve karar ağaçları; puanı hangi ölçümün ittiğini de açıklar | Bu proje | 0,2800 | %21,6 |
| **Detectra** | Web koşullarına (küçültme, JPEG) göre eğitilmiş ONNX modeli; yanlış alarmı düşük | CC BY-NC 4.0 | 0,2181 | %16,8 |
| **OpenFake metin/ekran** | OpenFake SwinV2'nin LoRA'lı sürümü; ekran görüntüsü, infografik ve meme'lerde yanlış alarmı azaltır | CC BY-NC 4.0 | 0,1453 | %11,2 |
| **OpenFake SwinV2** | McGill/Mila modeli; genel yapay zekâ tespiti ve üretici ailesi tahmini için özellik sağlar | CC BY-NC 4.0 | 0,1426 | %11,0 |
| **Smaug** | Abacus.AI modeli; gerçek dünya görsellerinde güçlü açık model, üç kırpımın ortalamasını alır | Apache-2.0 | 0,1404 | %10,8 |
| **Community Forensics** | Binlerce üreticiyle eğitilmiş ViT; piksel izlerine bakar | MIT | 0,0365 | %2,8 |
| **Haywoodsloan SwinV2** | Sosyal medya görselleriyle sürekli eğitilen genel dedektör | Apache-2.0 | 0 | bilgi |
| **Ateeqq SigLIP** | SigLIP tabanlı yaygın genel dedektör | Apache-2.0 | 0 | bilgi |

<p align="center">
  <img src="docs/assets/model-weights.svg" alt="Ortak puandaki model payları: Perception Encoder yüzde 25,9, OpenCV izleri yüzde 21,6, Detectra yüzde 16,8, OpenFake metin/ekran yüzde 11,2, OpenFake SwinV2 yüzde 11,0, Smaug yüzde 10,8, Community Forensics yüzde 2,8, Haywoodsloan ve Ateeqq yüzde 0" width="760">
</p>

Ağırlıklar `isai/calibration.json` içinde saklanır (toplam 1,2993; puan `bias + ölçek × ağırlıklı toplam` olarak hesaplanır ve ±10 aralığına kırpılır). İki modelin sıfır ağırlıklı olması, ayırt etmediği anlamına gelir; uygulama onları yine de listeler. OpenFake ve Detectra'nın lisansı **CC BY-NC 4.0** olduğu için proje bu modellerle ticari amaçla kullanılamaz; eğitim verisi OpenFake görselleri içerdiğinden `pe_head.npz` ve `forensic.npz` de aynı kısıtı taşır.

### Filigran dedektörleri

SynthID taraması iki dedektörle birlikte çalışır; biri bile bulursa sonuç "işaret var" olur ve kanıt satırında hangisinin bulduğu yazar.

1. **Şablon eşleşmesi** (`isai/watermark/worker.mjs`): bütün görselde arar.
2. **SynthID Finder** (`isai/watermark/finder/`): görseli 8×8 DCT bloklarına ayırıp Google ve OpenAI desenleriyle karşılaştırır. Önce bütün görsele, sonra ölçeklenmemiş kırpmalara bakar. Modeller görseli şüpheli bulduysa (puan ≥ %50) ölçeklenmiş ve ekrandan alınmış kopyaları da tarar. CUDA varsa ekran kartında, yoksa CPU'da çalışır.

GPT Image 1, 1.5 ve ilk dönem 2 desenleri büyük olasılıkla SynthID değil, modelin kendi izidir; bu yüzden "OpenAI piksel deseni" adıyla gösterilir. Bu da resmî SynthID çözücüsü değildir. Ham puanlar `--json` çıktısında `watermarks.finder` altındadır. Kırpma aramasında çıkan zayıf eşleşme (güç < 8,5), modeller de şüpheli bulmadıysa yalnızca not olarak gösterilir ve sonuca katılmaz.

## Nasıl çalışır

<p align="center">
  <img src="docs/assets/architecture.svg" alt="isai inceleme hattı: görsel önce dosya kaydı, filigran, modeller ve OpenCV izleri katmanlarına gider; sonra kalibre birleşik puan ve karar aşamasına bağlanır" width="760">
</p>

1. **Dosya kaydı ve metadata** içerik üreticisinin bıraktığı açık izleri arar. C2PA imzası pakete dahil resmî güven listesiyle (`isai/trust/`) denetlenir; imzası bozuk kayıt sonuca katılmaz.
2. **Filigran katmanı** hem şablon hem Finder dedektörüyle çalışır; görünür logoları da raporlar.
3. **Modeller** aynı görsel için logit üretir. Smaug kısa kenarı 576'ya indirip üç 528'lik kırpımın ortalamasını alır; Perception Encoder, OpenFake ve Detectra 384–440 piksel giriş kullanır; OpenCV ölçümleri orijinal çözünürlükte yapılır.
4. **Birleştirme** (`isai/fusion.py`) logitleri kalibre ağırlıklarla toplar. Gerçek fotoğraflarda nadiren yanılan modellerden AI olduğundan çok emin olan varsa (`objection` eşikleri) sonuç en fazla "belirsiz" olur.
5. **Sonuç:** Dosyada `generated` işareti varsa **Yapay zekâ üretimi**, `edited` işareti varsa **Yapay zekâ ile düzenlenmiş**; açık işaret yoksa puan ≥ %70 **Büyük olasılıkla yapay zekâ**, %45–70 **Belirsiz**, < %45 **Yapay zekâ izi bulunmadı** olur.
6. **Ekran görüntüsü** içindeki fotoğraflar otomatik ayrılır ve ayrı ayrı puanlanır. En yüksek puanlı fotoğraf sonucu belirler; kullanıcı isterse tek bir fotoğrafın üzerine tıklayıp yalnızca onu inceletebilir.

## Ölçülen başarı

Aşağıdaki sonuçlar **yalnızca model puanıyla**, filigran ve dosya kaydı olmadan ölçüldü (26 Aralık 2026). "Web" satırları aynı görsellerin küçültülmüş ve JPEG'lenmiş kopyalarıdır.

### Dış sınav

Hiçbir kaynağı eğitimde ya da kalibrasyonda kullanılmadı: 320 gerçek (LSDIR, COCO, Food101, iNaturalist) ve 250 AI (Nano Banana, Nano Banana Pro, başka bir kaynaktan Qwen-Image 2.1).

<p align="center">
  <img src="docs/assets/bench-accuracy.svg" alt="Dış sınavda AI yakalama: özgün dosyada yüzde 90,8'den yüzde 96,4'e, web kopyasında yüzde 72,0'den yüzde 81,2'ye" width="760">
</p>

| | AI doğru yakalanan | Belirsiz | Kaçan | Gerçeğe yanlış "AI" |
|---|---:|---:|---:|---:|
| Özgün dosya, önceki sürüm | %90,8 | %4,0 | %5,2 | %1,9 |
| Özgün dosya | **%96,4** | %1,2 | **%2,4** | %2,2 |
| Web, önceki sürüm | %72,0 | %10,0 | %18,0 | %1,2 |
| Web | **%81,2** | %8,4 | **%10,4** | %0,9 |

Qwen-Image 2.1'in kendisi eğitimde vardı (başka bir veri setinden); Nano Banana Pro yoktu, Nano Banana ailesinden yalnızca birkaç örnek vardı. Kalan görseller "belirsiz" sayıldı.

### Görülmemiş üretici

Perception Encoder ve OpenCV sınıflandırıcıları bu setin üreticilerini ve fotoğraf kaynaklarını görmeden eğitildi; ağırlıkların öğrenilmediği yarıda ölçüldü.

| Set | Gerçek / AI | Yakalanan | Belirsiz | Kaçan | Yanlış "AI" |
|---|---|---:|---:|---:|---:|
| Unsplash, Flickr30k; FLUX.2, Qwen-Image 2.1, GPT-Image 2 ve 2.5, Gemini 3.1 | 166 / 142 | %95,1 | %2,8 | %2,1 | %0,6 |
| Aynı set, web | 166 / 142 | %85,9 | %4,9 | %9,2 | %1,2 |

Örneklem küçük; oranlar birkaç görselle oynar. En zayıf nokta küçültülmüş Qwen-Image 2.1 (%60 yakalama). En çok yanlış alarm LSDIR'de (%8). Haywoodsloan ve Ateeqq katkı vermediği için sıfır ağırlıkla yalnızca bilgi olarak gösterilir.

OpenCV izleri özgün dosyada işe yarar (dış sınavda yakalama %93,6'dan %96,4'e), küçültülmüş kopyada yaramaz (%82,8'den %81,2'ye): Bayer ve gürültü izi yeniden boyutlandırmada silinir. Denenip alınmayan yöntem: üreticinin VAE'siyle yeniden kurma hatası (AEROBLADE); FLUX.2 ve Qwen-Image VAE'leri gerçek fotoğrafı da çok iyi kurduğu için ayırt etmedi.

### Filigran ve desen tespiti

Uygulamanın tamamıyla (şablon + Finder) ölçülen sonuçlar:

<p align="center">
  <img src="docs/assets/bench-watermark.svg" alt="Filigran tespiti: Gemini 37/40, Nano Banana Pro 30/40, GPT Image 2 36/40, GPT Image 1 orijinal 40/40 ve kırpılmış 0/40, Qwen-Image 0/40, gerçek fotoğraf yanlış alarm 0/117" width="760">
</p>

| Set | Orijinal | %70 küçültme + JPEG 80 | Kırpma + %80 küçültme + JPEG 80 |
|---|---|---|---|
| Gemini 3.1 Flash Image | 40/40 | 40/40 | 37/40 |
| Nano Banana Pro | 40/40 | 40/40 | 30/40 |
| GPT Image 2 (*) | 40/40 | 40/40 | 36/40 |
| GPT Image 1 | 40/40 | 39/40 | 0/40 |
| Qwen-Image 2.1 (desen yok, yanlış eşleşme) | 0/40 | 0/40 | 0/40 |
| Gerçek fotoğraf (yanlış alarm) | 0/117 | 0/117 | 0/117 |

(*) Desen bu veri setinden çıkarıldığı için iyimser olabilir. 8,5 sınırı da bu gerçek fotoğraflara bakılarak seçildi; yanlış alarm satırı bağımsız bir test değildir. Finder, model şartı olmadan tek başına çalıştırıldığında 351 gerçek kopyanın 6'sında yanılıyor. Eski dedektör kırpılmış kopyaların hiçbirinde filigran bulamıyordu, GPT Image 1'i hiç tanımıyordu ve küçültülmüş Nano Banana Pro'larda 22/40 buluyordu. Kırpılmış GPT Image 1 görsellerinde desen bulunamıyor; orada yalnızca modeller karar veriyor.

### Test durumu

```text
$ uv run pytest -q
43 passed in 9.44s
```

İlk SynthID Finder eklemesinde 24 test vardı; bugün arayüz, filigran ve CLI davranışları 43 testle korunuyor.

## Resmî doğrulama

Sonuç ekranındaki **Resmî doğrulama** bölümü, görseli Playwright ile iki siteye de yükler ve yanıtı Türkçe olarak gösterir. Görsel yalnızca bu iş için bu bilgisayardan çıkar; otomatik yüklemeyi kapatmak için `.env` içine `ISAI_OFFICIAL_AUTO=0` yaz (o zaman görsel ancak düğmeye basınca gönderilir).

- **OpenAI Verify** — <https://openai.com/verify>: OpenAI araçlarına ait C2PA ve SynthID işaretlerini denetler. Anahtar gerekmez. Site Turnstile kullandığı için tarayıcı Xvfb sanal ekranında görünür Chrome olarak açılır. `.env` dosyasına `OPENAI_API_KEY` yazarsan sonuç bölümünde "Anahtarla doğrula" düğmesi de çıkar; o görsel OpenAI API'sine gider.
- **Google SynthID** — <https://synthid.com>: Google, OpenAI ve öteki ortakların SynthID filigranlarını denetler. Sonuç için Google ya da ChatGPT oturumu ister. İlk kez arayüzdeki "SynthID'de oturum aç" düğmesine bas ya da terminalde `uv run isai giris` çalıştır; açılan pencerede giriş yap. Oturum `~/.cache/isai/browser/synthid` içinde saklanır, bir daha sorulmaz. Site günlük kullanım sınırı koyabilir.

Siteler yalnızca kendi üreticilerinin işaretlerini doğrular; "işaret bulunamadı" sonucu görselin gerçek ya da başka bir modelin ürünü olmadığını göstermez. SynthID'nin kullanım şartları toplu otomatik sorguyu yasaklar; bu bölüm her görsel için tek istek atar.

## Kurulum ve çalıştırma

Gerekenler: [uv](https://docs.astral.sh/uv/), Node 22.12+ ve npm, `exiftool`. Resmî doğrulama otomasyonu için `Xvfb` önerilir (yoksa görünür tarayıcı ya da başsız Chromium denenir). Ekran görüntüsü için Wayland'de `grim` ve `slurp`, X11'de `maim` gerekir. Modeller ilk açılışta Hugging Face'ten indirilir (yaklaşık 4,5 GB) ve verdiğin adresler indirilir.

En kısa yol:

```sh
./run.sh
```

`run.sh` bağımlılıkları senkronize eder, Playwright tarayıcısını denetler, API'yi `127.0.0.1:7860` üzerinde başlatır, arayüz bağımlılıklarını kurar ve Vite'ı `http://localhost:7861` adresinde açar. `Ctrl+C` ikisini de temiz kapatır. Farklı API portu için `ISAI_API_PORT=8000 ./run.sh` kullanabilirsin; bu durumda `site/.env` içine `VITE_API_URL=http://127.0.0.1:8000` yazman gerekir.

Elle iki terminalde:

```sh
uv sync
uv run playwright install chromium   # resmî doğrulama tarayıcısı
uv run isai api                      # API: http://127.0.0.1:7860
```

```sh
cd site
npm install
npm run dev                          # site: http://localhost:7861
```

Arayüz ayrı bir npm projesidir (Vite, three.js) ve API'ye tarayıcıdan bağlanır. `npm run build` statik dosyaları `site/dist/` içine üretir, `npm run preview` onları açar. API başka bir porttaysa `site/.env` içine `VITE_API_URL` yaz. Site başka bir adresten açılacaksa o adresi kökteki `.env` dosyasında `ISAI_SITE_ORIGINS` ile tanıt; API listede olmayan siteleri reddeder.

### Ayar dosyası

`.env.example` dosyasını `.env` olarak kopyala; `.env` git'e girmez.

| Değişken | Görev |
|---|---|
| `OPENAI_API_KEY` | İsteğe bağlı. Sonuç ekranına "Anahtarla doğrula" düğmesi ekler; yalnızca düğmeye basılırsa görsel OpenAI API'sine gider. |
| `ISAI_OFFICIAL_AUTO` | `0` yaparsan görsel otomatik olarak OpenAI Verify ve SynthID sitelerine yüklenmez; yalnızca düğmeye basınca gönderilir. |
| `ISAI_SITE_ORIGINS` | API'ye bağlanabilecek site adresleri, virgülle ayrılır. Varsayılan: `http://localhost:7861,http://127.0.0.1:7861`. `*` yok sayılır. |
| `ISAI_ALLOWED_HOSTS` | Tailscale/MagicDNS gibi yerel olmayan Host adlarını kabul etmek için virgülle ayrılmış liste. |
| `ISAI_BROWSER_HEADED` | `1` yaparsan resmî doğrulama tarayıcısı görünür pencerede açılır (sorun ayıklamak için). |
| `ISAI_BROWSER_PROFILE` | Tarayıcı oturum klasörü; SynthID girişi burada saklanır. Varsayılan: `~/.cache/isai/browser`. |

### Komut satırı

API açıksa komutlar onun yüklü modellerini kullanır; kapalıysa modelleri kendisi yükler.

```sh
uv run isai bak foto.jpg klasor/ https://ornek.com/gorsel.png
uv run isai bak foto.jpg --json
uv run isai ekran --bildir     # alan seç, sonucu bildirim olarak göster
uv run isai pano               # panodaki görseli incele
uv run isai giris              # SynthID oturumu aç (bir kez; tarayıcı penceresi açar)
```

niri kısayolu örneği (`~/.config/niri/config.kdl`, `binds` içinde):

```kdl
Mod+Shift+A { spawn "/tam/yol/isai/.venv/bin/isai" "ekran" "--bildir"; }
```

## Eğitim ve kalibrasyon

`isai/pe_head.npz`, `isai/forensic.npz` ve `isai/calibration.json` şöyle üretilir:

```sh
uv run --with pyarrow python scripts/fetch_train.py ~/.cache/isai/train --exclude index.json
uv run python scripts/train.py ~/.cache/isai/train/index.json
# Ağırlıklar, ölçüm kaynaklarını görmemiş kopyalarla öğrenilir; yoksa yeni sınıflandırıcılara fazla güvenilir.
uv run python scripts/train.py ~/.cache/isai/train/index.json --out /tmp/kor --hide qwen,flux.2,gpt-image,gemini,nano-banana,unsplash,flickr
uv run python scripts/calibrate.py index.json --heads /tmp/kor --write
```

Eğitim görselleri `~/.cache/isai/train` içinde durur; yeniden eğitmeyeceksen silebilirsin.

## Sınırlar

- Sonuç bir kanıt değerlendirmesidir, kesin hüküm değildir. Bir kişi hakkında karar vermek için tek başına kullanma.
- İşaret bulunmaması görselin gerçek olduğunu göstermez. Ekran görüntüsü ve sosyal medya, dosya kayıtlarını siler.
- SynthID şablonları resmî değildir; örnek görsellerden çıkarılmıştır. Google ve OpenAI bunları değiştirirse tespit düşer.
- Dosya bilgileri elle yazılabilir. C2PA imzalayanı pakete dahil resmî güven listesiyle denetlenir; imzası bozuk kayıt sonuca katılmaz.
- Resmî doğrulama siteleri (openai.com/verify, synthid.com) sayfalarını değiştirirse Playwright otomasyonu güncelleme isteyebilir.
- Gerçek bir fotoğraftaki küçük yapay zekâ düzenlemesi gözden kaçabilir.
- OpenFake ve Detectra **CC BY-NC 4.0** olduğu için proje ticari kullanıma kapalıdır.

## Geliştirme

```sh
uv run pytest
bun build sidecar/worker.ts --target=node --outfile=isai/watermark/worker.mjs
cd site && npm run build
```

README görsellerini yenile:

```sh
# Demo GIF'i: API ve arayüz açıkken (./run.sh) arayüzden kare kare alır.
xvfb-run -a .venv/bin/python scripts/make_demo_gif.py
```

Betik Playwright ile açılış sahnesini, görsel yüklemeyi ve sonuç ekranını kaydeder; kareleri `docs/assets/demo.gif` olarak birleştirir (`--image`, `--width`, `--fps` ile değiştirilebilir). Masaüstü oturumu varsa `xvfb-run` olmadan da çalışır.

Depo düzeni:

| Yol | İçerik |
|---|---|
| `isai/` | Python API, inceleme hattı, modeller, metadata, filigran ve birleştirme |
| `isai/watermark/finder/` | SynthID Finder (MIT) |
| `site/` | Vite + three.js arayüzü |
| `sidecar/` | Filigran çalışanı (`worker.ts` → `isai/watermark/worker.mjs`) |
| `scripts/` | Veri toplama, eğitim, kalibrasyon ve README demo GIF'i |
| `tests/` | 43 pytest testi |
| `docs/assets/` | README görselleri, grafikleri ve demo GIF'i |

## Lisanslar ve kaynaklar

Bu depodaki özgün kod ve dokümantasyon **[CC BY-NC 4.0](LICENSE)** (Attribution-NonCommercial 4.0 International) lisansı altındadır; ticari kullanıma kapalıdır. Üçüncü taraf bileşenler kendi lisanslarını korur.

Filigran dedektörleri [ai-watermark-addon](https://github.com/s-gehring/ai-watermark-addon) projesinden (MIT) alınmıştır; bkz. `sidecar/vendor/`. SynthID Finder [Rinne414/SynthID-detector](https://github.com/Rinne414/SynthID-detector) projesinden (MIT) alınmıştır; bkz. `isai/watermark/finder/`. OpenFake ve Detectra ağırlıkları **CC BY-NC 4.0**'dır, `pe_head.npz` ve `forensic.npz` de OpenFake görselleriyle eğitildi: proje bu modellerle ticari amaçla kullanılamaz. Yazı tipi Archivo'dur (SIL OFL). Arayüzdeki kod yağmuru three.js (MIT) ile çizilir.
