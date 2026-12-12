# İlerleme

Son güncelleme: 12 Aralık 2026

## Bitenler

**Çekirdek oyun**
- Sabit adımlı simülasyon (1/240 s). Girdiler DOM olay zamanıyla simülasyon zamanına eşlenir, çizim iki adım arasında ara değerlenir. Atışlar zaman damgalarından önce asla işlenmez; bu, 60/90/120/144 karede aynı sonucun çıkmasını sağlar.
- Açısal çarpışma: bıçak-bıçak, zırh plakası, dış halka, hareketli engel, faz plakası.
- 24 dönüş davranışı, hepsi hız sınırının (4.1 rad/s) altında.

**Seviye üretimi**
- Tohumlu yönetmen: zorluk bütçesi, mekanik uyum tablosu, torba usulü seçim, bekleme süreleri, 10-20 bölümde bir yenilik, ilk kez gelen mekanik tek başına tanıtılır.
- Zorluk eğrisi logaritmik, dalgalı, her 5 bölümden sonra dinlenme bölümü, üst sınırda yumuşak tavan.
- Her bölüm, en az 0.085 s'lik pencere bekleyen temkinli bir botla oynanır. Bot 8 denemede geçemezse güvenli bir bölüm üretilir.
- 12 boss ailesi (3 evre), 15 olay.
- Her turda geçerli sistemler: Perfect, Combo, Critical Crack, Overdrive, Focus.
- Bölüme göre gelen 11 mekanik: meyve, zayıf nokta (kritik çatlak), zincir, bonus kapısı, kırılma, kalkan, çift halka, hareketli engel, faz, yerçekimi dönüşü, hassasiyet.

**İçerik ve ilerleme**
- 24 malzeme, her biri kendi rengi, vuruş sesi, parçacığı ve kırılma biçimiyle.
- 60 bıçak, 6 nadirlik, canlı mağaza önizlemesi. 59 başarım, bazıları özel bıçak verir.
- 7 mod, modlara ayrı rekor listesi, günlük meydan okuma (herkese aynı tohum).
- Kaçırınca tur bitmez, 3 bölüm geri gidilir (Zorlu mod hariç). Puan ve altın o bölümün başındaki değere döner, böylece aynı bölümleri tekrar oynayarak altın kasılamaz; rekorlar ulaşılan en yüksek puan ve seviyeyi sayar.
- Devam etme kuralı: aktif tur bölüm başında kaydedilir, yarıda kalan bölüm baştan oynanır. Menüye çıkınca rekorlar işlenir, Devam et aynı bölümden sürdürür.
- Zorluk 12 Aralık'ta yumuşatıldı: eğri daha yavaş yükselir, dönüş hızı en çok 3.4 rad/s, bot en az 0.12 s'lik atış penceresi bekler.

**Ses ve görüntü**
- Kodla çizilen tüm dokular, kodla sentezlenen 51 efekt ve 11 müzik parçası. Ayrıntı: [ASSETS.md](ASSETS.md).
- Ses zinciri: kodla üretilen oda yankısı, sıkıştırıcı ve sınırlayıcı, efektlerde hafif stereo konum, her vuruşun altında ortak gövde sesi, sert dalgalarda alçak geçiren süzgeç.
- Görsel: vuruşta toz bulutu ve genişleyen halka (Perfect'te altın), atışta iz, kırılmada şok dalgası.
- Vuruşta duraksama, sarsıntı, yakınlaşma, parçacık; ayarlardan kapatılabilir. `prefers-reduced-motion` desteklenir.

**Arayüz**
- Menü, modlar, günlük, antrenman, mağaza, koleksiyon, istatistik ve başarımlar, ayarlar, duraklatma, oyun sonu (rekor damgası, paylaşma kartı).
- Türkçe ve İngilizce.
- Uzun telefon ekranlarında oyun alanı yukarı ve aşağı uzar, HUD kenarlara yapışır; masaüstünde oyun ortada, yanlarda tema dolgusu.

**Altyapı**
- Kayıt sürümü 3, 1→2→3 göçleri, sağlama toplamı, bozuk kayıtta yedekten dönüş, JSON dışa/içe aktarma.
- Kalite (Düşük/Orta/Yüksek/Ultra/Otomatik) ve kare sınırı (30/60/90/120/144/ekran). Geliştirici göstergesi. Sekme gizlenince oyun durur.
- PWA: çevrimdışı oynanış, güncelleme gelince kullanıcıya sorulur.
- GitHub Actions ile Pages'e dağıtım.

## Testler

| Paket | Kapsam | Sonuç |
| --- | --- | --- |
| `tests/sim.test.ts` | dönüş davranışları, 60/90/120/144 karede aynı sonuç, çarpışma, üretimin tekrarlanabilirliği, boss sıklığı, ilk 200 bölüm | geçti |
| `tests/save.test.ts` | boş başlangıç, gidiş-dönüş, yedekten kurtarma, göç, hatalı değer temizliği, dışa/içe aktarma | geçti |
| `tests/progress.test.ts` | içerik sayıları, kimlik tekilliği, dil anahtarları ve yer tutucular, fiyatlar, satın alma, rekor, başarım | geçti |
| `tests/simulation.test.ts` | 4 000 bölüm (CI), `npm run simulate` ile 100 000 bölüm | bkz. [PERFORMANCE.md](PERFORMANCE.md) |
| `e2e/game.spec.ts` | telefon ve masaüstü: `/tubis-knife/` altında açılış, tur, atış, kaçırınca geri dönüş, menüye çıkıp devam, Zorlu modda oyun sonu, duraklatma, mağaza, dil ve yeniden yükleme, ekranlar, çevrimdışı | 16/16 geçti (Edge) |

Testlerin yazılması sırasında bulunan hata: kare sınırına düşen atış bir simülasyon adımı erken işleniyordu, bu da kare hızına göre farklı sonuç veriyordu. Düzeltildi. 100 000 bölümlük simülasyon ise art arda aynı bölümün gelebildiğini gösterdi; o da düzeltildi.

## Açık kalanlar

- 90 ve 120 Hz ekranda ve telefonda ölçüm yapılmadı (144 Hz geliştirme bilgisayarında ölçüldü). Bkz. [PERFORMANCE.md](PERFORMANCE.md).
- Fiziksel telefonda dokunma gecikmesi ve titreşim denenmedi; yalnızca tarayıcı öykünmesinde denendi.
