# Katalog perintah 0.9.1

[Pilih bahasa](../README.md)

Hasil 22 perintah ini diverifikasi pada AE `26.5x89` dengan UI bahasa Inggris. Semua perintah memerlukan penampil Composition aktif dan Render Queue yang sedang tidak merender. Untuk perintah yang memerlukan seleksi layer, pilih satu layer yang tidak dikunci. [Kontrak pencarian dan pengiriman](API.md)

| Alias | Nama tampilan AE | ID | Syarat tambahan | Hasil yang diamati |
| --- | --- | ---: | --- | --- |
| `comp.addToRenderQueue` | Add to Render Queue | 2161 | — | Menambahkan komposisi aktif ke antrean |
| `comp.trimToWorkArea` | Trim Comp to Work Area | 2360 | Area kerja lebih pendek dari komposisi | Area 1–3 detik memendekkan komposisi 4 detik menjadi 2 detik |
| `layer.newNull` | Null Object | 2767 | — | Menambahkan Null layer |
| `layer.newShape` | Shape Layer | 3736 | — | Menambahkan Shape layer |
| `layer.newAdjustment` | Adjustment Layer | 2279 | — | Menambahkan Adjustment layer |
| `layer.split` | Split Layer | 2158 | CTI di dalam rentang layer | Membelah layer pada detik 1,5 |
| `layer.fitToComp` | Fit to Comp | 2156 | Layer footage 2D atau prekomposisi dengan video | Solid 80×60 menjadi X 400% dan Y 300% di komposisi 320×180 |
| `layer.fitToCompWidth` | Fit to Comp Width | 2732 | Layer footage 2D atau prekomposisi dengan video | Mengatur Scale X dan Y ke 400% |
| `layer.fitToCompHeight` | Fit to Comp Height | 2733 | Layer footage 2D atau prekomposisi dengan video | Mengatur Scale X dan Y ke 300% |
| `layer.centerAnchor` | Center Anchor Point in Layer Content | 10312 | Layer footage 2D atau prekomposisi dengan video | Memindahkan anchor solid 80×60 dari (0, 0) ke (40, 30) |
| `layer.toggleGuide` | Guide Layer | 3081 | Layer AV dengan video | Mengaktifkan sakelar Guide |
| `layer.toggleShy` | Shy | 2113 | Layer terpilih | Mengaktifkan sakelar Shy |
| `layer.enableTimeRemap` | Enable Time Remapping | 2153 | Layer mendukung time remapping dan fitur masih nonaktif | Mengaktifkan time remapping dan membuat dua keyframe batas pada prekomposisi |
| `layer.reverseTime` | Time-Reverse Layer | 2135 | Layer mendukung time remapping dan fitur masih nonaktif | Mengubah Stretch prekomposisi dari 100% menjadi −100% |
| `layer.freezeFrame` | Freeze Frame | 3695 | Syarat di atas dan CTI di dalam rentang layer | Mempertahankan bingkai sumber detik 1,5 pada dua waktu komposisi |
| `mask.new` | New Mask | 2367 | Layer AV yang mendukung mask | Membuat satu mask |
| `mask.removeAll` | Remove All Masks | 2369 | Layer AV dengan mask yang sudah ada | Mengurangi jumlah mask dari satu menjadi nol |
| `text.createShapes` | Create Shapes from Text | 3781 | Layer teks berisi karakter | Membuat Shape layer dengan garis luar glif dan menyembunyikan sumber |
| `keyframe.easyEase` | Easy Ease | 2509 | Keyframe terpilih mendukung interpolasi Bezier | Mengatur pengaruh temporal masuk dan keluar pada keyframe Opacity ke 33,33% |
| `keyframe.easyEaseIn` | Easy Ease In | 2510 | Keyframe terpilih mendukung interpolasi Bezier | Mengatur pengaruh masuk ke 33,33% |
| `keyframe.easyEaseOut` | Easy Ease Out | 2511 | Keyframe terpilih mendukung interpolasi Bezier | Mengatur pengaruh keluar ke 33,33% |
| `keyframe.toggleHold` | Toggle Hold Keyframe | 2226 | Keyframe terpilih mendukung interpolasi Hold | Mengubah keyframe pertama menjadi Hold dan mempertahankan Opacity 25 di antara keyframe |
