# ライセンスと技術資料

[言語を選択](../README.md)

本プロジェクトのコードと同梱文書は MIT ライセンスです。全文は Windows ZIP の `LICENSE.txt` またはソース ZIP の `LICENSE` にあります。 [MIT ライセンス](https://opensource.org/license/mit)

- Adobe の C++ SDK ヘッダーをビルド時に使用します。SDK と例は Adobe から取得します。 [Adobe SDK](https://developer.adobe.com/after-effects/)
- スクリプトブリッジは公開された ExternalObject ABI を参照します。 [ExtendScript 資料](https://github.com/Adobe-CEP/CEP-Resources/tree/master/ExtendScript-Toolkit)
- Windows 版は MSVC v14 x64 ランタイムを動的に使用します。 [Microsoft](https://learn.microsoft.com/en-us/cpp/windows/latest-supported-vc-redist/)
- py-aep の公開 AEP 形式資料を参考にしました。コーデックは AE のライブ値で個別に検証しました。 [形式資料](https://github.com/forticheprod/py-aep/blob/c22246b3b4bcc8bed39954089680566d7d655eeb/docs/file_format.md#L4742-L5214) · [py-aep ライセンス](https://github.com/forticheprod/py-aep/blob/c22246b3b4bcc8bed39954089680566d7d655eeb/LICENSE)
