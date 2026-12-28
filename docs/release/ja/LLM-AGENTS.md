# LLM エージェントガイド

[言語を選択](../README.md)

AExtendedScript 0.9.1 を使う AE ホスト用 JSX の作成・レビュー向けです。英語のスキルは ZIP の `skills/aextendedscript/` にあり、API ごとの辞書と JSX を含みます。

1. ユーザーが指定したコンポジション、レイヤー、エフェクトのインスタンス、時刻、対象範囲を特定します。ファイル出力では上書きの意図を確認します。
2. AE `26.5x89`、`en_US`、Windows x64、`main` を基準にし、実際の環境と必要な `appx` メソッドを確認します。通常のレイヤープロパティには標準 JSX を使い、コードは ES3 で記述します。
3. キャプチャなら対象ビューアーを開いて CTI を設定し、`finally` で元に戻します。保存では `success` を確認します。コマンドは英語名で検索し、正確な別名を使用します。
4. Custom Value は実際の `Property` を渡します。評価値と保存キーを区別し、キー時刻は秒、キーインデックスは 1 始まりです。指定時刻にキーがあれば値を読んで編集対象を確認します。他のフィールドを残すには Levels と Hue/Saturation にパッチを渡します。
5. `dispatched` の後は AE の状態を確認します。書き込み後はキーの時刻・数・値を読み直し、必要ならレンダーも比較します。`WRITE_NOT_CONFIRMED` の後は現在値を読むまで再試行しません。構文検査、モック、実際の AE のどれで検証したかを明示します。
[プロパティマネージャーとシェイプのグラデーション](PROPERTY-MANAGER.md)

## Reds キーの作成と読み返し

Hue/Saturation の Channel Range プロパティと、既存キーがない時刻を渡します。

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

[API と結果スキーマ](API.md) · [エフェクト識別子](SUPPORT.md) · [コマンド](COMMANDS.md) · [開発者ガイド](DEVELOPER.md) · [実行例](EXAMPLES.md)
