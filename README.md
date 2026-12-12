# Tubis Knife

Tarayıcıda oynanan, sonsuz bölümlü bıçak atma oyunu. Ortada dönen hedefe dokunarak, tıklayarak ya da Space ile bıçak fırlatırsın. Başka bir bıçağa veya engele çarparsan 3 bölüm geri dönersin; puanın o bölümün başındaki değere iner, ulaştığın en yüksek puan rekor olarak kalır. Zorlu modda tek hata turu bitirir. Bölümler her turda tohumdan yeniden üretilir ve her biri yayına çıkmadan önce bir bot tarafından oynanıp geçilebilir olduğu doğrulanır.

Oyun: https://r0yc0ld.github.io/tubis-knife/

## Oynanış

- Dokun, tıkla veya Space: bıçak at. F veya kum saati düğmesi: zamanı kısa süre yavaşlat. P veya Esc: duraklat.
- Her 5 bölümde bir boss gelir (12 aile, her biri 3 evreli).
- 24 dönüş davranışı, 24 hedef malzemesi, 15 rastgele olay, 60 bıçak, 59 başarım.
- Modlar: Sonsuz, Günlük, Zen, Zorlu, Hız, Boss Koşusu, Antrenman. Her modun rekoru ayrı tutulur.
- Gerçek para, reklam ve enerji sınırı yok. Rekorlar yalnızca cihazda tutulur, çevrimiçi skor tablosu yok.

## Geliştirme

Node 24 ve npm gerekir.

```
npm install
npm run dev          # http://localhost:5173
npm run typecheck
npm test             # birim testleri + 4 000 bölümlük simülasyon
npm run simulate     # 100 000 bölümlük simülasyon (birkaç dakika sürer)
npm run build
npm run e2e          # derlemeyi /tubis-knife/ altında açıp Playwright ile test eder
```

Yerelde `npm run e2e` kurulu Microsoft Edge'i kullanır. CI'da Playwright Chromium indirir.

Simgeleri `public/icons/icon.svg` dosyasından yeniden üretmek için: `node scripts/make-icons.mjs`.

## Yapı

```
src/
  config/       sabitler, mod kuralları, ekran oranı
  core/         tohumlu RNG, matematik, uygulama durumu
  physics/      sabit adımlı simülasyon (240 Hz), dönüş davranışları
  generation/   seviye yönetmeni ve doğrulayıcı bot
  data/         malzemeler, bosslar, olaylar, bıçaklar, başarımlar
  systems/      tur puanlaması, ilerleme ve ekonomi, performans
  effects/      kodla çizilen dokular (hedefler, bıçaklar, arka planlar)
  entities/     hedef görünümü
  audio/        Web Audio sentezi: efektler ve katmanlı müzik
  ui/           DOM arayüzü ve HUD
  storage/      sürümlü kayıt, göç, yedek
  localization/ Türkçe ve İngilizce metinler
  scenes/       Phaser sahnesi
tests/          Vitest
e2e/            Playwright
```

Ayrıntılar: [docs/PROGRESS.md](docs/PROGRESS.md), [docs/ASSETS.md](docs/ASSETS.md), [docs/PERFORMANCE.md](docs/PERFORMANCE.md).

## Dağıtım

`main` dalına her push'ta `.github/workflows/deploy.yml` tip denetimi, testler, derleme ve tarayıcı testlerini çalıştırır, ardından `dist` klasörünü GitHub Pages'e yükler. Depo ayarlarında Pages kaynağının "GitHub Actions" olması gerekir.
