# 開発者ガイド

[言語を選択](../README.md)

AE ホストで動く `.jsx`、ScriptUI パネル、その他の統合向けガイドです。ES3 を使い、`main` で必要な `appx` メソッドを確認します。診断には `app.version`、`app.isoLanguage`、`$.engineName`、`appx.version` を記録します。`appx.init([binaryPath])` は登録済みの名前空間からブリッジを張り直すときに使います。各例の関数は同じ `.jsx` に配置できます。

```jsx
function requireAex() {
    if (typeof appx !== "object" || !appx) {
        throw new Error("Install AExtendedScript.aex and restart After Effects.");
    }
    return appx;
}
```
[プロパティマネージャーとシェイプのグラデーション](PROPERTY-MANAGER.md)

## フレームを保存する

アクティブなコンポジションの CTI がキャプチャ対象です。以下の関数は対象ビューアーをアクティブにして 1:1 の PNG を書き出し、`finally` で CTI を元に戻します。新しいファイル名と既存フォルダーを渡します。ライブラリの保存 API は同名ファイルを置換するため、例では事前に存在を確認します。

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

## 対象のエフェクトを編集する

`ADBE Effect Parade` の 1 始まりのインデックスと Match Name で正しいインスタンスを特定します。Inspector の `effectIndex` は 0 始まりの診断値です。エフェクトの追加・削除・順序変更やプロジェクトの切り替え後は、実際の `Property` を取り直します。以下は既存 Levels キーの RGB Gamma を編集し、時刻、キー数、値を読み返します。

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

評価値は `get`、保存キーは `getKey` で読みます。新規キー時刻にはコンポジション内の秒を渡し、作成後は戻り値の `keyIndex` を使います。既存キーは `setKeyPoints` または `setKeyValues` で編集します。Curves は 1 チャンネル分の点を全部渡し、Levels と Hue/Saturation は変更フィールドだけを渡します。

コマンドの `available` は事前チェックで、`dispatched` は送信の結果です。実際のレイヤー数やキーの状態を別途確認します。タイムラインの表示設定を一時変更する場合は元の真偽値を保存します。`WRITE_NOT_CONFIRMED` や途中で失敗した呼び出しの後は、Undo や再試行の前に現在の値とキー数を読み直します。見た目や永続性が要件なら、実際のレンダー、Undo/Redo、保存して再度開いた結果も確認します。 [API](API.md) · [対応表](SUPPORT.md) · [例の検証](README.md)
