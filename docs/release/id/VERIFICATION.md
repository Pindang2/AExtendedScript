# Hasil verifikasi 0.9.1

[Languages](../README.md)

Sebelum pengemasan, F0–F5 diuji pada Windows 11 26H2 x64 build 26300.9974, After Effects 26.5x89, UI Inggris en_US, dan ExtendScript main. Build Release x64 menggunakan CC 2022 SDK dan Visual Studio 2026 MSVC v145.

| File | SHA-256 |
| --- | --- |
| `AExtendedScript.aex` | `9A22C380B2A38BE63B023CF7090DD6383299940DF66995397D754B30E041D615` |

## Verifikasi paket 0.9.1

Satu `AExtendedScript.aex` dari ZIP Windows mendaftarkan `appx 0.9.1` pada percobaan pertama Idle Hook tanpa Startup JSX. Lulus 14 pemeriksaan penangkapan, 27 perintah, 6 pemeriksaan timeline, dan 16 perbandingan PNG. Keenam contoh dalam paket lulus dua kali.

Uji Undo/Redo gradien di AE lulus 10 langkah dan 10 perbandingan RGBA. Pengujian mencakup grup bawaan, grup pemanggil untuk perubahan Fill, Stroke dan opasitas, serta entri `Apply Animation Preset` untuk pemanggilan tersendiri. Lulus pula 161 pemeriksaan inti, 968 pemeriksaan mock AEGP, serta pemeriksaan JSX tertanam, ABI, startup dan PNG.

## Acuan 0.9.0 dari ZIP Windows hasil ekstraksi

F2 lulus 15 pemeriksaan properti biasa, delapan Expression Controls, item Dropdown, dan referensi mask. F3 lulus 37 langkah di AE dan 42 perbandingan render untuk rekaman Curves, Levels, dan Hue/Saturation.

F4 membaca metadata keyframe dan titik gradien tersimpan pada lima sasaran. F5 lulus 31 langkah dan 34 perbandingan RGBA untuk Shape Fill dan Stroke. Cakupannya meliputi isolasi sasaran, penulisan statis, penambahan dan perubahan keyframe, Undo/Redo, serta XML titik yang sama setelah proyek dibuka kembali.

Pada 2026-11-30, satu `AExtendedScript.aex` mendaftarkan `appx 0.9.0` ke `main` tanpa Startup JSX AExtendedScript. Idle Hook melaporkan `ready` pada percobaan kedua.

Lulus 14 pemeriksaan penangkapan dan 16 perbandingan PNG, 27 pemeriksaan perintah menu, 6 pemeriksaan komposisi, dan 15 pemeriksaan Property Manager. Pengujian ulang mencakup 37 langkah dan 42 render untuk tiga Custom Value, serta 31 langkah dan 34 render untuk gradien Shape. Penulisan, Undo/Redo, penyimpanan, dan pembukaan ulang lulus.

Verifikator lulus 6/6 dalam dua eksekusi. Masing-masing membuat komposisi dan PNG RGBA 96×48 baru. Piksel latar biru dan sampel merah diperiksa. Lulus pula 161 pemeriksaan inti, 968 pemeriksaan mock AEGP, serta pemeriksaan startup, ABI, katalog perintah, dan PNG.

[Matriks dukungan](SUPPORT.md) · [Pengelola properti](PROPERTY-MANAGER.md) · [Instalasi dan verifikasi](README.md)
