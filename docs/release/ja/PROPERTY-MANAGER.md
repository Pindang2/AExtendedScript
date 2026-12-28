# プロパティマネージャー

[言語](../README.md) · [API](API.md) · [対応表](SUPPORT.md)

`appx.propertyManager` は通常のプロパティとエクスプレッション制御の値、キーフレーム、式を扱います。エフェクトのパラメーター型は AEGP で確認します。検証環境は Windows x64 の After Effects `26.5x89`、英語 UI `en_US`、ExtendScript の `main` です。

| 操作 | 呼び出し |
| --- | --- |
| 型と対応操作 | `describe(propertyOrGroup)` で Match Name、JSX 型、AEGP メタデータ、`capabilities` を取得します。 |
| 値とキー | `getValue` / `setValue`、`getValueAtTime` / `setValueAtTime`、`getValueAtKey` / `setValueAtKey`。既定の読み取りは式の適用前で、キー番号は 1 からです。 |
| 式 | `getExpression`、`setExpression(property, text[, {enabled}])` は `{text, enabled, error}` を返します。 |
| ドロップダウン | 選択番号は 1 からです。`getMenuItems` で項目を読み、`setMenuItems(property, items[, {selection}])` でキーや有効な式のないメニューを置き換えます。返された新しいプロパティを使います。 |
| 型付きレコード | `encode` で現在値、静的値、またはキーを一つ記録し、`decode` で検証します。`apply` は対象の型、codec、単位、必要に応じてメニュー項目を照合して適用します。 |

時間はコンポジション内の秒数です。`setValueAtTime` と時刻を指定する `apply` は `keyMode` に `insert`、`update`、`upsert` を取ります。静的な書き込みにはキーが不要で、値を書き込む前に有効な式を無効にします。カーブのポイントモード、レベル、色相・彩度は AEGP でサンプル全体を適用します。単一のチャンネルや色域には個別のエフェクト API を使えます。

スライダー制御の Slider プロパティを渡すと、保存されたキーの時刻と値を読み返します。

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

## シェイプのグラデーション

`probeGradient(colors[, time])` はシェイプのグラデーション塗りと線、グラデーションオーバーレイ、およびグラデーションモードの光彩（内側・外側）のキー数と時刻を取得します。色と不透明度のストップは、保存済み AEP から読み取れます。展開先で Python 3.10 以上を使用し、`python -B tools/gradient_snapshot.py project.aep` を実行します。 [AEP 読み取りツール](../../../tools/gradient_snapshot.py)

FFX 書き込みはシェイプのグラデーション塗りと線の `ADBE Vector Grad Colors` に対応します。対象のコンポジションビューアーをアクティブにし、スクリプトのファイル書き込みを許可してください。`stops.colorStops` は `{position, midpoint, color: [r, g, b]}`、`stops.alphaStops` は `{position, midpoint, opacity}` の配列です。それぞれ位置順に 2～64 個を渡し、各数値を `[0, 1]` に収めます。

`static` はキーのない値に適用し、時刻を省略します。`insert` はキーのない時刻、`update` は既存キーの時刻をフレーム境界で指定します。選択と CTI は復元されます。`valueVerification: "snapshotRequired"` はストップ値を保存済み AEP で確認する必要があることを示します。

`undoGroup` を省略するか `true` にすると、呼び出しごとに AExtendedScript が取り消しグループを作成します。`false` にすると、呼び出し元が開いたグループを使えます。単独で呼び出した場合、AE の取り消し履歴にプリセット適用が記録されることがあります。例の関数では第 5 引数に真偽値を渡します。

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

`WRITE_NOT_CONFIRMED` の場合は現在の AE の状態を確認し、必要に応じて取り消してください。 [検証結果](VERIFICATION.md)
