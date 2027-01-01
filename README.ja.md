# Office Image Extractor

[![GitHub Pages](https://github.com/ttomohisa/htmlapps-office-image-extractor/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/ttomohisa/htmlapps-office-image-extractor/actions/workflows/deploy-pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Single HTML](https://img.shields.io/badge/distribution-single%20HTML-0ea5e9)](https://ttomohisa.github.io/htmlapps-office-image-extractor/)

[English README](README.md)

[Office Image Extractorを開く](https://ttomohisa.github.io/htmlapps-office-image-extractor/)

Excel、PowerPoint、Wordに埋め込まれた画像を、1枚ずつ、またはZIPにまとめて保存できます。画像は元の形式のまま取り出し、再圧縮しません。選んだ文書は外部に送信しません。

![PowerPointの埋め込み画像3枚をサムネイルとスライド番号で確認し、ZIPに保存する画像を選んだ画面](assets/screenshot.png)

## 画像を選んで保存する

1. **「ファイルを選択」** で文書を開きます。複数の文書をまとめて選んだり、後から追加したりできます。PCでは選択欄へのドロップも使えます。
2. 文書ごとの **「画像を選択」** を開くと、サムネイル、寸法、容量、使用箇所を確認できます。使用箇所はPowerPointならスライド番号、Excelならシート名、Wordなら本文のセクションやヘッダーなどで表示します。Wordのページ番号は表示しません。Excelでセル内に配置した画像も、対応する形式では非表示シートを含めてシート名が分かります。使用箇所が分からない画像も保存できます。
3. 最初はすべての画像が選択されています。1枚ずつ、文書ごと、または全文書をまとめて選択・解除できます。読み込みが終わったら **「選択した画像をZIPで保存」** を押します。1枚だけなら、チェックの有無にかかわらず画像の横の **「保存」** で取り出せます。

サムネイルを押すと画像が拡大します。**「前へ」「次へ」** またはキーボードの左右キーで、ページや文書をまたいで絞り込み結果を順に確認できます。**「ZIPに含める」** で表示中の画像を選択・解除できます。**「元画像を保存」** を押すと、選択を変えずにその1枚だけを保存します。プレビューできない形式でも、元画像を読み取れれば保存できます。JPEGのプレビューは撮影時の向き（EXIF）に合わせますが、寸法の情報と保存する画像データは元のままです。

**共有する前に**：Officeでトリミングした範囲の外側まで元画像に残っていることがあります。文書上で見える部分だけでなく、保存した画像も確認してください。

### 条件に合う画像だけを保存する

**「絞り込み・並べ替え」** で、`スライド 2`、`ヘッダー`、Excelのシート名などを検索できます。日本語と英語のどちらの画面でも `Slide 2` や `Header` が使えます。文書名、画像名、文書内のパスも検索対象です。文書や形式を選んだり、**「詳細条件」** で幅・高さの下限（ピクセル）や容量の範囲（バイト）を指定したりできます。元の順序、名前順、容量や画素数の大きい順で並べ替えられます。

**絞り込むだけでは、ZIPに入る画像は変わりません。** 条件に合わない画像も選択中ならZIPに入ります。その枚数はZIPの保存ボタンのそばに表示されます。

- **「該当画像だけを選択」**：今の選択を、条件に合う画像だけに入れ替えます。
- **「選択に追加」**：今の選択を残し、条件に合う画像を加えます。
- **「該当画像を解除」**：条件に合う画像だけ、選択を外します。

1ページの表示は最大100件です。文書を開いたときに現在のページにその文書の表示対象画像がなければ、最初の該当ページへ移ります。空の一覧には、別ページへの移動ボタンや、絞り込みで該当しない・他の文書に同一画像をまとめている旨を表示します。どの操作も、ほかのページや折りたたんだ文書の画像を含めて適用されます。該当する画像がないときは、これらの操作はできません。以前の選択は残ります。

**「条件をクリア」** では、選択と並び順は変わりません。**「すべてクリア」** で確認後に消えるのは、画面上の文書と解析結果です。すべてクリアするか、最後の文書を取り除くと、絞り込み・並べ替え・ZIPの設定も初期状態に戻ります。端末のファイルは削除しません。

### 同じ画像の扱いとZIPの中身

**「同一画像をまとめる」** を押すと、データが完全に一致する画像をまとめて表示します。**「すべての出典・個別選択」** では出典ごとに選べます。拡大画面の **「この1枚をZIPに含める」** で選択を変えるのは表示中の1枚だけです。絞り込みの一括操作は、条件に合うすべての画像が対象です。まとめて表示するだけでは、ZIPに保存する画像の枚数は変わりません。

通常は文書ごとにフォルダーを作り、選択した画像をすべて保存します。名前が重なる場合は、上書きしないように自動で名前を変えます。

```text
extracted-office-images.zip
├── quarterly-report/
│   ├── image1.png
│   └── image2.jpeg
└── project-slides/
    └── image1.png
```

重複を省いて保存するには **「同一バイトの画像は1枚だけ保存」** にチェックを入れます。ZIPには画像と出典を対応付けた `_office-image-provenance.json` が入ります。一部の画像が読み取れないときは、失敗した画像の一覧を確認したうえで、保存できる分だけをZIPにまとめることもできます。この場合もJSONが入り、保存できなかった画像が記録されます。文書名や内部パス、シート名などが含まれることがあるため、共有前に中身を確認してください。

## 対応形式

| アプリ | 拡張子 |
| --- | --- |
| Excel | `.xlsx`, `.xlsm`, `.xltx`, `.xltm` |
| PowerPoint | `.pptx`, `.pptm`, `.potx`, `.potm`, `.ppsx`, `.ppsm` |
| Word | `.docx`, `.docm`, `.dotx`, `.dotm` |

旧形式の `.xls`、`.ppt`、`.doc` は対象外です。パスワードで暗号化された文書の復号や、外部リンク先の画像の取得はできません。

## アプリを開く

[Web版](https://ttomohisa.github.io/htmlapps-office-image-extractor/)はインストールも登録も不要です。**EN** / **JA** で文書を開いたまま言語を切り替えられます。バージョン、MITライセンス、ビルド日時（UTC）、第三者ライセンスは、右上の **「？」** から「使い方と注意事項」を開き、末尾の **「アプリ情報」** で確認できます。

オフラインで使うには、[最新のリリース](https://github.com/ttomohisa/htmlapps-office-image-extractor/releases/latest)から通常版の `.html` をダウンロードし、ブラウザーで開きます。ZIPには通常版と自己解凍版が入っています。容量の小さい `.self-extract.html` には、gzipの展開に対応した `DecompressionStream` が必要です。画面が開いても文書を読み込めない場合は、新しいChromeかFirefoxで通常版を試してください。[オフラインの確認手順](VERIFY_OFFLINE.md)も参照してください。

### 自分でビルドする場合

1. このリポジトリをダウンロードまたはクローンします。
2. Windowsで `build-standalone.bat` をダブルクリックします。
3. 初回だけ、`dependencies.json` で固定された依存パッケージを取得します。
4. 生成された `dist/index.html` を任意の場所へコピーします。
5. 以降は `dist/index.html` 単体を、インターネット接続なしで開けます。

Python、Node.js、ローカルWebサーバーは不要です。Windows標準のPowerShellと `tar.exe` を使用します。

## 仕組み

現在のOffice Open XMLファイルはZIPパッケージです。このアプリはJSZipでパッケージを端末内で読み込み、以下の場所に格納されているメディアを抽出します。

| 種別 | Officeファイル内の場所 |
| --- | --- |
| Excel | `xl/media/` |
| PowerPoint | `ppt/media/` |
| Word | `word/media/` |

`[Content_Types].xml` の情報で画像を判別し、音声や動画などを除外して件数を表示します。種類が明示されていない場合は既知の画像拡張子で判別します。saxで文書内のXMLを読み、画像への参照をたどって使用箇所を調べます。使用箇所が分からない場合も、元画像は保存できることがあります。

`.xlsm`、`.pptm`、`.docm` などのマクロ有効ファイルも解析できますが、マクロを実行することはありません。

文書の重複を調べるのは、ファイル名・サイズ・更新日時がすべて同じ場合だけです。内容が1バイトでも異なる文書は別々に読み込みます。比較できなかった場合は警告を表示し、読み込みを続けます。

## GitHub Pagesで公開する

このリポジトリには、完全内包HTMLをビルドしてGitHub Pagesへ自動公開するワークフローが含まれています。

1. リポジトリ名を `htmlapps-office-image-extractor` としてGitHubへプッシュします。
2. **Settings → Pages → Build and deployment → Source** で **GitHub Actions** を選択します。
3. バージョンを上げたPRを `main` にマージします。配布ワークフローは両HTMLをビルド・検証し、同じ配布ファイルをPagesとGitHub Releaseに公開します。
4. ビルド成功後、`https://ttomohisa.github.io/htmlapps-office-image-extractor/` で公開されます。

新バージョンの配布時には、固定バージョンの依存パッケージから `dist/index.html` を生成します。通常版と自己解凍版を検証したうえで、検証済みの配布ファイルを公開します。

従来の `/office-image-extractor.html` URLも互換用エイリアスとして生成します。

## GitHub Releaseの作成

`app.config.json` に新しい安定版バージョンを設定し、対応するリリースノート `docs/releases/vX.Y.Z.md` を用意します。PRが `main` にマージされると配布ワークフローが動きます。Windowsでのビルド、配布ファイルの検証、Chromiumでの `file://` テストに成功した場合、Pagesに公開して公開ファイルを照合し、検証したコミットのタグ `vX.Y.Z` とGitHub Releaseを作成します。通常版HTML、自己解凍版HTML、ZIP、`SHA256SUMS.txt` が添付されます。

PR段階では検証と配布用ファイルの作成のみ行い、公開しません。ビルドに使うファイルの変更時はバージョンを上げてください。説明書だけの変更は再公開しません。Pagesの手動実行は公開済みの配布ファイルを照合し、同じバージョンを再生成しません。未公開版を手動で公開する場合は、対象コミットを確認してから **Publish versioned GitHub Release** にそのバージョンを指定します。既存タグだけがある場合や、ドラフト・不一致・配布物不足のあるReleaseは確認が必要です。上書きは行いません。

## 開発とビルド

このリポジトリは [`ttomohisa/htmlapps-template`](https://github.com/ttomohisa/htmlapps-template) に準拠しています。

```text
.
├─ src/index.template.html             # 画面と操作の処理
├─ src/office-worker.js                # 文書解析・プレビュー・保存
├─ src/office-jobs.js                  # 処理の順番と中止
├─ src/office-view.js                  # 絞り込み・並べ替え・プレビューキャッシュ
├─ dependencies.json                   # JSZipとsaxの固定バージョンと内包対象
├─ app.config.json                     # アプリ情報とビルド設定
├─ build-standalone.bat                # Windows用ビルド入口
├─ build-standalone.ps1                # 単一HTMLの生成処理
├─ scripts/
│  ├─ build-self-extract.ps1           # 自己解凍HTML生成
│  ├─ check-repository.ps1             # リポジトリ全体の検証
│  ├─ verify-standalone.ps1            # 単一HTMLの検証
│  └─ verify-self-extract.ps1          # 自己解凍版の検証
├─ dist/index.html                     # 生成される公開用HTML
├─ dist/index.self-extract.html        # gzip自己解凍版
└─ .github/workflows/
   ├─ build-standalone.yml              # Pull Request時のビルド検証
   ├─ deploy-pages.yml                  # 検証済みPages・Release配布
   └─ publish-release.yml               # タグとGitHub Releaseを作成
```

編集するのは `src/` 内のファイルです。ルート直下の `index.html` と `office-image-extractor.html` はビルド時に生成します。

### ビルドと検証

通常のビルド:

```bat
build-standalone.bat
```

リポジトリ全体を検証する場合（回帰テストにはNode.js 18以降が必要です）:

```powershell
.\scripts\check-repository.ps1
```

依存パッケージのキャッシュを破棄して再取得する場合:

```bat
build-standalone.bat -ForceDownload
```

ビルド処理は以下を自動で行います。

- 必要に応じてnpm公式レジストリから固定バージョンのJSZipとsaxを取得
- 両ライブラリとアプリのスクリプトを単一HTMLに内包
- 依存情報とSHA-256ハッシュを記録
- 未置換プレースホルダーや外部ランタイムscript / stylesheet参照を検査
- Content Security Policyで実行時通信が遮断されていることを検証
- `dist/dependency-manifest.json` を生成
- `dist/index.self-extract.html` を生成し、展開内容が元HTMLと一致することを検証

## プライバシーと通信防止

生成されたHTMLには以下が含まれます。

- `connect-src 'none'` を含むContent Security Policy
- 外部ランタイムscript / stylesheet依存なし
- JSZipとsaxを生成HTMLへ直接内包
- Officeファイル解析とZIP生成をすべてブラウザー内で実行
- アカウント登録、アクセス解析、追跡、外部へのログ送信なし

GitHub Pages版は、最初にHTMLを読み込みます。文書の解析、プレビュー、同一画像の比較、ZIPの作成は端末内で行い、選んだ文書を送信しません。ネットワークに接続せずに使う場合は、生成済みの `dist/index.html` を開いてください。

## 制限事項と対処方法

- 保存するのは文書に埋め込まれた画像です。ページやスライド全体、Officeで作った図形やグラフ、画像に加えた効果は再現しません。Officeで圧縮したり、トリミング部分を削除したりして失われた情報は復元できません。
- プレビューできなくても、EMF、WMF、TIFFなどの元画像を保存できる場合があります。ラスター画像のプレビューは3,200万画素・16 MiBまでです。SVGは16 MiBまでで、スクリプトや外部参照などを含むものは表示しません。**保存するSVGからスクリプトなどを削除する処理は行いません。**
- ZIPは通常の非圧縮（STORE）とDEFLATEに対応します。暗号化、ZIP64、その他の圧縮方式には対応しません。破損した文書は読み込みや保存ができないことがあります。
- 1文書が256 MiBを超えると注意を表示します。上限は1文書1 GiB、入力合計2 GiB、展開後の1文書2 GiB、画像1枚512 MiBです。重複を省いて保存する場合も、選択した元画像の合計と出力ZIPはそれぞれ1 GiB以内に収めてください。1 GiBは1,073,741,824バイトです。
- 端末によっては上限内でもメモリが不足します。一度に開く文書を減らすか、1枚ずつ保存してください。**「処理を中止」** を押しても、完了した結果は残ります。中断した文書は **「再試行」** で読み直せます。

### 回帰テストとブラウザー確認

`node --test tests/extraction.test.cjs` は、実際に内包されたJSZip 3.10.1と合成Officeファイルでアプリのスクリプトを検証します。以下は手動確認のチェックリストであり、ブラウザー検証の完了記録ではありません。

- 合成Officeファイルを実際のファイル選択とドラッグ＆ドロップで読み込み、画像以外のメディア件数、画像0件、エラー状態を確認します。
- 3文書以上で全画像の一括選択・解除、文書ごとの操作、個別選択を試します。選択画像数、展開状態、キーボードフォーカス、処理中・保存中の一括操作の無効化を確認します。一括解除後に追加した文書の画像は、すべて選択された状態で始まることを確認します。
- 名前・バイト数・更新日時が同じで内容が異なる合成文書と、メタデータもバイト列も同一のコピーを読み込みます。異なる2文書は保持され、コピーだけがスキップされることと、保存したZIPのパス・画像の元バイト列を確認します。
- 日本語・英語でスライド番号、ヘッダー、セル内画像や非表示シートのシート名を検索します。撮影時の向きを持つJPEGをプレビューし、元画像は変わらないことを確認します。別ページに画像がある文書を展開します。非表示の選択数を確認し、複数ページをまたいで選択の入れ替え・追加・解除を試します。拡大画面で前後の画像に移り、未選択の元画像を1枚保存してもZIPの選択が変わらないことを確認します。
- 個別の **「保存」** でZIPの選択状態が変わらないこと、日本語・英語の切り替え、PCと幅360pxでの表示を確認します。
- 処理中に文書を削除、または **「すべてクリア」** を確定してから再追加し、以前の結果が復活しないことを確認します。キャンセル・Esc・閉じる・背景タップではセッションが保持されることを確認します。
- 対応ブラウザーで通常版・自己解凍版を `file://` から直接開き、処理中に文書データの送信や実行時通信が発生しないことを確認します。

## 使用ライブラリ

| ライブラリ | バージョン | ライセンス | 用途 |
| --- | ---: | --- | --- |
| JSZip | 3.10.1 | MIT または GPL-3.0-or-later | Office Open XMLのZIP読み込みと出力ZIP生成 |
| sax | 1.6.1 | BlueOak-1.0.0 | XMLを読み取って画像の種類と使用箇所を判別 |

このプロジェクトではJSZipをMIT条項で利用しています。詳細は [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) を確認してください。

## コントリビューション

バグ報告や機能提案はGitHub Issuesからお願いします。開発への参加方法は [CONTRIBUTING.md](https://github.com/ttomohisa/htmlapps-office-image-extractor/blob/main/CONTRIBUTING.md) を確認してください。

## ライセンス

Copyright © 2026 Tomohisa Takagi

このプロジェクトは [MIT License](LICENSE) で公開されています。

Microsoft、Excel、PowerPoint、Word、Office は Microsoft グループ企業の商標です。本プロジェクトはMicrosoftとは独立しており、提携・承認・スポンサー関係はありません。

## バージョンとライセンス

ヘルプの「アプリ情報」で、このファイルの版、生成日時（UTC）、本体のライセンス全文とソースコードの入手先を確認できます。画面幅が820px以下のときも同じ場所から開けます。「バージョン情報をコピー」に含まれるのは公開ビルド情報だけです。入力内容やファイル名は含みません。同梱ソフトウェア・素材の利用条件は、各項目の原文と帰属表示をご確認ください。
