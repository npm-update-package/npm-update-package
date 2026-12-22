[English](README.md) | **日本語**

[![npm version](https://img.shields.io/npm/v/npm-update-package)](https://www.npmjs.com/package/npm-update-package)
[![build](https://github.com/npm-update-package/npm-update-package/actions/workflows/build.yml/badge.svg)](https://github.com/npm-update-package/npm-update-package/actions/workflows/build.yml)
[![eslint](https://github.com/npm-update-package/npm-update-package/actions/workflows/eslint.yml/badge.svg)](https://github.com/npm-update-package/npm-update-package/actions/workflows/eslint.yml)
[![secretlint](https://github.com/npm-update-package/npm-update-package/actions/workflows/secretlint.yml/badge.svg)](https://github.com/npm-update-package/npm-update-package/actions/workflows/secretlint.yml)
[![lockfile-lint](https://github.com/npm-update-package/npm-update-package/actions/workflows/lockfile-lint.yml/badge.svg)](https://github.com/npm-update-package/npm-update-package/actions/workflows/lockfile-lint.yml)
[![actionlint](https://github.com/npm-update-package/npm-update-package/actions/workflows/actionlint.yml/badge.svg)](https://github.com/npm-update-package/npm-update-package/actions/workflows/actionlint.yml)
[![test](https://github.com/npm-update-package/npm-update-package/actions/workflows/test.yml/badge.svg)](https://github.com/npm-update-package/npm-update-package/actions/workflows/test.yml)
[![npm-update-package](https://github.com/npm-update-package/npm-update-package/actions/workflows/npm-update-package.yml/badge.svg)](https://github.com/npm-update-package/npm-update-package/actions/workflows/npm-update-package.yml)
[![Codecov coverage](https://codecov.io/gh/npm-update-package/npm-update-package/branch/master/graph/badge.svg)](https://app.codecov.io/gh/npm-update-package/npm-update-package/branch/master)

# npm-update-package

🔄 npm パッケージを更新するプルリクエストを作成する CLI ツールです。

## 🔖 目次

<!-- START doctoc generated TOC please keep comment here to allow auto update -->
<!-- DON'T EDIT THIS SECTION, INSTEAD RE-RUN doctoc TO UPDATE -->

- [✅ 動作要件](#-%E5%8B%95%E4%BD%9C%E8%A6%81%E4%BB%B6)
- [🌐 対応プラットフォーム](#-%E5%AF%BE%E5%BF%9C%E3%83%97%E3%83%A9%E3%83%83%E3%83%88%E3%83%95%E3%82%A9%E3%83%BC%E3%83%A0)
- [📖 使い方](#-%E4%BD%BF%E3%81%84%E6%96%B9)
  - [PR タイトルとコミットメッセージ](#pr-%E3%82%BF%E3%82%A4%E3%83%88%E3%83%AB%E3%81%A8%E3%82%B3%E3%83%9F%E3%83%83%E3%83%88%E3%83%A1%E3%83%83%E3%82%BB%E3%83%BC%E3%82%B8)
- [📄 設定ファイル](#-%E8%A8%AD%E5%AE%9A%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB)
  - [設定例](#%E8%A8%AD%E5%AE%9A%E4%BE%8B)
- [⚙️ 設定項目](#-%E8%A8%AD%E5%AE%9A%E9%A0%85%E7%9B%AE)
  - [`alignTypes`](#aligntypes)
  - [`assignees`](#assignees)
  - [`assigneesSampleSize`](#assigneessamplesize)
  - [`dependencyTypes`](#dependencytypes)
  - [`draftPr`](#draftpr)
  - [`fetchChangeLogs`](#fetchchangelogs)
  - [`gitUserEmail`](#gituseremail)
  - [`gitUserName`](#gitusername)
  - [`ignoreDeps`](#ignoredeps)
  - [`labels`](#labels)
  - [`logLevel`](#loglevel)
  - [`nodeVersionSource`](#nodeversionsource)
  - [`outdatedPrStrategy`](#outdatedprstrategy)
  - [`packageRules`](#packagerules)
    - [`packageRules.matchPackageNames`](#packagerulesmatchpackagenames)
    - [`packageRules.enabled`](#packagerulesenabled)
    - [`packageRules.alignTypes`](#packagerulesaligntypes)
    - [`packageRules.allowedVersions`](#packagerulesallowedversions)
    - [`packageRules.groupName`](#packagerulesgroupname)
  - [`prBodyGithubHost`](#prbodygithubhost)
  - [`prBodyNotes`](#prbodynotes)
  - [`reviewers`](#reviewers)
  - [`reviewersSampleSize`](#reviewerssamplesize)
- [🔑 GitHub トークン](#-github-%E3%83%88%E3%83%BC%E3%82%AF%E3%83%B3)
  - [`--github-token`](#--github-token)
- [🤖 GitHub Actions で実行する](#-github-actions-%E3%81%A7%E5%AE%9F%E8%A1%8C%E3%81%99%E3%82%8B)
  - [GitHub Actions のトークンを使う](#github-actions-%E3%81%AE%E3%83%88%E3%83%BC%E3%82%AF%E3%83%B3%E3%82%92%E4%BD%BF%E3%81%86)
  - [GitHub App のトークンを使う](#github-app-%E3%81%AE%E3%83%88%E3%83%BC%E3%82%AF%E3%83%B3%E3%82%92%E4%BD%BF%E3%81%86)
  - [個人アクセストークンを使う](#%E5%80%8B%E4%BA%BA%E3%82%A2%E3%82%AF%E3%82%BB%E3%82%B9%E3%83%88%E3%83%BC%E3%82%AF%E3%83%B3%E3%82%92%E4%BD%BF%E3%81%86)
- [🙋 よくある質問](#-%E3%82%88%E3%81%8F%E3%81%82%E3%82%8B%E8%B3%AA%E5%95%8F)
  - [npm-update-package はどんなときに使えますか？](#npm-update-package-%E3%81%AF%E3%81%A9%E3%82%93%E3%81%AA%E3%81%A8%E3%81%8D%E3%81%AB%E4%BD%BF%E3%81%88%E3%81%BE%E3%81%99%E3%81%8B)
  - [プルリクエストで競合が発生したらどうすればよいですか？](#%E3%83%97%E3%83%AB%E3%83%AA%E3%82%AF%E3%82%A8%E3%82%B9%E3%83%88%E3%81%A7%E7%AB%B6%E5%90%88%E3%81%8C%E7%99%BA%E7%94%9F%E3%81%97%E3%81%9F%E3%82%89%E3%81%A9%E3%81%86%E3%81%99%E3%82%8C%E3%81%B0%E3%82%88%E3%81%84%E3%81%A7%E3%81%99%E3%81%8B)
- [🧑‍💻 コントリビューション](#-%E3%82%B3%E3%83%B3%E3%83%88%E3%83%AA%E3%83%93%E3%83%A5%E3%83%BC%E3%82%B7%E3%83%A7%E3%83%B3)

<!-- END doctoc generated TOC please keep comment here to allow auto update -->

## ✅ 動作要件

- Node.js 22（22.22.2 以降）、24（24.15.0 以降）、26 のいずれか（CI で検証済み）
- npm
- 作業ディレクトリにある `package-lock.json`
- Git

## 🌐 対応プラットフォーム

- GitHub
- GitHub Enterprise

## 📖 使い方

次のコマンドで npm-update-package を実行できます。

```sh
npx npm-update-package --github-token <github-token>
```

バージョンを指定して実行することもできます。

```sh
npx npm-update-package@4 --github-token <github-token>
```

最新版が npm の `min-release-age` で指定した日数を満たさない場合は、条件を満たす更新候補のうち最も新しいバージョンを選びます。条件を満たす更新候補がなければ、その依存関係の更新を見送ります。

たとえば、`.npmrc` に `min-release-age=7` を設定し、現在のバージョンが `1.0.0` の場合、昨日公開された `1.1.0` は対象外です。15日前に公開された `1.0.1` を更新候補に選び、`package.json` に書き込みます。

### PR タイトルとコミットメッセージ

更新が1件なら、グループ内でもパッケージ名を表示します。メジャー更新では更新先のメジャー番号を、それ以外では完全なバージョンを表示します。

複数件ならグループ名を使います。全件が同じメジャーへのメジャー更新ならメジャー番号を、それ以外は更新先が完全に一致するときだけバージョンを表示します。

| 更新内容 | PR タイトルとコミットメッセージ |
| --- | --- |
| `react` のみ 19.2.1 → 19.2.2 | `Update dependency react to v19.2.2` |
| `react` のみ 18.3.1 → 19.2.0 | `Update dependency react to v19` |
| React グループで 18.x から 19.2.0 と 19.2.1 へ更新 | `Update React to v19` |
| React グループの全件を 19.1.0 から 19.2.0 へ更新 | `Update React to v19.2.0` |
| React グループで 19.1.0 から 19.2.0 と 19.2.1 へ更新 | `Update React` |
| React グループで 18.x から 19.2.0 と 20.0.0 へ更新 | `Update React` |

## 📄 設定ファイル

更新対象の `package.json` と同じディレクトリに `npm-update-package.config` で始まるファイルを1つ置き、そのディレクトリで CLI を実行します。次のファイル形式に対応しています。

| 形式 | 拡張子 |
|---|---|
| TypeScript | `.ts`、`.mts`、`.cts` |
| JavaScript | `.js`、`.mjs`、`.cjs` |
| JSON | `.json` |
| JSONC | `.jsonc` |
| JSON5 | `.json5` |
| YAML | `.yaml`、`.yml` |
| TOML | `.toml` |

各キーと指定できる値は [設定項目](#-設定項目) を参照してください。明示した CLI 引数、設定ファイル、既定値の順で優先し、配列は項目ごと上書きします。[GitHub トークン](#--github-token) は `--github-token` で渡します。

### 設定例

`npm-update-package` を開発依存に追加すると、TypeScript の設定例でエディターの型補完を使えます。

**`npm-update-package.config.ts` または `npm-update-package.config.mts`**

```ts
import type { Config } from 'npm-update-package'

const config: Config = {
  logLevel: 'info',
  // サンプルパッケージは現在のバージョンを維持します。
  ignoreDeps: ['@npm-update-package/example']
}

export default config
```

**`npm-update-package.config.cts`**

```ts
import type { Config } from 'npm-update-package'

const config: Config = {
  logLevel: 'info',
  // サンプルパッケージは現在のバージョンを維持します。
  ignoreDeps: ['@npm-update-package/example']
}

export = config
```

**`npm-update-package.config.js` または `npm-update-package.config.mjs`**

`package.json` に `"type": "module"` がある場合は、`.js` でもこの書き方を使えます。

```js
export default {
  logLevel: 'info',
  // サンプルパッケージは現在のバージョンを維持します。
  ignoreDeps: ['@npm-update-package/example']
}
```

**`npm-update-package.config.cjs`**

CommonJS プロジェクトでは、この例を `npm-update-package.config.js` としても使えます。

```js
module.exports = {
  logLevel: 'info',
  // サンプルパッケージは現在のバージョンを維持します。
  ignoreDeps: ['@npm-update-package/example']
}
```

**`npm-update-package.config.json`**

```json
{
  "logLevel": "info",
  "ignoreDeps": ["@npm-update-package/example"]
}
```

**`npm-update-package.config.jsonc`**

```jsonc
{
  "logLevel": "info",
  // サンプルパッケージは現在のバージョンを維持します。
  "ignoreDeps": ["@npm-update-package/example"]
}
```

**`npm-update-package.config.json5`**

```json5
{
  logLevel: 'info',
  // サンプルパッケージは現在のバージョンを維持します。
  ignoreDeps: ['@npm-update-package/example'],
}
```

**`npm-update-package.config.yaml` または `npm-update-package.config.yml`**

```yaml
logLevel: info
# サンプルパッケージは現在のバージョンを維持します。
ignoreDeps:
  - '@npm-update-package/example'
```

**`npm-update-package.config.toml`**

```toml
logLevel = "info"
# サンプルパッケージは現在のバージョンを維持します。
ignoreDeps = ["@npm-update-package/example"]
```

<a name="オプション"></a>

## ⚙️ 設定項目

以下のキーを設定ファイルに記述できます。CLI 引数の記載がある項目は、原則としてその引数で実行時の設定値を上書きできます。

設定ファイルの例には `npm-update-package.config.json` を使います。

PR 作成後の[ラベル付与](#labels)・[担当者設定](#assignees)・[レビュー依頼](#reviewers)は、いずれかに失敗しても警告を出して残りの処理を続けます。PR は作成成功として扱い、`replace` による古い PR のクローズや後続パッケージの更新も行います。再実行時に既存 PR への設定は再試行しません。

<a name="--align-types"></a>

### `alignTypes`

型定義のバージョンを本体に合わせます。`@types/node` はプロジェクトの Node.js バージョンに合わせます。

直接依存に指定した npm パッケージと、その DefinitelyTyped 型定義のメジャー・マイナーを揃えます。たとえば、`foo` と `@types/foo`、`@scope/foo` と `@types/scope__foo` が対象です。両方が更新対象に含まれ、SemVer で宣言されている場合に適用します。

|項目|値|
|---|---|
|CLI 引数|`--align-types`|
|型|boolean|
|既定値|`true`|

両方が使用できる最新のメジャー・マイナーを選び、パッチはそれぞれ選びます。新しい系列に対応する型定義がまだない場合は、その系列への更新を見送ります。片方の更新で一致を保てる場合は、そのパッケージのみ更新します。既存のバージョン制限と公開条件も適用します。

本体と型定義の `groupName` が同じ場合、または両方とも未指定の場合に限り同期します。両方とも未指定の場合は、既定のグループ名に本体のパッケージ名を使います。

片方だけにグループ名を指定した場合やグループ名が異なる場合は、`alignTypes` を明示的に有効にしていても、理由をログに出して個別に更新を確認します。たとえば、`@types/*` を `types` グループにまとめても、`express` はそのグループに入りません。`express` と `@types/express` を同期するには、両方に同じグループ名を指定してください。

**`@types/node` の更新範囲**

既定では `package.json` の `engines.node` が許容する最低バージョンを使います。参照先は [`nodeVersionSource`](#nodeversionsource) で変更できます。

|Node.js の指定|`@types/node` の更新範囲|
|---|---|
|`22.23.5`、`v22.23.5`、`22.23`|`~22.23.0`|
|`^22.12.3 \|\| ^24.0.0`（`engines.node`）|`~22.12.0`|
|`engines.node` の `22`、`22.x`、`>=22`、`>=22.0.0`、`22.x \|\| 24.x`|`~22.0.0`|
|`.nvmrc` など、`engines.node` 以外の参照先での `22`|`^22.0.0`|

たとえば、`>=22` と `>=22.0.0` はどちらも Node.js 22.0.0 をサポートします。`@types/node` の更新を 22.0 系に限ることで、後のマイナーバージョンで追加された API を誤って使うリスクを減らします。

`@types/node` に適用される `packageRules.allowedVersions` があれば、そちらを優先します。条件を満たすリリースがない場合は更新を見送り、ロック済みのバージョンを引き下げることはありません。

Node.js 本体と `@types/node` の両方を Renovate で更新する場合は、npm-update-package の [`ignoreDeps`](#ignoredeps) で `@types/node` を除外できます。他の型定義には引き続き `alignTypes` が適用されます。

```json
{
  "ignoreDeps": ["@types/node"]
}
```

すべてのパッケージで型定義の同期を無効にするには、次のように設定します。

```json
{
  "alignTypes": false
}
```

CLI での指定例です。

```sh
npx npm-update-package \
  --github-token <github-token> \
  --align-types false
```

<a name="--assignees"></a>

### `assignees`

プルリクエストの担当者に指定するユーザー名です。

|項目|値|
|---|---|
|CLI 引数|`--assignees`|
|型|string[]|
|必須|❌|

設定ファイルでの指定例です。

```json
{
  "assignees": ["alice", "bob"]
}
```

CLI での指定例です。

```sh
npx npm-update-package \
  --github-token <github-token> \
  --assignees alice bob
```

<a name="--assignees-sample-size"></a>

### `assigneesSampleSize`

[`assignees`](#assignees) で指定した候補からランダムに選ぶ担当者の人数です。ユーザー名の先頭の `@` を1つ取り除き、大文字と小文字を区別して空文字列と重複を除いてから選びます。人数を省略すると、残った全員を最初に出現した順に選びます。

|項目|値|
|---|---|
|CLI 引数|`--assignees-sample-size`|
|型|number|
|必須|❌|

設定ファイルでの指定例です。

```json
{
  "assignees": ["alice", "bob"],
  "assigneesSampleSize": 1
}
```

CLI での指定例です。

```sh
npx npm-update-package \
  --github-token <github-token> \
  --assignees alice bob \
  --assignees-sample-size 1
```

<a name="--dependency-types"></a>

### `dependencyTypes`

更新対象にする依存関係の種類です。

|項目|値|
|---|---|
|CLI 引数|`--dependency-types`|
|型|string[]|
|必須|❌|
|既定値|`dependencies`, `devDependencies`, `peerDependencies`, `optionalDependencies`|

`dependencyTypes` を指定する場合は、依存関係の種類を1つ以上指定してください。空配列（`[]`）はエラーになります。省略すると、4種類すべてが更新対象になります。

指定できる値は次のとおりです。

|値|説明|
|---|---|
|`dependencies`|実行時の依存関係|
|`devDependencies`|開発時の依存関係|
|`peerDependencies`|利用側に提供を求める依存関係|
|`optionalDependencies`|任意の依存関係|

設定ファイルでの指定例です。

```json
{
  "dependencyTypes": ["dependencies", "devDependencies"]
}
```

CLI での指定例です。

```sh
npx npm-update-package \
  --github-token <github-token> \
  --dependency-types dependencies devDependencies
```

<a name="--draft-pr"></a>

### `draftPr`

プルリクエストをドラフトで作成するかどうかを指定します。

|項目|値|
|---|---|
|CLI 引数|`--draft-pr`|
|型|boolean|
|必須|❌|
|既定値|`false`|

設定ファイルでの指定例です。

```json
{
  "draftPr": true
}
```

CLI での指定例です。

```sh
npx npm-update-package \
  --github-token <github-token> \
  --draft-pr true
```

<a name="--fetch-change-logs"></a>

### `fetchChangeLogs`

プルリクエスト本文に変更履歴を掲載するかどうかを指定します。GitHub 上の依存パッケージごとに、リポジトリの既定ブランチ直下にある `CHANGELOG.md` を1回取得します。更新前のバージョンを除き、更新先までの各バージョンについて、変更点が見つからない場合だけ GitHub Releases を確認し、該当するリリースへのリンクを掲載します。

`## 1.2.3`、`## v1.2.3`、`## [1.2.3] - 2026-01-01` のようにバージョンで始まる Markdown 見出しを認識し、パッケージごとに折りたためる「Release notes」欄に、各バージョンの変更点の抜粋を Markdown 形式で掲載し、元のファイルにリンクします。未リリースの項目は除外し、ファイルや該当する見出しが見つからない場合もプルリクエストの作成を続けます。`fetchChangeLogs` を `false` にすると、どちらの取得も省略します。

プルリクエストの本文全体が 50,000 文字を超える場合、パッチ、マイナー、途中のメジャーリリースの順に抜粋をリンクのみに切り替えます。`0.x.0` はメジャーリリースと同じ優先度で扱い、更新先バージョンの抜粋を最後まで優先します。グループ内のすべてのパッケージに同じ基準を適用します。

リンクだけでも収まらない場合は、パッケージごとにリンクを参照元別にまとめます。必要に応じて差分リンク、リリースへのリンク、カスタムメモの順に省略し、更新一覧を簡略化します。短縮した場合は本文にその旨を表示し、追跡用のメタデータとフッターは常に保持します。

|項目|値|
|---|---|
|CLI 引数|`--fetch-change-logs`|
|型|boolean|
|必須|❌|
|既定値|`true`|

設定ファイルでの指定例です。

```json
{
  "fetchChangeLogs": false
}
```

CLI での指定例です。

```sh
npx npm-update-package \
  --github-token <github-token> \
  --fetch-change-logs false
```

<a name="--git-user-email"></a>

### `gitUserEmail`

更新コミットにだけ適用するメールアドレス（`user.email`）です。省略すると Git が通常使うメールアドレスを使用します。リポジトリの Git 設定は変更しません。

|項目|値|
|---|---|
|CLI 引数|`--git-user-email`|
|型|string|
|必須|❌|

設定ファイルでの指定例です。

```json
{
  "gitUserEmail": "alice@example.com"
}
```

CLI での指定例です。

```sh
npx npm-update-package \
  --github-token <github-token> \
  --git-user-email alice@example.com
```

<a name="--git-user-name"></a>

### `gitUserName`

更新コミットにだけ適用する名前（`user.name`）です。省略すると Git が通常使う名前を使用します。リポジトリの Git 設定は変更しません。

|項目|値|
|---|---|
|CLI 引数|`--git-user-name`|
|型|string|
|必須|❌|

設定ファイルでの指定例です。

```json
{
  "gitUserName": "alice"
}
```

CLI での指定例です。

```sh
npx npm-update-package \
  --github-token <github-token> \
  --git-user-name alice
```

<a name="--ignore-deps"></a>

### `ignoreDeps`

更新対象から除外するパッケージ名を大文字・小文字を区別して完全一致で指定します。既定値は `[]` です。glob や正規表現による除外には [`packageRules.enabled`](#packagerulesenabled) を使います。

|項目|値|
|---|---|
|CLI 引数|`--ignore-deps`|
|型|string[]|
|必須|❌|

設定ファイルでの指定例です。

```json
{
  "ignoreDeps": ["@types/jest", "jest"]
}
```

CLI での指定例です。

```sh
npx npm-update-package \
  --github-token <github-token> \
  --ignore-deps @types/jest jest
```

<a name="--labels"></a>

### `labels`

新しいプルリクエストに付けるラベルです。指定したリストで既定値を置き換えます。他のラベルと一緒に `npm-update-package` も付けたい場合は、リストに含めてください。リストに含まれる `npm-update-package` がリポジトリにない場合は自動で作成します。

ラベルの存在確認や作成に失敗した場合も、警告を出して処理を続け、各プルリクエストの作成後に指定されたラベルの付与を試みます。

ラベルを付けない場合は、設定ファイルで `"labels": []` を指定するか、CLI で `--labels` を値なしで指定します。

|項目|値|
|---|---|
|CLI 引数|`--labels`|
|型|string[]|
|必須|❌|
|既定値|`["npm-update-package"]`|

設定ファイルでの指定例です。

```json
{
  "labels": ["bot", "dependencies"]
}
```

CLI での指定例です。

```sh
npx npm-update-package \
  --github-token <github-token> \
  --labels bot dependencies
```

<a name="--log-level"></a>

### `logLevel`

出力するログのレベルです。

|項目|値|
|---|---|
|CLI 引数|`--log-level`|
|型|string|
|必須|❌|
|既定値|`info`|

指定できる値は次のとおりです。

|値|説明|
|---|---|
|`off`|ログ出力を無効にする。|
|`fatal`|致命的エラーを出力する。|
|`error`|致命的エラーとエラーを出力する。|
|`warn`|致命的エラー、エラー、警告を出力する。|
|`info`|致命的エラー、エラー、警告、情報を出力する。|
|`debug`|致命的エラー、エラー、警告、情報、デバッグログを出力する。|
|`trace`|致命的エラー、エラー、警告、情報、デバッグログ、トレースログを出力する。|

設定ファイルでの指定例です。

```json
{
  "logLevel": "debug"
}
```

CLI での指定例です。

```sh
npx npm-update-package \
  --github-token <github-token> \
  --log-level debug
```

<a name="--node-version-source"></a>

### `nodeVersionSource`

[@types/node](#aligntypes) の同期が有効なときに参照する Node.js のバージョン指定を選びます。CLI では `--node-version-source` を使います。

|設定値|参照先|
|---|---|
|`engines`（既定値）|`package.json` の `engines.node` が許容する最低バージョン|
|`volta`|`package.json` の `volta.node`|
|`nvmrc`|プロジェクトの `.nvmrc`|
|`node-version`|プロジェクトの `.node-version`|

指定した参照先だけを読みます。ファイルや項目がなければ通常どおり更新します。`lts/*` など解釈できない値や、`*`、`<24` など下限のない範囲の場合は、警告を出して `@types/node` の更新だけを見送ります。

設定ファイルでの指定例です。

```json
{
  "nodeVersionSource": "nvmrc"
}
```

CLI での指定例です。

```sh
npx npm-update-package \
  --github-token "$GITHUB_TOKEN" \
  --node-version-source nvmrc
```

<a name="--outdated-pr-strategy"></a>

### `outdatedPrStrategy`

古い更新先を示すプルリクエストがすでにある場合の動作を指定します。

|項目|値|
|---|---|
|CLI 引数|`--outdated-pr-strategy`|
|型|string|
|必須|❌|
|既定値|`replace`|

指定できる値は次のとおりです。

|値|説明|
|---|---|
|`keep`|既存のプルリクエストを残し、新しいプルリクエストを作成する。|
|`replace`|既存のプルリクエストを新しいプルリクエストに置き換える。|
|`skip`|同じ依存関係のプルリクエストが開いている間は、新規作成を見送る。|

既存の更新 PR は、ブランチ名と PR 本文のメタデータで識別します。同じリポジトリ内のブランチで、依存パッケージまたはグループの情報から生成した名前と一致するものが対象です。ハッシュ付きの名前も照合します。ラベルを変更・削除しても追跡を続けます。フォークからの PR やメタデータが欠落・破損した PR は対象外です。

更新先のバージョンごとに `npm-update-package/jsdom-31.1.0` のようなブランチを使います。同じバージョンへの更新 PR がすでに開いていれば、どの戦略でも更新をスキップします。別の更新が同じブランチ名を使っている場合は、ハッシュ付きの名前を試します。

`replace` では、新しいプルリクエストを開いてから、同じ依存関係の古いプルリクエストを閉じます。新規作成に失敗した場合は、古いプルリクエストが開いたままになります。

`skip` では、既存のプルリクエストがマージまたはクローズされた後に、次回以降の実行で新しい更新を提案できます。

設定ファイルでの指定例です。

```json
{
  "outdatedPrStrategy": "keep"
}
```

CLI での指定例です。

```sh
npx npm-update-package \
  --github-token <github-token> \
  --outdated-pr-strategy keep
```

<a name="--package-rules"></a>

### `packageRules`

パッケージごとに更新の有効・無効、型定義との同期、更新先のバージョン制限、プルリクエストのグループ化を設定できます。

|項目|値|
|---|---|
|CLI 引数|`--package-rules`|
|型|パッケージルールの配列|
|必須|❌|

各ルールには `matchPackageNames` と、`enabled`、`alignTypes`、`allowedVersions`、`groupName` のうち少なくとも1つが必要です。

|キー|型|役割|
|---|---|---|
|[`matchPackageNames`](#packagerulesmatchpackagenames)|1件以上の文字列の配列|ルールを適用するパッケージを指定します。|
|[`enabled`](#packagerulesenabled)|boolean|更新を有効にするかどうかを指定します。|
|[`alignTypes`](#packagerulesaligntypes)|boolean|型定義のバージョンを本体に合わせるかどうかを指定します。|
|[`allowedVersions`](#packagerulesallowedversions)|文字列 / `null`|対象パッケージの更新先のバージョンを制限します。|
|[`groupName`](#packagerulesgroupname)|空でない文字列 / `null`|同じプルリクエストにまとめる更新のグループ名。|

同じパッケージに複数のルールが一致した場合は、`allowedVersions` と `groupName` のそれぞれについて、最後に指定したルールの値を使います。

現在より新しく、`allowedVersions` を満たす安定版のうち、最も新しいバージョンを選びます。npm で非推奨とされているバージョンは候補から除外します。npm の `min-release-age` に正の値が設定されている場合は、公開から指定された期間が経過していないバージョンも候補から除外します。

`ignoreDeps` の対象や、条件を満たす更新先がないパッケージはスキップします。ロックファイルに記録済みのバージョンを下げる更新はスキップします。`package.json` は通常の範囲表記で更新し、ロックファイルには選んだバージョンを記録します。

設定ファイルでの指定例です。

```json
{
  "packageRules": [
    {
      "matchPackageNames": ["jest", "@jest/types"],
      "allowedVersions": "^30",
      "groupName": "Jest"
    },
    {
      "matchPackageNames": ["typescript"],
      "allowedVersions": ">=5.4.0 <5.5.0"
    },
    {
      "matchPackageNames": ["@typescript-eslint/eslint-plugin", "@typescript-eslint/parser"],
      "groupName": "TypeScript ESLint"
    }
  ]
}
```

最初のルールは Jest と型定義をまとめ、両方の更新先を 30 系に制限します。TypeScript はバージョン制限だけを指定し、TypeScript ESLint は更新のグループ化だけを指定しています。

`--package-rules` は省略できます。指定する場合は、ルールの JSON 配列を渡してください。CLI のルールは設定ファイルのルールの後ろに追加されます。次の指定では、この実行に限り TypeScript の制限を単一バージョンに変更します。

```sh
npx npm-update-package \
  --github-token <github-token> \
  --package-rules='[{"matchPackageNames":["typescript"],"allowedVersions":"5.4.5"}]'
```

#### `packageRules.matchPackageNames`

|書き方|例|対象|
|---|---|---|
|名前の完全一致|`["typescript"]`|`typescript` という名前のパッケージ。|
|glob|`["@types/*"]`|`@types` スコープのパッケージ。|
|正規表現|`["/^eslint-(plugin\|config)-/"]`|`eslint-plugin-` または `eslint-config-` で始まる名前。|
|除外|`["@types/*", "!@types/node"]`|`@types/node` を除く `@types` スコープのパッケージ。|
|全パッケージ|`["*"]`|すべてのパッケージ。`*` と `**` はそれぞれ単独で指定します。|

名前と glob は大文字と小文字を区別しません。正規表現は RE2 構文で、大文字と小文字を区別する場合は `/pattern/`、区別しない場合は `/pattern/i` と書きます。名前、glob、正規表現の先頭に `!` を付けると、一致する名前を除外します。対象に含めるパターンのいずれかに一致し、どの除外パターンにも一致しない名前が対象です。除外パターンだけを指定した場合は、除外される名前以外のすべてのパッケージが対象になります。

#### `packageRules.enabled`

既定では更新が有効です。一致したルールのうち最後に `enabled` を指定したルールの値を使います。`ignoreDeps` で除外したパッケージは `enabled: true` でも更新されません。次の例では `@types/node` を除くすべての `@types` パッケージを更新対象から外します。

```json
{
  "packageRules": [
    { "matchPackageNames": ["@types/*"], "enabled": false },
    { "matchPackageNames": ["@types/node"], "enabled": true }
  ]
}
```

#### `packageRules.alignTypes`

本体と型定義のどちらかに一致するルールのうち、最後に `alignTypes` を指定したルールの値をペア全体に適用します。`@scope/foo` と `@types/scope__foo` も同様です。指定がなければトップレベルの [`alignTypes`](#aligntypes) を引き継ぎます。全体で無効にして、特定のペアだけ `true` で有効にすることもできます。更新対象の依存の種類と `ignoreDeps` の指定は引き続き適用されます。

`@types/node` には、その名前に一致するルールのうち最後に `alignTypes` を指定したものを適用します。次の例では `@types/node` だけ同期を無効にします。

```json
{
  "packageRules": [
    { "matchPackageNames": ["@types/node"], "alignTypes": false }
  ]
}
```

次の例では、`express` だけを指定して、`@types/express` との同期を無効にします。更新先のバージョンはパッケージごとに選び、両方に更新がある場合は別々のプルリクエストを作成します。

```json
{
  "packageRules": [
    { "matchPackageNames": ["express"], "alignTypes": false }
  ]
}
```

更新先を個別に選び、両方の更新を1つのプルリクエストにまとめるには、同じルールに両方のパッケージ名と `groupName` を指定します。

```json
{
  "packageRules": [
    {
      "matchPackageNames": ["express", "@types/express"],
      "alignTypes": false,
      "groupName": "Express"
    }
  ]
}
```

#### `packageRules.allowedVersions`

`allowedVersions` に `null` を指定すると先行ルールの制約を解除します。省略すると先行ルールの指定を引き継ぎます。`@types/node` の同期が有効な場合、`null` で自動制限に戻ります。`"*"` は明示的な制約として扱います。

|書き方|例|許可するバージョン|
|---|---|---|
|単一バージョン|`"5.4.5"`|`5.4.5` のみ。|
|SemVer の範囲|`">=5.4.0 <5.5.0"`|`5.4.0` 以上、`5.5.0` 未満。|
|SemVer の範囲|`"^22.0.0"`|メジャーバージョン `22` の互換更新。|
|正規表現|`"/^5[.]4[.]/"`|`5.4.` で始まるバージョン。|
|否定の正規表現|`"!/^5[.]5[.]/"`|`5.5.x` 系以外のバージョン。|

#### `packageRules.groupName`

`groupName` に `null` を指定すると、一致したパッケージについて先行ルールのグループ指定を解除します。省略すると先行ルールの指定を引き継ぎます。すべてのルールを適用した後に両方のグループ名が未指定なら、[`alignTypes`](#aligntypes) による自動グループ化が適用されます。

グループ名の前後の空白は取り除きます。空白だけの名前は指定できません。

同じ `groupName` を持つパッケージのうち、更新候補があるものを1つのコミットとプルリクエストにまとめます。更新が1件でもグループのブランチ名を使います。ブランチ名は `npm-update-package/grouped-npm-dependencies` のようにグループ名から作ります。その名前がすでに使われている場合は、更新内容のハッシュを末尾に付けます。

`outdatedPrStrategy` が `skip` の場合、グループ内の更新対象に既存の更新 PR が1件でもあれば、グループ全体をスキップします。`replace` の場合は、新しい PR に全更新対象が含まれる既存の PR を閉じます。

<a name="--pr-body-github-host"></a>

### `prBodyGithubHost`

プルリクエスト本文の GitHub リンクに使うホスト名です。

|項目|値|
|---|---|
|CLI 引数|`--pr-body-github-host`|
|型|string|
|必須|❌|
|既定値|`togithub.com`|

設定ファイルでの指定例です。

```json
{
  "prBodyGithubHost": "github.example"
}
```

CLI での指定例です。

```sh
npx npm-update-package \
  --github-token <github-token> \
  --pr-body-github-host "github.example"
```

<a name="--pr-body-notes"></a>

### `prBodyNotes`

プルリクエスト本文に追記する内容です。

|項目|値|
|---|---|
|CLI 引数|`--pr-body-notes`|
|型|string|
|必須|❌|

設定ファイルでの指定例です。

```json
{
  "prBodyNotes": "**:warning: Please see diff and release notes before merging.**"
}
```

CLI での指定例です。

```sh
npx npm-update-package \
  --github-token <github-token> \
  --pr-body-notes "**:warning: Please see diff and release notes before merging.**"
```

<a name="--reviewers"></a>

### `reviewers`

レビューを依頼するユーザー名です。

|項目|値|
|---|---|
|CLI 引数|`--reviewers`|
|型|string[]|
|必須|❌|

設定ファイルでの指定例です。

```json
{
  "reviewers": ["alice", "bob"]
}
```

CLI での指定例です。

```sh
npx npm-update-package \
  --github-token <github-token> \
  --reviewers alice bob
```

<a name="--reviewers-sample-size"></a>

### `reviewersSampleSize`

[`reviewers`](#reviewers) で指定した候補からランダムに選ぶレビュアーの人数です。ユーザー名の先頭の `@` を1つ取り除き、大文字と小文字を区別して空文字列と重複を除いてから選びます。人数を省略すると、残った全員を最初に出現した順に選びます。

|項目|値|
|---|---|
|CLI 引数|`--reviewers-sample-size`|
|型|number|
|必須|❌|

設定ファイルでの指定例です。

```json
{
  "reviewers": ["alice", "bob"],
  "reviewersSampleSize": 1
}
```

CLI での指定例です。

```sh
npx npm-update-package \
  --github-token <github-token> \
  --reviewers alice bob \
  --reviewers-sample-size 1
```

## 🔑 GitHub トークン

npm-update-package の実行には GitHub トークンが必要です。

利用できるトークンと、それぞれに必要な権限は次のとおりです。

- [GitHub Actions](https://docs.github.com/en/actions/security-guides/automatic-token-authentication)
- [GitHub App](https://docs.github.com/en/developers/apps/building-github-apps/authenticating-with-github-apps)（推奨）
  - Contents は読み取りと書き込み
  - Metadata は読み取り専用
  - Pull requests は読み取りと書き込み
- [個人アクセストークン](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/creating-a-personal-access-token)
  - `repo` スコープ

トークンごとの違いは次のとおりです。

||GitHub Actions|GitHub App|個人アクセストークン|
|---|---|---|---|
|トークンの所有者|GitHub|組織またはユーザー|ユーザー|
|プルリクエストの作成者|`github-actions`|アプリ|ユーザー|
|別のワークフローの起動|-|✓|✓|

以下の理由から、GitHub App の利用を推奨します。

- GitHub Actions のトークンを使うと、作成したプルリクエストから別のワークフローが起動しません。
- 個人アクセストークンは個人アカウントに依存します。
- 個人アクセストークンを使うと、トークンを発行したユーザーがプルリクエストの作成者になります。

### `--github-token`

トークンは CLI 引数 `--github-token <github-token>` で渡します。

|項目|値|
|---|---|
|型|string|
|必須|✅|


## 🤖 GitHub Actions で実行する

### GitHub Actions のトークンを使う

```yaml
name: npm-update-package
on:
  schedule:
    - cron: '0 0 * * *'
jobs:
  npm-update-package:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - uses: actions/setup-node@v2
      - run: |
          npx npm-update-package \
            --github-token $GITHUB_TOKEN \
            --git-user-name $GIT_USER_NAME \
            --git-user-email $GIT_USER_EMAIL
        env:
          GIT_USER_EMAIL: 41898282+github-actions[bot]@users.noreply.github.com
          GIT_USER_NAME: github-actions[bot]
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

### GitHub App のトークンを使う

```yaml
name: npm-update-package
on:
  schedule:
    - cron: '0 0 * * *'
jobs:
  npm-update-package:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - uses: actions/setup-node@v2
      - name: Generate token
        id: generate_token
        uses: tibdex/github-app-token@v1
        with:
          app_id: ${{ secrets.APP_ID }}
          private_key: ${{ secrets.PRIVATE_KEY }}
      - run: |
          npx npm-update-package \
            --github-token $GITHUB_TOKEN \
            --git-user-name $GIT_USER_NAME \
            --git-user-email $GIT_USER_EMAIL
        env:
          # TODO: Replace with your GitHub App's email
          GIT_USER_EMAIL: 97396142+npm-update-package[bot]@users.noreply.github.com
          # TODO: Replace with your GitHub App's user name
          GIT_USER_NAME: npm-update-package[bot]
          GITHUB_TOKEN: ${{ steps.generate_token.outputs.token }}
```

### 個人アクセストークンを使う

```yaml
name: npm-update-package
on:
  schedule:
    - cron: '0 0 * * *'
jobs:
  npm-update-package:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - uses: actions/setup-node@v2
      - run: |
          npx npm-update-package \
            --github-token $GITHUB_TOKEN \
            --git-user-name $GIT_USER_NAME \
            --git-user-email $GIT_USER_EMAIL
        env:
          # TODO: Replace with your email
          GIT_USER_EMAIL: 97961304+npm-update-package-bot@users.noreply.github.com
          # TODO: Replace with your name
          GIT_USER_NAME: npm-update-package-bot
          GITHUB_TOKEN: ${{ secrets.PERSONAL_ACCESS_TOKEN }}
```

## 🙋 よくある質問

### npm-update-package はどんなときに使えますか？

Renovate を利用できない環境でも、npm パッケージの更新を自動化できます。

### プルリクエストで競合が発生したらどうすればよいですか？

手動での解消が難しい場合は、プルリクエストを閉じて npm-update-package を再実行してください。

<a name="-コントリビューション"></a>

## 🧑‍💻 コントリビューション

開発時のチェック、内部の処理フロー、リリース手順は [CONTRIBUTING.ja.md](CONTRIBUTING.ja.md) を参照してください。
