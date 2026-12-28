# appx 0.9.1 API

[言語を選択](../README.md)

`appx.version` はバージョン文字列です。メソッドは AE の既定の ExtendScript エンジン `main` から呼び出します。 [インストール](README.md) · [対応表](SUPPORT.md) · [実行例](EXAMPLES.md)
[プロパティマネージャーとシェイプのグラデーション](PROPERTY-MANAGER.md)

## キャプチャ

| 呼び出し | 戻り値 |
| --- | --- |
| `appx.getCurrentCompView([full])` | RGBA8 PNG の Base64 文字列。接頭辞はなく、失敗時は例外。 |
| `appx.storeCurrentCompView(path[, full])` | `{success, path, err}`。成功時は絶対パス、失敗時は空の `path` とエラーメッセージ。 |

アクティブなコンポジションの CTI で全フレームをストレートアルファ付きで取得します。真偽値 `full` の省略または `false` はコンポジションのダウンサンプル、`true` は 1:1 です。既存のディレクトリ、または拡張子なしのパスでは表示開始時刻を反映した `{CompName}_{HH-MM-SS-FF}.png` を作ります。明示的なファイル名には `.png` を使います。親フォルダーは事前に必要で、書き込みに成功すると同じパスのファイルが置き換わります。

## コマンドとタイムライン

- `appx.appCommand.search(query)` は英語表示名と別名を検索します。空文字列で全件を取得できます。すべての検索語が同一項目に必要です。項目には `alias, name, id, backend, build, language, platform, prerequisite, evidence, available, blockedBy` が含まれます。
- `appx.appCommand.run(alias)` はホスト、正確な別名、ビューアーと選択条件を再確認します。`{alias, id, backend, status: "dispatched"}` は AE への送信を示します。レイヤー数や補間などを読み、結果を確認します。利用可能なときはエラーに `alias` が入ります。 [コマンド一覧](COMMANDS.md)
- `appx.comp.getMostRecentlyUsed()` は最近使用した `CompItem` または `null` を返します。
- `appx.comp.getShowLayerNames(comp)` は Layer Name なら `true`、Source Name なら `false`。`getShowBlendModes(comp)` は Mode 列の表示を示します。`setShowLayerNames(comp, show)` と `setShowBlendModes(comp, show)` は設定後の真偽値を返します。表示系は現在のプロジェクトの `CompItem` を取り、タイムラインを開く場合があります。基準環境では表示変更の Undo は作られません。

## Custom Value

`appx.effectManager.inspect(property[, time])` は Match Name、`propertyValueType`、`streamType`、`paramType`、コンポジション／レイヤー／エフェクト／パラメーターの識別子、`keyCount`、時刻、`build`、`language`、`representation`、`layout`、`byteLength`、`prefixHex`、`base64` を返します。`layout` は認識できないと `null`、`base64` は AE のライブデータのコピーです。 [Match Name](SUPPORT.md)

| 操作 | `effectManager.curves` | `effectManager.levels` / `effectManager.hueSaturation` |
| --- | --- | --- |
| 評価値／保存キー | `get(property[, time])` / `getKey(property, index)` | 同左 |
| 静的値の編集 | `setPoints(property, channel, points)` | `setValues(property, group, values)` |
| キー作成 | `addKey(property, time, channel, points)` | `addKey(property, time, group, values)` |
| キー編集 | `setKeyPoints(property, index, channel, points)` | `setKeyValues(property, index, group, values)` |

時刻はコンポジション内の秒です。読み取りで省略すると CTI を使用し、明示した値は 10 µs 単位に丸めます。絶対値の上限は 21474.83647 秒です。キーの時刻は `[0, comp.duration)` とし、既存キーの 5 µs 以内は拒否されます。新規キーは直前の保存キーを基にします。最初のキーより前なら最初のキー、キーがなければ静的値を使います。インデックスは 1 始まりです。

結果には `layout, time, timeValue, timeScale, keyCount, keyIndex` が入ります。静的編集と評価値では `keyIndex` は `null` です。Curves と Levels は `channels`、Hue/Saturation は `master` と `ranges` から読みます。

- **Curves** は `rgb/red/green/blue/alpha`。0〜255 の整数座標 `[x,y]` を 2〜16 点指定し、X を厳密な昇順にします。補間 LUT に点構造がない場合は `UNSUPPORTED_LAYOUT` です。
- **Levels** は同じチャンネルを使います。`inputBlack/inputWhite/outputBlack/outputWhite` は黒が 0、基準白が 1 で、範囲は −10000〜10000。`gamma` は 0〜5。
- **Hue/Saturation** は `master/reds/yellows/greens/cyans/blues/magentas`。`hue` は −180°〜180°、`saturation/lightness` は −100〜100 の整数です。色範囲の `window` は 0°〜359° の整数を `[outerStart, innerStart, innerEnd, outerEnd]` の循環順で指定します。幅は一周未満です。例は `[315,345,15,45]`。Colorize が有効な場合はその描画が優先されます。

静的編集の対象にはキーや有効な式があってはいけません。実際に値が変わった書き込みは 1 回の Undo になります。他のフィールド・チャンネル・キーのバイトは保持します。

## エラー

コマンド、コンポジション、エフェクトの API は `code` と `message` を持つ `Error` をスローします。`PRECONDITION_FAILED` はロック、レンダー、フォーカス、選択、キーや式の状態を確認します。`UNSUPPORTED_BUILD`、`UNSUPPORTED_LANGUAGE`、`UNSUPPORTED_EFFECT_BUILD` は対応表と比較します。`KEY_ALREADY_EXISTS` や `KEY_NOT_FOUND` は実際のキーを再取得します。`WRITE_NOT_CONFIRMED` の後は既に変更が適用された可能性があるので、再試行の前に状態を読み直します。
