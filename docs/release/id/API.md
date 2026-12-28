# API appx 0.9.1

[Pilih bahasa](../README.md)

Panggil metode dari mesin ExtendScript bawaan AE, `main`. `appx.version` berisi string versi. [Instalasi](README.md) · [Dukungan](SUPPORT.md) · [Contoh](EXAMPLES.md)
[Pengelola properti dan gradien Shape](PROPERTY-MANAGER.md)

## Penangkapan bingkai

| Panggilan | Hasil |
| --- | --- |
| `appx.getCurrentCompView([full])` | String Base64 PNG RGBA8 tanpa awalan. Melempar pengecualian jika gagal. |
| `appx.storeCurrentCompView(path[, full])` | `{success, path, err}`. Jika berhasil, `path` absolut. Jika gagal, `path` kosong dan pesan ada di `err`. |

Penangkapan menggunakan penunjuk waktu saat ini (CTI) pada komposisi aktif dan menghasilkan bingkai penuh dengan alfa lurus (straight alpha). Opsi Boolean `full` bernilai `false` secara bawaan untuk mengikuti faktor downsample komposisi. `true` meminta resolusi 1:1. Direktori yang sudah ada atau jalur tanpa ekstensi menghasilkan `{CompName}_{HH-MM-SS-FF}.png`, dengan memperhitungkan waktu awal tampilan. Gunakan `.png` untuk nama berkas eksplisit. Direktori induk harus sudah ada. Penulisan yang berhasil menggantikan berkas di jalur tujuan.

## Perintah dan timeline

- `appx.appCommand.search(query)` mencari nama tampilan berbahasa Inggris dan alias. String kosong mengembalikan seluruh katalog. Semua kata harus cocok pada entri yang sama. Setiap entri memuat `alias, name, id, backend, build, language, platform, prerequisite, evidence, available, blockedBy`.
- `appx.appCommand.run(alias)` memeriksa kembali alias yang tepat, host, penampil, dan syarat seleksi. Hasil `{alias, id, backend, status: "dispatched"}` berarti perintah sudah dikirim ke AE. Baca keadaan layer atau interpolasi untuk memastikan hasilnya. Galat menyertakan `alias` jika tersedia. [Katalog perintah](COMMANDS.md)
- `appx.comp.getMostRecentlyUsed()` menghasilkan `CompItem` yang terakhir digunakan atau `null`.
- `appx.comp.getShowLayerNames(comp)` menghasilkan `true` untuk Layer Name dan `false` untuk Source Name. `getShowBlendModes(comp)` menunjukkan apakah kolom Mode terlihat. `setShowLayerNames(comp, show)` dan `setShowBlendModes(comp, show)` mengembalikan nilai Boolean yang dibaca kembali. Metode tampilan menggunakan `CompItem` dari proyek saat ini dan dapat membuka timeline. Pada lingkungan acuan, perubahan tersebut tidak membuat entri Undo.

## Custom Value

`appx.effectManager.inspect(property[, time])` menghasilkan Match Name, `propertyValueType`, `streamType`, `paramType`, identitas komposisi/layer/efek/parameter, `keyCount`, waktu sampel, `build`, `language`, `representation`, `layout`, `byteLength`, `prefixHex`, dan `base64`. `layout` bernilai `null` jika tidak dikenali. `base64` merupakan salinan byte aktif dari AE. [Match Name](SUPPORT.md)

| Operasi | `effectManager.curves` | `effectManager.levels` / `effectManager.hueSaturation` |
| --- | --- | --- |
| Baca nilai evaluasi atau keyframe tersimpan | `get(property[, time])` / `getKey(property, index)` | Sama |
| Edit nilai statis | `setPoints(property, channel, points)` | `setValues(property, group, values)` |
| Tambah keyframe | `addKey(property, time, channel, points)` | `addKey(property, time, group, values)` |
| Edit keyframe | `setKeyPoints(property, index, channel, points)` | `setKeyValues(property, index, group, values)` |

Gunakan waktu lokal komposisi dalam detik. Pembacaan tanpa waktu memakai CTI. Waktu eksplisit dibulatkan ke 10 µs dan memiliki batas absolut 21474.83647 detik. Keyframe baru harus berada dalam `[0, comp.duration)` dan ditolak jika jaraknya paling banyak 5 µs dari keyframe yang sudah ada. Keyframe baru mengambil nilai keyframe sebelumnya, keyframe pertama jika disisipkan sebelum awal, atau nilai statis jika belum ada keyframe. Indeks mulai dari 1.

Hasil edit dan baca mencakup `layout, time, timeValue, timeScale, keyCount, keyIndex`. Pembacaan evaluasi dan edit statis mengembalikan `null` untuk `keyIndex`. Nilai Curves dan Levels berada di `channels`. Hue/Saturation menggunakan `master` dan `ranges`.

- **Curves** memakai `rgb/red/green/blue/alpha`. Setiap kanal berisi 2–16 titik `[x,y]` bilangan bulat dari 0 hingga 255 dengan X naik ketat. LUT interpolasi tanpa titik menghasilkan `UNSUPPORTED_LAYOUT`.
- **Levels** memakai kanal yang sama. `inputBlack/inputWhite/outputBlack/outputWhite` menerima nilai berhingga dari −10000 hingga 10000, dengan 0 untuk hitam dan 1 untuk putih acuan. `gamma` berkisar 0–5.
- **Hue/Saturation** memakai `master/reds/yellows/greens/cyans/blues/magentas`. `hue` berupa bilangan bulat dari −180° hingga 180°. `saturation/lightness` berupa bilangan bulat dari −100 hingga 100. `window` berisi empat sudut bulat 0°–359° berurutan secara siklis sebagai `[outerStart, innerStart, innerEnd, outerEnd]` dalam kurang dari satu putaran, misalnya `[315,345,15,45]`. Jika Colorize aktif, hasil render menggunakannya.

Edit statis memerlukan properti tanpa keyframe atau ekspresi aktif. Penulisan yang mengubah data membuat satu langkah Undo di AE serta mempertahankan byte pada atribut, kanal, dan keyframe lain.

## Galat

API perintah, komposisi, dan efek melempar `Error` dengan `code` dan `message`. Untuk `PRECONDITION_FAILED`, periksa kunci, render, fokus, seleksi, keyframe, atau ekspresi. Cocokkan galat build, bahasa, atau versi efek dengan tabel dukungan. Setelah `KEY_ALREADY_EXISTS` atau `KEY_NOT_FOUND`, baca ulang keyframe. Setelah `WRITE_NOT_CONFIRMED`, baca keadaan saat ini sebelum mencoba ulang atau melakukan Undo karena penulisan mungkin sudah diterapkan.
