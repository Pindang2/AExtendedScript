# AExtendedScript 0.9.1

[言語を選択](../README.md)

Windows x64 版 After Effects のプラグインです。ExtendScript の `appx` でフレームのキャプチャ、検証済みコマンドの実行、タイムライン表示の変更、Curves・Levels・Hue/Saturation の値とキーフレームの編集ができます。
プロパティマネージャーで型付きの値、キー、式、ドロップダウンを扱えます。専用の FFX 呼び出しでシェイプのグラデーション塗りと線を編集できます。 [プロパティマネージャーとシェイプのグラデーション](PROPERTY-MANAGER.md)
0.9.1 ではシェイプのグラデーション書き込みに呼び出し元の取り消しグループを使えます。エージェントやスクリプトが取り消しを管理する場合は `undoGroup: false` を渡します。

## インストール

1. After Effects を終了します。
2. ZIP を展開し、`AExtendedScript.aex` を AfterFX.exe がある `Support Files` の `Plug-ins/AExtendedScript/` にコピーします。既存のコピーを置き換える場合は、同じ場所に一つだけ置きます。
3. After Effects を起動します。スクリプトの準備が整うと、既定の ExtendScript エンジン `main` に `appx` が登録されます。

0.1.x で `Scripts/Startup/AExtendedScript.jsx` を入れた場合は、アップグレード前に Startup フォルダーの外へ移動してください。基準環境は Windows x64、AE 2026 `26.5x89`、英語 UI `en_US` です。Microsoft Visual C++ v14 x64 Redistributable が必要です。 [対応表](SUPPORT.md) · [Microsoft の配布ページ](https://learn.microsoft.com/en-us/cpp/windows/latest-supported-vc-redist/)

## インストールの確認

次のコードを UTF-8 の `.jsx` として保存し、AE の **File → Scripts → Run Script File** で実行します。正常に読み込まれていれば `0.9.1` が表示されます。

```jsx
alert(typeof appx === "object" ? appx.version : "appx unavailable");
```

`appx unavailable` の場合は配置先、重複コピー、AE の再起動、x64 C++ ランタイム、`main` エンジンを確認します。キャプチャで `No active composition` が出たら Composition ビューアーを開いてアクティブにします。起動を診断するには、実際にインストールしたバイナリを `ExternalObject` で開き、`getStartupStatus()` を読み取り、`unload()` で閉じます。正常な状態は `ready` です。

## 例の実行

展開した ZIP の `AExtendedScript-VerifyExamples.jsx` を同じメニューから選びます。テスト用コンポジションとエフェクトを作成して、ガイドの 6 例の PASS/FAIL と PNG の保存先を表示します。コンポジションはプロジェクトに残り、PNG は実行ごとに Windows の一時フォルダーに保存されます。エージェント向け英語スキルと分割された JSX は ZIP 内の `skills/aextendedscript/` にあります。

バイナリの SHA-256 は `SHA256SUMS.txt` と照合してください。このビルドには Authenticode 署名がありません。アンインストールするには AE を終了して `.aex` を Plug-ins の外へ移動します。 [API](API.md) · [開発者ガイド](DEVELOPER.md) · [エージェントガイド](LLM-AGENTS.md) · [例](EXAMPLES.md) · [コマンド](COMMANDS.md) · [検証結果](VERIFICATION.md) · [ライセンス](THIRD-PARTY.md)
