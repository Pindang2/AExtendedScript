# Membuat build dari sumber

[Pilih bahasa](../README.md)

Rilis dibangun memakai Visual Studio 2026 MSVC v145, Windows SDK, dan After Effects CC 2022 C++ SDK. Pasang **Desktop development with C++** dan arahkan ke direktori `Examples` yang berisi `Headers`. Pengujian otomatis menggunakan Node.js dan Python 3. Sebagian uji gambar memakai Pillow. [Adobe SDK](https://developer.adobe.com/after-effects/)

```powershell
.\tools\build.ps1 -AfterEffectsSDK 'C:\SDK\AfterEffectsSDK_CC2022\Examples'
```

Hasil build ada di `dist/Release/AExtendedScript.aex`. Jalankan `tests/phase_f_release.jsx` pada proyek AE kosong untuk menguji penangkapan, perintah, dan komposisi. Gunakan `tests/phase_e_*.jsx` untuk uji penulisan Curves, Levels, dan Hue/Saturation. Setelah menghasilkan biner terverifikasi, jalankan `python -B .\tools\package_release.py` untuk membuat kedua ZIP. [Instalasi](README.md) · [Verifikasi](VERIFICATION.md) · [Lisensi](../../../LICENSE)
