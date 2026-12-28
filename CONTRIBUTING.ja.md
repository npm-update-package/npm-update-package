[English](CONTRIBUTING.md) | **日本語**

# コントリビューションガイド

## 開発方法

開発には `.nvmrc` で指定した Node.js を使用します。初回に `corepack enable npm` を実行すると、その Node.js 環境の `npm` と `npx` が Corepack 経由で起動し、このリポジトリでは `package.json` の `packageManager` で指定した npm が使われます。

ロックファイルに従って依存関係をインストールし、lint、テスト、ビルドを実行します。

```sh
npm install --global corepack@0.37.0 --ignore-scripts
corepack enable npm
npm --version
npm ci
npm run release:check
```

CLI とテストの型を確認するには `npm run typecheck` を実行します。

## 🧱 アーキテクチャ

npm-update-package の処理の流れは次のとおりです。

```mermaid
flowchart TD
    start(["開始"]) --> options["CLI オプションを解析する"]
    options --> check["依存パッケージの更新を確認する"]
    check --> updates{"更新できるパッケージがあるか"}
    updates -->|いいえ| current["すべて最新であると表示する"]
    current --> finish(["終了"])
    updates -->|はい| remote["Git のリモート URL を取得して解析する"]
    remote --> valid{"リポジトリの URL は有効か"}
    valid -->|いいえ| abort(["エラーで終了"])
    valid -->|はい| state["リポジトリ、ブランチ、プルリクエストを取得する"]
    state --> setup["更新用ラベルを用意し、パッケージマネージャーを選択する"]
    setup --> nextPackage{"処理するパッケージが残っているか"}
    nextPackage -->|いいえ| results["作成・スキップ・失敗の結果を表示する"]
    results --> finish
    nextPackage -->|はい| branch{"更新用ブランチがリモートに存在するか"}
    branch -->|はい| skip["スキップとして記録する"]
    branch -->|いいえ| older{"skip 戦略で、古いプルリクエストがあるか"}
    older -->|はい| skip
    skip --> nextPackage
    older -->|いいえ| local["一時的なローカルブランチを作成する"]
    local --> update["パッケージとロックファイルを更新する"]
    update --> updated{"更新に成功したか"}
    updated -->|いいえ| failed["更新失敗として記録する"]
    failed --> cleanup["ファイルを復元し、元のブランチへ戻って一時ブランチを削除する"]
    updated -->|はい| push["指定された名義をコミット時だけ適用し、変更をプッシュする"]
    push --> pr["プルリクエストを作成する"]
    pr --> replace{"replace 戦略か"}
    replace -->|はい| close["古いプルリクエストを閉じる"]
    close --> cleanup
    replace -->|いいえ| cleanup
    cleanup --> nextPackage
```

### パッケージルールの照合

パッケージルールのパターンは Renovate の仕様に合わせます。パッケージ名の glob には `minimatch` を `dot: true` と `nocase: true` で使います。`matchPackageNames` と `allowedVersions` の RE2 構文には `re2js` を使います。JavaScript 実装なので、ネイティブビルド用の依存は不要です。[Renovate のパターン照合](https://docs.renovatebot.com/string-pattern-matching/)

代替ライブラリを検討する際は、受理されるパターンと照合結果を確認します。テストでは、大文字・小文字を区別しない glob、ブレースによる範囲指定、除外、RE2 が受理しない構文を扱っています。

### 除外パターンの照合

通常の更新、バージョン制約のある更新、型定義の同期は[共通の除外判定](src/options/compilePackageExclusions.ts)を使います。`ignoreDeps` の完全一致を優先し、それ以外は最後に一致した `enabled` の指定で判定します。npm-check-updates には判定関数を渡します。

## 新しいバージョンをリリースする

メジャーリリースでは、リリース用のプルリクエストを作成する前に、移行ガイドの[英語版](docs/migration.md)と[日本語版](docs/migration.ja.md)を同じプルリクエストで更新し、`master` にマージします。最新の移行手順を先頭に追加します。両言語で同じアンカー（例 `<a name="v8"></a>`）を使い、実行環境の要件、設定や CLI 引数の変更、既定の動作の変更、移行前後の例を記載してください。

### リリース用のプルリクエストを準備する

`master` を最新の状態に更新し、リリース用のブランチを作成します。

```sh
git switch master
git pull --ff-only
git switch -c release
```

今回の変更内容に応じて、次のコマンドから一つを選びます。[セマンティック バージョニング](https://semver.org/lang/ja/)

- `npm version major`
- `npm version minor`
- `npm version patch`

リリース用のブランチをプッシュしてプルリクエストを作成し、`master` にマージします。

```sh
git push --set-upstream origin release
```

### npm パッケージと GitHub Release を公開する

プルリクエストをマージしたら、`master` を更新します。ロックファイルに従って依存関係をインストールし、公開前のチェックを実行してから npm に公開します。

```sh
git switch master
git pull --ff-only
corepack enable npm
npm --version
npm ci
npm run release:check
npm publish
```

公開したバージョンの GitHub Release を作成し、リリースノートを自動生成します。[GitHub Release の作成](https://github.com/npm-update-package/npm-update-package/releases/new)・[リリースノートの自動生成](https://docs.github.com/en/repositories/releasing-projects-on-github/automatically-generated-release-notes)

メジャーリリースでは、自動生成したリリースノートの冒頭に両言語の移行手順へのリンクを追加してください。次の例の `v8` はリリース対象のメジャーバージョンに置き換えます。

```md
[Migration guide for v8](https://github.com/npm-update-package/npm-update-package/blob/master/docs/migration.md#v8) · [v8 への移行ガイド](https://github.com/npm-update-package/npm-update-package/blob/master/docs/migration.ja.md#v8)
```
