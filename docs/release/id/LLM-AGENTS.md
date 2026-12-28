# Panduan agen LLM

[Pilih bahasa](../README.md)

Gunakan panduan ini untuk menulis atau meninjau JSX After Effects dengan AExtendedScript 0.9.1. Skill bahasa Inggris, kamus API, dan berkas JSX per topik tersedia di `skills/aextendedscript/` dalam ZIP.

1. Tentukan komposisi, layer, instans efek, waktu, dan kanal yang dimaksud pengguna. Jika menyimpan berkas, tentukan jalur dan pemakaian ulang nama berkas.
2. Gunakan AE `26.5x89`, `en_US`, Windows x64, dan `main` sebagai acuan. Periksa host sebenarnya dan metode `appx` saat skrip mulai. Gunakan JSX standar untuk properti biasa dan tulis dengan sintaks ES3.
3. Untuk menangkap bingkai tertentu, aktifkan penampil target, atur CTI, lalu kembalikan waktu sebelumnya di `finally`. Periksa `success` setelah menyimpan. Cari perintah berdasarkan nama Inggris dan gunakan alias persis.
4. Berikan `Property` aktif untuk Custom Value. Bedakan pembacaan hasil evaluasi dari keyframe tersimpan. Waktu memakai detik dan indeks keyframe mulai dari 1. Baca keyframe yang sudah ada sebelum mengeditnya. Kirim hanya atribut yang berubah untuk Levels dan Hue/Saturation.
5. Setelah `dispatched`, periksa keadaan AE. Setelah menulis, baca ulang waktu, jumlah, dan nilai keyframe dan bandingkan render jika diperlukan. Baca keadaan saat ini sebelum mencoba kembali setelah `WRITE_NOT_CONFIRMED`. Jelaskan pemeriksaan sintaks, hasil simulasi, atau pengujian di AE yang benar-benar dilakukan.
[Pengelola properti dan gradien Shape](PROPERTY-MANAGER.md)

## Membuat dan membaca kembali keyframe Reds

Berikan properti Channel Range di Hue/Saturation dan waktu komposisi yang belum memiliki keyframe.

```jsx
function addVerifiedRedsKey(property, seconds, saturation) {
    if (typeof appx !== "object" || !appx || !appx.effectManager ||
        !appx.effectManager.hueSaturation ||
        typeof appx.effectManager.hueSaturation.addKey !== "function") {
        throw new Error("Hue/Saturation key editing requires AExtendedScript 0.8.0.");
    }
    var hue = appx.effectManager.hueSaturation;
    var added = hue.addKey(property, seconds, "reds", {saturation: saturation});
    var stored = hue.getKey(property, added.keyIndex);
    if (stored.keyCount !== added.keyCount || stored.time !== added.time ||
        stored.ranges.reds.saturation !== saturation) {
        throw new Error("The stored Reds key differs from the requested key.");
    }
    return stored;
}
```

[API dan skema hasil](API.md) · [Identitas efek](SUPPORT.md) · [Katalog perintah](COMMANDS.md) · [Panduan pengembang](DEVELOPER.md) · [Contoh](EXAMPLES.md)
