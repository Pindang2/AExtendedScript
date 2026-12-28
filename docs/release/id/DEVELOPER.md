# Panduan pengembang

[Pilih bahasa](../README.md)

Untuk integrasi `.jsx`, panel ScriptUI, dan alat lain yang menjalankan ExtendScript di host AE. Gunakan ES3 dan periksa metode `appx` yang diperlukan dalam mesin `main`. Untuk diagnosis, catat `app.version`, `app.isoLanguage`, `$.engineName`, dan `appx.version`. `appx.init([binaryPath])` dapat menyambungkan kembali jembatan dari namespace yang sudah terdaftar. Simpan fungsi di bawah dalam satu berkas `.jsx`.

```jsx
function requireAex() {
    if (typeof appx !== "object" || !appx) {
        throw new Error("Install AExtendedScript.aex and restart After Effects.");
    }
    return appx;
}
```
[Pengelola properti dan gradien Shape](PROPERTY-MANAGER.md)

## Menyimpan bingkai

Penangkapan memakai CTI komposisi aktif. Fungsi ini mengaktifkan penampil komposisi, menyimpan PNG pada 1:1, dan mengembalikan CTI melalui `finally`. Berikan nama PNG baru dalam folder yang sudah ada. Karena API simpan menggantikan berkas di lokasi tujuan, contoh memeriksa keberadaan berkas terlebih dahulu.

```jsx
function capturePng(comp, seconds, outputPath) {
    var aex = requireAex();
    var project = app.project;
    if (!project || !(comp instanceof CompItem) || !isValid(comp) ||
        project.itemByID(comp.id) !== comp) {
        throw new Error("Choose a composition in the current project.");
    }
    if (typeof seconds !== "number" || !isFinite(seconds) || seconds < 0 || seconds >= comp.duration) {
        throw new Error("Choose a time inside the composition.");
    }
    if (typeof aex.storeCurrentCompView !== "function" || typeof outputPath !== "string" ||
        !/\.png$/i.test(outputPath)) {
        throw new Error("This operation requires the capture API and a PNG file path.");
    }
    var file = new File(outputPath);
    if (!file.parent.exists || file.exists) {
        throw new Error("Choose a new PNG path in an existing folder.");
    }
    var oldTime = comp.time;
    var viewer = comp.openInViewer();
    if (!viewer) { throw new Error("Cannot open the composition viewer."); }
    viewer.setActive();
    try {
        comp.time = seconds;
        var saved = aex.storeCurrentCompView(file.fsName, true);
        if (!saved.success) { throw new Error(saved.err); }
        return saved.path;
    } finally {
        comp.time = oldTime;
    }
}
```

## Mengedit instans efek

Gunakan indeks mulai dari 1 dalam `ADBE Effect Parade` dan Match Name untuk menemukan instans yang tepat. `effectIndex` pada Inspector adalah angka diagnostik mulai dari 0. Ambil kembali `Property` setelah menambah, menghapus, atau mengurutkan ulang efek atau mengganti proyek. Contoh ini mengubah RGB Gamma pada keyframe Levels lalu memeriksa waktu, jumlah keyframe, dan nilai yang dibaca kembali.

```jsx
function editLevelsGammaAtKey(layer, effectIndex, keyIndex, gamma) {
    var aex = requireAex();
    if (!aex.effectManager || !aex.effectManager.levels ||
        typeof aex.effectManager.levels.setKeyValues !== "function") {
        throw new Error("Levels key editing requires AExtendedScript 0.7.0 or later.");
    }
    var effects = layer.property("ADBE Effect Parade");
    var effect = effects && effects.property(effectIndex);
    if (!effect || effect.matchName !== "ADBE Easy Levels2") {
        throw new Error("Choose the intended Levels effect instance.");
    }
    var property = effect.property("ADBE Easy Levels2-0002");
    var levels = aex.effectManager.levels;
    var original = levels.getKey(property, keyIndex);
    var edited = levels.setKeyValues(property, keyIndex, "rgb", {gamma: gamma});
    if (edited.keyIndex !== keyIndex || edited.keyCount !== original.keyCount ||
        edited.time !== original.time || Math.abs(edited.channels.rgb.gamma - gamma) > 0.000001) {
        throw new Error("The keyframe readback differs from the requested edit.");
    }
    return edited;
}
```

Baca nilai evaluasi dengan `get` dan keyframe tersimpan dengan `getKey`. Buat keyframe pada waktu lokal komposisi dalam detik dan gunakan hasil `keyIndex` untuk panggilan berikutnya. Edit keyframe melalui `setKeyPoints` atau `setKeyValues`. Curves mengganti semua titik pada satu kanal. Untuk Levels dan Hue/Saturation, kirim hanya atribut yang ingin diubah.

`available` adalah hasil pemeriksaan awal dan `dispatched` berarti perintah telah dikirim. Baca jumlah layer atau keadaan keyframe untuk memastikan hasil. Simpan nilai Boolean awal jika mengubah tampilan timeline untuk sementara. Setelah `WRITE_NOT_CONFIRMED` atau kegagalan di tengah perubahan, baca nilai dan jumlah keyframe sebelum mengulang atau melakukan Undo. Jika tampilan atau persistensi penting, periksa render di AE, Undo/Redo, serta hasil setelah menyimpan dan membuka ulang proyek. [API](API.md) · [Dukungan](SUPPORT.md) · [Menjalankan verifikasi](README.md)
