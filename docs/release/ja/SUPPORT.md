# 対応表

[言語を選択](../README.md)

検証済み環境は Windows 11 26H2 x64、After Effects 2026 `26.5x89`、英語 UI `en_US`、既定の ExtendScript `main` です。ほかのビルドや UI 言語、macOS、ARM64、レンダーエンジン、別の `#targetengine` はこのリリースの対象外です。キャプチャ API 自体はビルドや UI 言語をランタイムで制限しません。

| 機能 | 対応範囲 |
| --- | --- |
| 自動登録 | 単一の `.aex` が Idle Hook で `appx` を登録 |
| キャプチャ | 8/16/32bpc 入力、RGBA8 PNG、ストレートアルファ、ダウンサンプルまたは 1:1 |
| コマンド | 22 件、Composition ビューアーとコマンドごとの選択条件 |
| コンポジション | 最近使用した項目とタイムライン表示の読み取り・変更 |
| Inspector | 3 エフェクトのライブデータと認識できるレイアウト |
| Curves | ポイントモード、5 チャンネルの静的値とキー。点 2〜16、LUT 256 項目 |
| Levels | 5 チャンネルの Input/Output Black/White と Gamma の静的値・キー |
| Hue/Saturation | Master と 6 色範囲の H/S/L、循環境界、静的値・キー。Colorize は標準 JSX プロパティを使用 |
| プロパティマネージャー | 通常のプロパティとエクスプレッション制御の値、キー、式。ドロップダウンの選択と項目。レイヤー制御は静的な参照に対応。 |
| 型付きレコード | AEGP の PF 型を確認。カーブのポイントモード、レベル、色相・彩度ではサンプル全体を適用。 |
| グラデーション | 5 種類のライブキー情報と保存済み AEP のストップ読み取り。FFX による静的値とキーの書き込みはシェイプの塗りと線に対応。 |

| ファイル | バージョン | エフェクト Match Name | プロパティ Match Name | サイズ |
| --- | --- | --- | --- | ---: |
| `Curves.aex` | `26.5.0.89` | `ADBE CurvesCustom` | `ADBE CurvesCustom-0001` | 1644 B |
| `Levels2.aex` | `26.5.0.89` | `ADBE Easy Levels2` | `ADBE Easy Levels2-0002` | 108 B |
| `Hue_Sat.aex` | `26.5.0.89` | `ADBE HUE SATURATION` | `ADBE HUE SATURATION-0003` | 180 B |

書き込みはファイルのバージョンとストリームを照合します。エフェクトのピクセル比較は 8bpc で実施し、キャプチャは 16/32bpc も検証しました。PNG は 8 ビットに変換し、浮動小数点は 0〜1 にクランプします。HDR トーンマッピング、ICC、表示・OCIO の変換、ズーム、オーバーレイは含まれません。キャプチャは同期で、キャッシュの再利用は AE が判断します。 [API](API.md) · [検証結果](VERIFICATION.md)

[プロパティマネージャーとシェイプのグラデーション](PROPERTY-MANAGER.md)
