# Performans raporu

Bu belgede iki ayrı şey var: kodla yapılan simülasyon ölçümleri ve bir tarayıcıda yapılan gerçek kare ölçümü. Birbirinin yerine geçmezler.

## 1. Simülasyon (donanımdan bağımsız)

`npm run simulate`, 8 farklı moddan 200 tur × 500 bölüm üretir ve her bölümü doğrulayıcı botla oynar.

12 Aralık 2026 sonucu (Windows 11, Node 24). Bu tablo zorluk yumuşatılmadan önceki ayarlarla alındı (hız sınırı 4.1 rad/s, pencere 0.085 s); yeni ayarlarla (3.4 rad/s, 0.12 s) 100 000 bölümlük çalıştırmanın sonucu henüz buraya işlenmedi.

| Ölçü | Değer |
| --- | --- |
| Üretilen bölüm | 100 000 |
| Botun geçemediği bölüm | 0 |
| En dar kullanılan pencere | 0.087 s (alt sınır 0.085 s) |
| En hızlı dönüş | 4.10 rad/s (sınır 4.1) |
| Görülen davranış / malzeme / boss / olay | 24 / 24 / 12 / 15 |
| Süre | 289 s, bölüm başına 2.9 ms (üretim + doğrulama) |
| Art arda birebir aynı bölüm | 4 |

Bu ilk çalıştırma, art arda 4 kez birebir aynı bölüm buldu. Neden: olayın zorladığı malzeme, dönüş seçildikten sonra uygulanıyordu; seviye 2'de tek malzeme açık olduğunda aynı dönüş yeniden seçilebiliyordu. Düzeltmeden sonra 100 000 bölüm yeniden çalıştırıldı ve testin bütün koşulları geçti: geçilemeyen bölüm 0, art arda aynı bölüm 0, pencere ve hız sınırları korundu.

Kare hızı bağımsızlığı `tests/sim.test.ts` içinde denenir: aynı 40 bölüm aynı atış zamanlarıyla 240, 60, 90, 120 ve 144 karelik dilimlerle oynatılır; saplanan bıçak açıları ve sonuç birebir aynı çıkmak zorundadır. Bu test geçiyor. Bu, oyun mantığının kare hızından etkilenmediğini gösterir; bir ekranın o hızda çizebildiğini göstermez.

## 2. Tarayıcıda gerçek ölçüm

Ortam: bu projenin geliştirildiği Windows 11 bilgisayar, Claude masaüstü uygulamasının içindeki Chromium 156 tarayıcı bölmesi, cihaz piksel oranı 1.25, WebGL. Üretim derlemesi `vite preview` ile `/tubis-knife/` altında açıldı. Ölçüm, oyun sırasında 5-6 saniye boyunca `requestAnimationFrame` aralıkları ve Phaser'ın adım + çizim süresi (yalnız CPU tarafı) kaydedilerek yapıldı; bu sırada yarım saniyede bir bıçak atıldı.

| Kalite | Kare aralığı ort. | p95 | en kötü | Kare başına CPU işi ort. | p95 |
| --- | --- | --- | --- | --- | --- |
| Düşük | 6.94 ms | 7.2 ms | 18.2 ms | 0.30 ms | 0.4 ms |
| Yüksek | 6.96 ms | 7.2 ms | 21.8 ms | 0.22 ms | 0.3 ms |
| Ultra | 6.98 ms | 7.2 ms | 37.1 ms | 0.30 ms | 0.4 ms |

6.9 ms'lik aralık bu ekranın yaklaşık 144 Hz'de yenilendiğini gösteriyor; oyun ölçüm boyunca bu hızı tuttu. En kötü değerler bölüm başlangıcında doku çizimiyle aynı ana denk geliyor. Bu ekranda canvas boyutu çözünürlük sınırına zaten ulaştığı için üç kalite düzeyi de aynı çizim ölçeğinde (1×) çalıştı; fark görülmemesi bundandır.

## Ölçülmeyenler

- Fiziksel telefonlarda ölçüm yapılmadı. Tarayıcı öykünmesi yalnızca ekran boyutunu ve dokunmayı taklit eder, telefon işlemcisini taklit etmez.
- 90 ve 120 Hz ekranda ayrı ölçüm yapılmadı; kare sınırı ayarı bu değerleri destekler ve mantık testi geçer, ama bu ekranlarda çizim doğrulanmadı.
- GPU süresi ayrıca ölçülmedi; tabloda yalnız CPU tarafı var.
