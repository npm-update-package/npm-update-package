[English](README.md) | **日本語**

[![npm version](https://badge.fury.io/js/npm-update-package.svg)](https://badge.fury.io/js/npm-update-package)
[![build](https://github.com/npm-update-package/npm-update-package/actions/workflows/build.yml/badge.svg)](https://github.com/npm-update-package/npm-update-package/actions/workflows/build.yml)
[![lint](https://github.com/npm-update-package/npm-update-package/actions/workflows/lint.yml/badge.svg)](https://github.com/npm-update-package/npm-update-package/actions/workflows/lint.yml)
[![test](https://github.com/npm-update-package/npm-update-package/actions/workflows/test.yml/badge.svg)](https://github.com/npm-update-package/npm-update-package/actions/workflows/test.yml)
[![Codecov coverage](https://codecov.io/gh/npm-update-package/npm-update-package/branch/master/graph/badge.svg)](https://app.codecov.io/gh/npm-update-package/npm-update-package/branch/master)

# npm-update-package

🔄 npm パッケージを更新するプルリクエストを作成する CLI ツールです。

## 🔖 目次

<!-- START doctoc generated TOC please keep comment here to allow auto update -->
<!-- DON'T EDIT THIS SECTION, INSTEAD RE-RUN doctoc TO UPDATE -->

- [✅ 動作要件](#-%E5%8B%95%E4%BD%9C%E8%A6%81%E4%BB%B6)
- [🌐 対応プラットフォーム](#-%E5%AF%BE%E5%BF%9C%E3%83%97%E3%83%A9%E3%83%83%E3%83%88%E3%83%95%E3%82%A9%E3%83%BC%E3%83%A0)
- [📖 使い方](#-%E4%BD%BF%E3%81%84%E6%96%B9)
- [📄 設定ファイル](#-%E8%A8%AD%E5%AE%9A%E3%83%95%E3%82%A1%E3%82%A4%E3%83%AB)
  - [設定例](#%E8%A8%AD%E5%AE%9A%E4%BE%8B)
- [⚙️ オプション](#-%E3%82%AA%E3%83%97%E3%82%B7%E3%83%A7%E3%83%B3)
  - [`--additional-labels`](#--additional-labels)
  - [`--assignees`](#--assignees)
  - [`--assignees-sample-size`](#--assignees-sample-size)
  - [`--commit-message`](#--commit-message)
  - [`--dependency-types`](#--dependency-types)
  - [`--draft-pr`](#--draft-pr)
  - [`--fetch-interval`](#--fetch-interval)
  - [`--fetch-release-notes`](#--fetch-release-notes)
  - [`--git-user-email`](#--git-user-email)
  - [`--git-user-name`](#--git-user-name)
  - [`--github-token`](#--github-token)
  - [`--ignore-packages`](#--ignore-packages)
  - [`--log-level`](#--log-level)
  - [`--outdated-pr-strategy`](#--outdated-pr-strategy)
  - [`--pr-body-github-host`](#--pr-body-github-host)
  - [`--pr-body-notes`](#--pr-body-notes)
  - [`--pr-title`](#--pr-title)
  - [`--reviewers`](#--reviewers)
  - [`--reviewers-sample-size`](#--reviewers-sample-size)
- [🔑 GitHub トークン](#-github-%E3%83%88%E3%83%BC%E3%82%AF%E3%83%B3)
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

- Node.js 22、24、26 のいずれか（CI で検証済み）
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

## 📄 設定ファイル

更新対象の `package.json` と同じディレクトリに `npm-update-package.config` で始まるファイルを1つ置き、そのディレクトリで CLI を実行します。次の拡張子に対応しています。

| 形式 | 拡張子 |
|---|---|
| TypeScript | `.ts`、`.mts`、`.cts` |
| JavaScript | `.js`、`.mjs`、`.cjs` |
| JSON | `.json` |
| JSONC | `.jsonc` |
| JSON5 | `.json5` |
| YAML | `.yaml`、`.yml` |
| TOML | `.toml` |

各設定キーに対応する CLI 引数や指定できる値は [オプション](#-オプション) を参照してください。明示した CLI 引数、設定ファイル、既定値の順で優先し、配列は項目ごと上書きします。GitHub トークンは `--github-token` で渡します。

### 設定例

`npm-update-package` を開発依存に追加すると、TypeScript の設定例でエディターの型補完を使えます。

**`npm-update-package.config.ts` または `npm-update-package.config.mts`**

```ts
import type { Config } from 'npm-update-package'

const config: Config = {
  logLevel: 'info',
  ignorePackages: ['@npm-update-package/example']
}

export default config
```

**`npm-update-package.config.cts`**

```ts
import type { Config } from 'npm-update-package'

const config: Config = {
  logLevel: 'info',
  ignorePackages: ['@npm-update-package/example']
}

export = config
```

**`npm-update-package.config.js` または `npm-update-package.config.mjs`**

`package.json` に `"type": "module"` がある場合は、`.js` でもこの書き方を使えます。

```js
export default {
  logLevel: 'info',
  ignorePackages: ['@npm-update-package/example']
}
```

**`npm-update-package.config.cjs`**

CommonJS プロジェクトでは、この例を `npm-update-package.config.js` としても使えます。

```js
module.exports = {
  logLevel: 'info',
  ignorePackages: ['@npm-update-package/example']
}
```

**`npm-update-package.config.json`**

```json
{
  "logLevel": "info",
  "ignorePackages": ["@npm-update-package/example"]
}
```

**`npm-update-package.config.jsonc`**

```jsonc
{
  "logLevel": "info",
  // サンプルパッケージは現在のバージョンを維持します。
  "ignorePackages": ["@npm-update-package/example"],
}
```

**`npm-update-package.config.json5`**

```json5
{
  logLevel: 'info',
  ignorePackages: ['@npm-update-package/example'],
}
```

**`npm-update-package.config.yaml` または `npm-update-package.config.yml`**

```yaml
logLevel: info
ignorePackages:
  - '@npm-update-package/example'
```

**`npm-update-package.config.toml`**

```toml
logLevel = "info"
ignorePackages = ["@npm-update-package/example"]
```

## ⚙️ オプション

各項目に CLI 引数と、対応する設定ファイルのキーを記載しています。

一部のオプションには、`{{packageName}}`（HTML エスケープあり）や `{{{packageName}}}`（HTML エスケープなし）のように変数を埋め込めます。

### `--additional-labels`

プルリクエストに `npm-update-package` とあわせて付けるラベルです。

|項目|値|
|---|---|
|設定キー|`additionalLabels`|
|型|string[]|
|必須|❌|

実行例を以下に示します。

```sh
npx npm-update-package \
  --github-token <github-token> \
  --additional-labels bot dependencies
```

### `--assignees`

プルリクエストの担当者に指定するユーザー名です。

|項目|値|
|---|---|
|設定キー|`assignees`|
|型|string[]|
|必須|❌|

実行例を以下に示します。

```sh
npx npm-update-package \
  --github-token <github-token> \
  --assignees alice bob
```

### `--assignees-sample-size`

`--assignees` で指定した候補から選ぶ担当者の人数です。

|項目|値|
|---|---|
|設定キー|`assigneesSampleSize`|
|型|number|
|必須|❌|

実行例を以下に示します。

```sh
npx npm-update-package \
  --github-token <github-token> \
  --assignees alice bob \
  --assignees-sample-size 1
```

### `--commit-message`

コミットメッセージのテンプレートです。

|項目|値|
|---|---|
|設定キー|`commitMessage`|
|型|string|
|必須|❌|
|既定値|`chore(deps): {{{level}}} update {{{packageName}}} to v{{{newVersion}}}`|

使用できる変数は次のとおりです。

|変数|説明|
|---|---|
|`currentVersion`|現在のパッケージバージョン|
|`newVersion`|更新先のパッケージバージョン|
|`packageName`|パッケージ名|
|`level`|セマンティックバージョニングの更新区分（`major` / `minor` / `patch`）|
|`dependencyType`|依存関係の種類（`dependencies` / `devDependencies` / `peerDependencies` / `bundledDependencies` / `optionalDependencies`）|

実行例を以下に示します。

```sh
npx npm-update-package \
  --github-token <github-token> \
  --commit-message "chore({{{dependencyType}}}): {{{level}}} update {{{packageName}}} from {{{currentVersion}}} to v{{{newVersion}}}"
```

### `--dependency-types`

更新対象にする依存関係の種類です。

|項目|値|
|---|---|
|設定キー|`dependencyTypes`|
|型|string[]|
|必須|❌|
|既定値|`dependencies`, `devDependencies`, `peerDependencies`, `bundledDependencies`, `optionalDependencies`|

指定できる値は次のとおりです。

|値|説明|
|---|---|
|`dependencies`|実行時の依存関係|
|`devDependencies`|開発時の依存関係|
|`peerDependencies`|利用側に提供を求める依存関係|
|`bundledDependencies`|パッケージに同梱する依存関係|
|`optionalDependencies`|任意の依存関係|

実行例を以下に示します。

```sh
npx npm-update-package \
  --github-token <github-token> \
  --dependency-types dependencies devDependencies
```

### `--draft-pr`

プルリクエストをドラフトで作成するかどうかを指定します。

|項目|値|
|---|---|
|設定キー|`draftPr`|
|型|boolean|
|必須|❌|
|既定値|`false`|

実行例を以下に示します。

```sh
npx npm-update-package \
  --github-token <github-token> \
  --draft-pr true
```

### `--fetch-interval`

取得処理の間隔をミリ秒で指定します。

|項目|値|
|---|---|
|設定キー|`fetchInterval`|
|型|number|
|必須|❌|
|既定値|`1000`|

実行例を以下に示します。

```sh
npx npm-update-package \
  --github-token <github-token> \
  --fetch-interval 2000
```

### `--fetch-release-notes`

リリースノートを取得するかどうかを指定します。

|項目|値|
|---|---|
|設定キー|`fetchReleaseNotes`|
|型|boolean|
|必須|❌|
|既定値|`true`|

実行例を以下に示します。

```sh
npx npm-update-package \
  --github-token <github-token> \
  --fetch-release-notes false
```

### `--git-user-email`

Git のユーザー設定に使うメールアドレスです。

|項目|値|
|---|---|
|設定キー|`gitUserEmail`|
|型|string|
|必須|❌|

実行例を以下に示します。

```sh
npx npm-update-package \
  --github-token <github-token> \
  --git-user-email alice@example.com
```

### `--git-user-name`

Git のユーザー設定に使う名前です。

|項目|値|
|---|---|
|設定キー|`gitUserName`|
|型|string|
|必須|❌|

実行例を以下に示します。

```sh
npx npm-update-package \
  --github-token <github-token> \
  --git-user-name alice
```

### `--github-token`

認証に使用する [GitHub トークン](#-github-トークン)です。

|項目|値|
|---|---|
|設定キー|CLI のみ|
|型|string|
|必須|✅|

### `--ignore-packages`

更新対象から除外するパッケージ名です。

|項目|値|
|---|---|
|設定キー|`ignorePackages`|
|型|string[]|
|必須|❌|

実行例を以下に示します。

```sh
npx npm-update-package \
  --github-token <github-token> \
  --ignore-packages @types/jest jest
```

### `--log-level`

出力するログのレベルです。

|項目|値|
|---|---|
|設定キー|`logLevel`|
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

実行例を以下に示します。

```sh
npx npm-update-package \
  --github-token <github-token> \
  --log-level debug
```

### `--outdated-pr-strategy`

古い更新先を示すプルリクエストがすでにある場合の動作を指定します。

|項目|値|
|---|---|
|設定キー|`outdatedPrStrategy`|
|型|string|
|必須|❌|
|既定値|`recreate`|

指定できる値は次のとおりです。

|値|説明|
|---|---|
|`create`|新しいプルリクエストを作成する。|
|`recreate`|古いプルリクエストを閉じて、新しいプルリクエストを作成する。|
|`skip`|プルリクエストの作成をスキップする。|

実行例を以下に示します。

```sh
npx npm-update-package \
  --github-token <github-token> \
  --outdated-pr-strategy create
```

### `--pr-body-github-host`

プルリクエスト本文の GitHub リンクに使うホスト名です。

|項目|値|
|---|---|
|設定キー|`prBodyGithubHost`|
|型|string|
|必須|❌|
|既定値|`togithub.com`|

実行例を以下に示します。

```sh
npx npm-update-package \
  --github-token <github-token> \
  --pr-body-github-host "github.example"
```

### `--pr-body-notes`

プルリクエスト本文に追記する内容です。

|項目|値|
|---|---|
|設定キー|`prBodyNotes`|
|型|string|
|必須|❌|

実行例を以下に示します。

```sh
npx npm-update-package \
  --github-token <github-token> \
  --pr-body-notes "**:warning: Please see diff and release notes before merging.**"
```

### `--pr-title`

プルリクエストのタイトルのテンプレートです。

|項目|値|
|---|---|
|設定キー|`prTitle`|
|型|string|
|必須|❌|
|既定値|`chore(deps): {{{level}}} update {{{packageName}}} to v{{{newVersion}}}`|

使用できる変数は次のとおりです。

|変数|説明|
|---|---|
|`currentVersion`|現在のパッケージバージョン|
|`newVersion`|更新先のパッケージバージョン|
|`packageName`|パッケージ名|
|`level`|セマンティックバージョニングの更新区分（`major` / `minor` / `patch`）|
|`dependencyType`|依存関係の種類（`dependencies` / `devDependencies` / `peerDependencies` / `bundledDependencies` / `optionalDependencies`）|

実行例を以下に示します。

```sh
npx npm-update-package \
  --github-token <github-token> \
  --pr-title "chore({{{dependencyType}}}): {{{level}}} update {{{packageName}}} from {{{currentVersion}}} to v{{{newVersion}}}"
```

### `--reviewers`

レビューを依頼するユーザー名です。

|項目|値|
|---|---|
|設定キー|`reviewers`|
|型|string[]|
|必須|❌|

実行例を以下に示します。

```sh
npx npm-update-package \
  --github-token <github-token> \
  --reviewers alice bob
```

### `--reviewers-sample-size`

`--reviewers` で指定した候補から選ぶレビュアーの人数です。

|項目|値|
|---|---|
|設定キー|`reviewersSampleSize`|
|型|number|
|必須|❌|

実行例を以下に示します。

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
