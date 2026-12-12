# Varlıklar ve lisanslar

Oyundaki görsel ve seslerin hiçbiri dışarıdan alınmış dosya değildir ve hiçbiri bir yapay görüntü ya da müzik üretme servisiyle üretilmedi. Hepsi oyun çalışırken kodla çizilir veya sentezlenir.

Görev tanımı görseller ve müzik için Brave'in yapay zekâ araçlarının denenmesini istiyordu. Bu oturumda o araçlara erişim yoktu, bu yüzden kullanılmadılar. Yerine aşağıdaki yöntemler kullanıldı.

## Görseller

| Ne | Nasıl | Dosya |
| --- | --- | --- |
| 24 hedef malzemesi, boss armaları | Canvas 2D ile çizim, tohumlu rastgele doku ayrıntısı | `src/effects/materialArt.ts` |
| 60 bıçak | Canvas 2D, satır tabanlı tanımdan (bıçak biçimi, sap, siper, renkler) | `src/effects/knifeArt.ts`, `src/data/knives.ts` |
| 7 ortam arka planı, eşyalar, parçacıklar | Canvas 2D | `src/effects/sceneryArt.ts` |
| Logo | SVG | `src/ui/logo.ts` |
| Arayüz simgeleri | Elle yazılmış SVG yolları | `src/ui/dom.ts` |
| Uygulama simgesi | SVG, PNG boyutları Playwright ile bu SVG'den alındı | `public/icons/icon.svg`, `scripts/make-icons.mjs` |

## Ses

| Ne | Nasıl | Dosya |
| --- | --- | --- |
| 51 ses efekti | Web Audio osilatör, gürültü ve zarf sentezi, her çalışta küçük perde sapması, kodla üretilmiş oda yankısı | `src/audio/sfx.ts` |
| 11 müzik parçası (menü, normal, sakin, yoğun, boss, altın, gizem, zen, hız, oyun sonu, rekor) | 112 BPM adım sıralayıcı, katmanlar (davul, bas, armoni, melodi, parıltı) oyun yoğunluğuna göre açılıp kapanır, parçalar arası geçiş yumuşak | `src/audio/music.ts` |

## Yazı tipleri

| Aile | Kullanım | Lisans | Kaynak |
| --- | --- | --- | --- |
| Ultra | Başlıklar, logo, puan | SIL Open Font License 1.1 | `@fontsource/ultra` |
| Chivo | Gövde metni, arayüz | SIL Open Font License 1.1 | `@fontsource/chivo` |

Yazı tipleri pakete gömülür, çalışırken dış bir sunucudan yüklenmez.

## Kod bağımlılıkları

| Paket | Lisans |
| --- | --- |
| phaser | MIT |
| vite, vite-plugin-pwa, vitest | MIT |
| typescript | Apache-2.0 |
| @playwright/test | Apache-2.0 |
