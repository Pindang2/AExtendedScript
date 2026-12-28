# Pengelola properti

[Bahasa](../README.md) · [API](API.md) · [Matriks dukungan](SUPPORT.md)

`appx.propertyManager` membaca dan menulis nilai, keyframe, dan ekspresi pada properti biasa serta Expression Controls. AEGP mengonfirmasi tipe asli parameter efek. Lingkungan uji mencakup After Effects `26.5x89` di Windows x64, antarmuka Inggris `en_US`, dan mesin ExtendScript `main`.

| Operasi | Panggilan |
| --- | --- |
| Periksa tipe | `describe(propertyOrGroup)` mengembalikan Match Name, tipe JSX, metadata AEGP, dan `capabilities`. |
| Nilai dan keyframe | Gunakan `getValue` / `setValue`, `getValueAtTime` / `setValueAtTime`, dan `getValueAtKey` / `setValueAtKey`. Secara default nilai dibaca sebelum ekspresi, dan indeks keyframe dimulai dari 1. |
| Ekspresi | `getExpression` dan `setExpression(property, text[, {enabled}])` mengembalikan `{text, enabled, error}`. |
| Dropdown | Indeks pilihan dimulai dari 1. `getMenuItems` membaca label, sedangkan `setMenuItems(property, items[, {selection}])` mengganti menu statis. Gunakan properti baru yang dikembalikan oleh AE. |
| Rekaman bertipe | `encode` merekam satu sampel saat ini, nilai statis, atau keyframe. `decode` memvalidasinya. `apply` mencocokkan tipe, codec, satuan, dan bila perlu daftar menu sebelum menulis. |

Waktu menggunakan detik dalam komposisi. `setValueAtTime` dan `apply` dengan waktu menerima `keyMode` berupa `insert`, `update`, atau `upsert`. Penulisan statis memerlukan properti tanpa keyframe. Nonaktifkan ekspresi yang aktif sebelum menulis nilai. Mode titik Curves, Levels, dan Hue/Saturation memakai AEGP untuk menerapkan seluruh sampel. Gunakan API per efek untuk satu kanal atau rentang warna.

Berikan properti Slider dari Slider Control untuk membaca kembali waktu dan nilai keyframe yang tersimpan.

```jsx
function insertSliderKey(slider, seconds, value) {
    var pm = typeof appx === "object" && appx && appx.propertyManager;
    if (!pm || typeof pm.apply !== "function") {
        throw new Error("This operation requires AExtendedScript 0.9.0 or later.");
    }
    var info = pm.describe(slider);
    if (info.paramTypeName !== "PF_Param_FLOAT_SLIDER" ||
        slider.matchName !== "ADBE Slider Control-0001") {
        throw new Error("Choose the Slider property of a Slider Control.");
    }
    var record = pm.encode(slider, {sample: "current"});
    record.value = value;
    pm.apply(slider, record, {time: seconds, keyMode: "insert"});
    var key = slider.nearestKeyIndex(seconds);
    return {time: slider.keyTime(key), value: pm.getValueAtKey(slider, key)};
}
```

## Warna gradien Shape

`probeGradient(colors[, time])` membaca jumlah dan waktu keyframe dari Shape Gradient Fill, Stroke, Gradient Overlay, serta Inner dan Outer Glow dalam mode gradien. Titik warna dan opasitas tersedia di AEP tersimpan. Dari folder hasil ekstraksi, jalankan `python -B tools/gradient_snapshot.py project.aep` dengan Python 3.10 atau yang lebih baru. [Pembaca AEP](../../../tools/gradient_snapshot.py)

Penulisan FFX mendukung `ADBE Vector Grad Colors` milik Shape Gradient Fill dan Stroke. Aktifkan penampil komposisi sasaran dan izinkan skrip menulis file. `stops.colorStops` berisi `{position, midpoint, color: [r, g, b]}` dan `stops.alphaStops` berisi `{position, midpoint, opacity}`. Tiap larik berisi 2–64 titik menurut posisi, dengan nilai dalam `[0, 1]`.

Gunakan `static` pada properti tanpa keyframe dan kosongkan opsi waktu. `insert` memerlukan waktu yang belum memiliki keyframe, sedangkan `update` memerlukan keyframe yang sudah ada. Waktu harus tepat di batas bingkai. Tiap penulisan memulihkan pilihan serta CTI. `valueVerification: "snapshotRequired"` berarti titik gradien perlu diperiksa lewat AEP yang disimpan.

Abaikan `undoGroup` atau gunakan `true` agar AExtendedScript membuka satu grup Undo per panggilan. Gunakan `false` untuk memakai grup yang dibuka pemanggil. AE masih dapat mencatat penerapan preset tersendiri dalam riwayat Undo. Fungsi contoh menerima Boolean ini sebagai argumen kelima.

```jsx
function writeShapeGradient(colors, stops, mode, seconds, undoGroup) {
    var pm = typeof appx === "object" && appx && appx.propertyManager;
    if (!pm || typeof pm.applyGradientPreset !== "function") {
        throw new Error("Shape gradient writing requires AExtendedScript 0.9.0 or later.");
    }
    if (undoGroup === false && appx.version === "0.9.0") {
        throw new Error("Skipping the library Undo group requires AExtendedScript 0.9.1 or later.");
    }
    var options = {allowPreset: true, mode: mode};
    if (typeof seconds !== "undefined") { options.time = seconds; }
    if (typeof undoGroup !== "undefined") { options.undoGroup = undoGroup; }
    return pm.applyGradientPreset(colors, stops, options);
}
```

Jika menerima `WRITE_NOT_CONFIRMED`, baca ulang keadaan AE dan gunakan Undo bila perlu. [Hasil verifikasi](VERIFICATION.md)
