# 0.9.1 コマンドカタログ

[言語を選択](../README.md)

AE `26.5x89` の英語 UI で結果を確認した 22 件です。すべてのコマンドにアクティブな Composition ビューアーと、レンダー中でない Render Queue が必要です。レイヤー選択が必要な行では、ロックされていないレイヤーを 1 つ選択します。 [検索と実行の契約](API.md)

| 別名 | AE 表示名 | ID | 追加条件 | 確認結果 |
| --- | --- | ---: | --- | --- |
| `comp.addToRenderQueue` | Add to Render Queue | 2161 | — | アクティブなコンポジションをキューに追加 |
| `comp.trimToWorkArea` | Trim Comp to Work Area | 2360 | コンポジションより短い作業領域 | 1〜3 秒の作業領域で 4 秒から 2 秒に短縮 |
| `layer.newNull` | Null Object | 2767 | — | Null レイヤーを追加 |
| `layer.newShape` | Shape Layer | 3736 | — | Shape レイヤーを追加 |
| `layer.newAdjustment` | Adjustment Layer | 2279 | — | Adjustment レイヤーを追加 |
| `layer.split` | Split Layer | 2158 | CTI がレイヤー区間内 | 1.5 秒でレイヤーを分割 |
| `layer.fitToComp` | Fit to Comp | 2156 | ビデオ付きの 2D フッテージまたはプリコンポーズ | 80×60 の平面を 320×180 で X 400%、Y 300% に設定 |
| `layer.fitToCompWidth` | Fit to Comp Width | 2732 | ビデオ付きの 2D フッテージまたはプリコンポーズ | X と Y を 400% に設定 |
| `layer.fitToCompHeight` | Fit to Comp Height | 2733 | ビデオ付きの 2D フッテージまたはプリコンポーズ | X と Y を 300% に設定 |
| `layer.centerAnchor` | Center Anchor Point in Layer Content | 10312 | ビデオ付きの 2D フッテージまたはプリコンポーズ | 80×60 の平面のアンカーを (0, 0) から (40, 30) へ移動 |
| `layer.toggleGuide` | Guide Layer | 3081 | ビデオ付き AV レイヤー | Guide スイッチを有効化 |
| `layer.toggleShy` | Shy | 2113 | 選択中のレイヤー | Shy スイッチを有効化 |
| `layer.enableTimeRemap` | Enable Time Remapping | 2153 | タイムリマップに対応し、現在は無効なレイヤー | プリコンポーズのタイムリマップを有効化し、境界キー 2 つを作成 |
| `layer.reverseTime` | Time-Reverse Layer | 2135 | タイムリマップに対応し、現在は無効なレイヤー | プリコンポーズの Stretch を 100% から −100% に変更 |
| `layer.freezeFrame` | Freeze Frame | 3695 | 上記の条件に加え、CTI がレイヤー区間内 | 2 つのコンポジション時刻でソースの 1.5 秒フレームを保持 |
| `mask.new` | New Mask | 2367 | マスク対応の AV レイヤー | マスクを 1 つ作成 |
| `mask.removeAll` | Remove All Masks | 2369 | 既存マスクのある AV レイヤー | マスク数が 1 から 0 に減少 |
| `text.createShapes` | Create Shapes from Text | 3781 | 文字が入っているテキストレイヤー | グリフの輪郭で Shape レイヤーを生成し、元レイヤーを非表示 |
| `keyframe.easyEase` | Easy Ease | 2509 | ベジェ補間に対応するキーを選択 | Opacity キーの時間方向の影響度を前後とも 33.33% に設定 |
| `keyframe.easyEaseIn` | Easy Ease In | 2510 | ベジェ補間に対応するキーを選択 | 入る側の影響度を 33.33% に設定 |
| `keyframe.easyEaseOut` | Easy Ease Out | 2511 | ベジェ補間に対応するキーを選択 | 出る側の影響度を 33.33% に設定 |
| `keyframe.toggleHold` | Toggle Hold Keyframe | 2226 | 停止補間に対応するキーを選択 | 最初のキーを Hold にし、キー間で Opacity が 25 のまま |
