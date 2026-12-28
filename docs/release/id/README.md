# AExtendedScript 0.9.1

[Pilih bahasa](../README.md)

Plug-in untuk After Effects di Windows x64. Gunakan `appx` dari ExtendScript untuk menangkap bingkai, menjalankan perintah menu yang telah diverifikasi, mengatur tampilan timeline, serta mengedit nilai dan keyframe Curves, Levels, dan Hue/Saturation.
Gunakan Property Manager untuk nilai bertipe, keyframe, ekspresi, dan menu Dropdown. Panggilan FFX eksplisit dapat mengedit Shape Gradient Fill dan Stroke. [Pengelola properti dan gradien Shape](PROPERTY-MANAGER.md)
Mulai 0.9.1, penulisan preset gradien Shape dapat menggunakan grup Undo milik pemanggil. Gunakan `undoGroup: false` jika agen atau skrip mengelola Undo.

## Instalasi

1. Tutup After Effects.
2. Ekstrak ZIP lalu salin `AExtendedScript.aex` ke `Plug-ins/AExtendedScript/` di dalam folder `Support Files` yang berisi AfterFX.exe. Jika sudah terpasang, ganti berkas di lokasi yang sama dan simpan satu salinan saja.
3. Jalankan kembali After Effects. Setelah lingkungan skrip siap, plug-in mendaftarkan `appx` pada mesin ExtendScript bawaan, `main`.

Jika memasang `Scripts/Startup/AExtendedScript.jsx` untuk 0.1.x, pindahkan berkas itu dari folder Startup sebelum memperbarui. Lingkungan acuan adalah AE 2026 `26.5x89` di Windows x64 dengan antarmuka bahasa Inggris `en_US`. Plug-in menggunakan Microsoft Visual C++ v14 x64 Redistributable. [Dukungan](SUPPORT.md) · [Unduhan Microsoft](https://learn.microsoft.com/en-us/cpp/windows/latest-supported-vc-redist/)

## Verifikasi instalasi

Simpan kode berikut sebagai `.jsx` UTF-8 dan jalankan melalui **File → Scripts → Run Script File**. Instalasi yang berfungsi akan menampilkan `0.9.1`.

```jsx
alert(typeof appx === "object" ? appx.version : "appx unavailable");
```

Jika muncul `appx unavailable`, periksa lokasi plug-in, salinan ganda, apakah AE sudah dijalankan ulang, runtime C++ x64, dan mesin `main`. Jika penangkapan bingkai menghasilkan `No active composition`, buka dan aktifkan penampil Composition. Untuk diagnosis startup, buka berkas yang benar-benar terpasang melalui `ExternalObject`, baca `getStartupStatus()`, lalu panggil `unload()`. Status normal adalah `ready`.

## Menjalankan contoh

Dari menu yang sama, pilih `AExtendedScript-VerifyExamples.jsx` dari ZIP yang sudah diekstrak. Skrip membuat komposisi uji beserta efeknya, lalu menampilkan PASS/FAIL untuk enam contoh dan lokasi PNG. Komposisi uji tetap berada di proyek. Tiap eksekusi menyimpan PNG baru di direktori sementara Windows. Skill berbahasa Inggris, kamus API, dan berkas JSX terpisah ada di `skills/aextendedscript/` dalam ZIP.

Cocokkan SHA-256 biner dengan `SHA256SUMS.txt`. Build ini tidak memakai tanda tangan Authenticode. Untuk mencopot plug-in, tutup AE dan pindahkan `.aex` dari Plug-ins. [API](API.md) · [Panduan pengembang](DEVELOPER.md) · [Panduan agen](LLM-AGENTS.md) · [Contoh](EXAMPLES.md) · [Perintah](COMMANDS.md) · [Verifikasi](VERIFICATION.md) · [Lisensi](THIRD-PARTY.md)
