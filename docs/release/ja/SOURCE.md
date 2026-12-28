# ソースからビルドする

[言語を選択](../README.md)

Visual Studio 2026 の MSVC v145、Windows SDK、After Effects CC 2022 C++ SDK でリリースをビルドしました。Visual Studio の **Desktop development with C++** を入れ、`Headers` を含む `Examples` フォルダーを指定します。自動テストに Node.js と Python 3、画像比較に Pillow を使用します。 [Adobe SDK](https://developer.adobe.com/after-effects/)

```powershell
.\tools\build.ps1 -AfterEffectsSDK 'C:\SDK\AfterEffectsSDK_CC2022\Examples'
```

出力先は `dist/Release/AExtendedScript.aex` です。AE の空のプロジェクトで `tests/phase_f_release.jsx` を実行します。Curves、Levels、Hue/Saturation の書き込み検証は `tests/phase_e_*.jsx` で行います。検証済みのバイナリを用意した後、`python -B .\tools\package_release.py` で ZIP を作成できます。 [インストール](README.md) · [検証結果](VERIFICATION.md) · [ライセンス](../../../LICENSE)
