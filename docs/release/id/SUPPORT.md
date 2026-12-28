# Matriks dukungan

[Pilih bahasa](../README.md)

Lingkungan yang diverifikasi adalah Windows 11 26H2 x64, After Effects 2026 `26.5x89`, UI bahasa Inggris `en_US`, dan mesin ExtendScript bawaan `main`. Build AE lain, bahasa UI lain, macOS, ARM64, mesin render, dan `#targetengine` terpisah berada di luar cakupan rilis ini. API penangkapan sendiri tidak membatasi build atau bahasa UI saat dijalankan.

| Fitur | Cakupan |
| --- | --- |
| Pendaftaran otomatis | Satu `.aex` mendaftarkan `appx` dari Idle Hook |
| Penangkapan | Masukan 8/16/32bpc, PNG RGBA8 dengan straight alpha, downsample komposisi atau 1:1 |
| Perintah | 22 alias teruji, penampil Composition aktif dan syarat seleksi masing-masing perintah |
| Komposisi | Komposisi terakhir serta pembacaan dan pengaturan tampilan timeline |
| Inspector | Membaca data langsung dari tiga efek dan mengenali tata letak yang didukung |
| Curves | Mode titik, lima kanal, nilai statis dan keyframe, 2–16 titik dan LUT 256 entri |
| Levels | Input/Output Black/White dan Gamma untuk lima kanal, nilai statis dan keyframe |
| Hue/Saturation | Master dan enam rentang H/S/L, batas siklis, nilai statis dan keyframe. Gunakan properti JSX standar untuk Colorize |
| Pengelola properti | Nilai, keyframe, dan ekspresi pada properti biasa dan Expression Controls. Pilihan dan label Dropdown. Layer Control mendukung referensi statis. |
| Rekaman bertipe | Tipe PF diverifikasi melalui AEGP. Dukungan untuk menerapkan sampel lengkap Curves mode titik, Levels, dan Hue/Saturation. |
| Gradien | Metadata keyframe langsung dan pembacaan titik di AEP tersimpan untuk lima sasaran. Penulisan statis dan keyframe lewat FFX mendukung Shape Gradient Fill dan Stroke. |

| Berkas efek | Versi | Match Name efek | Match Name properti | Ukuran aktif |
| --- | --- | --- | --- | ---: |
| `Curves.aex` | `26.5.0.89` | `ADBE CurvesCustom` | `ADBE CurvesCustom-0001` | 1644 B |
| `Levels2.aex` | `26.5.0.89` | `ADBE Easy Levels2` | `ADBE Easy Levels2-0002` | 108 B |
| `Hue_Sat.aex` | `26.5.0.89` | `ADBE HUE SATURATION` | `ADBE HUE SATURATION-0003` | 180 B |

Sebelum menulis, API memeriksa versi berkas efek dan aliran properti. Perbandingan piksel ketiga efek memakai 8bpc. Penangkapan juga diuji pada 16/32bpc. PNG mengubah nilai menjadi 8 bit dan membatasi float ke 0–1. Pemetaan nada HDR, ICC, transformasi tampilan atau OCIO, zoom, dan overlay berada di luar cakupan. Penangkapan sinkron dan AE menentukan apakah cache yang kompatibel dapat digunakan kembali. [API](API.md) · [Verifikasi](VERIFICATION.md)

[Pengelola properti dan gradien Shape](PROPERTY-MANAGER.md)
