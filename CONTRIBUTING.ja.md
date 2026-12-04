[English](CONTRIBUTING.md) | **日本語**

# コントリビューションガイド

## 開発方法

ロックファイルに従って依存関係をインストールし、lint、テスト、ビルドを実行します。

```sh
npm ci
npm run release:check
```

## 🧱 アーキテクチャ

npm-update-package の処理の流れは次のとおりです。

[![npm-update-package の処理フロー](https://www.plantuml.com/plantuml/png/hLH1Rjim4Bpp5NEpV31oboyf0ZGeK211Wpw0aTOM4OfaoMNTzFNLHfHQebPxoSKcTuSxdE7Ojubrv3nQzRPGv-XpW0lZ8OTUCns2xbxqcLJxoHassfgV11_OU9UE1JrgurHxJmoVMGxrAAScY38dD1-iNKlGaP33WVr1i7lmG0xDAwMz0iZrYcmYDCxlrRGp9wNQZyJTW4YZPy9prAuRP7QfXsmj8dtBb7XX_AoVoQBtbE0yWtwOn3KLshj8cWbMeCU_M2l5zuRHUNSovqNqGv7wM6GzHjzHIZugTHcC9JIbCtEdFKnQgQ-E-3q140bV_fJxRob0kXYnel7BpFZ4SLgSN-T-fqLTzwPuhgm658RZKlqQPCBoNiSQN9czzkIgtwj1XJ1IeSIxSzvPdsXDN1s2_ryilPYm-21cFroTWzwxtPRbst8s1MrBshuli2QpxETybjNyyAf65OHyprcJJ4ii2qAj3U1cjvrbx6vK-pJu2oAbRCNO-gJyz0LKLQ_yVHICkfq-ycX_0G00)](https://www.plantuml.com/plantuml/uml/hLH1Rjim4Bpp5NEpV31oboyf0ZGeK211Wpw0aTOM4OfaoMNTzFNLHfHQebPxoSKcTuSxdE7Ojubrv3nQzRPGv-XpW0lZ8OTUCns2xbxqcLJxoHassfgV11_OU9UE1JrgurHxJmoVMGxrAAScY38dD1-iNKlGaP33WVr1i7lmG0xDAwMz0iZrYcmYDCxlrRGp9wNQZyJTW4YZPy9prAuRP7QfXsmj8dtBb7XX_AoVoQBtbE0yWtwOn3KLshj8cWbMeCU_M2l5zuRHUNSovqNqGv7wM6GzHjzHIZugTHcC9JIbCtEdFKnQgQ-E-3q140bV_fJxRob0kXYnel7BpFZ4SLgSN-T-fqLTzwPuhgm658RZKlqQPCBoNiSQN9czzkIgtwj1XJ1IeSIxSzvPdsXDN1s2_ryilPYm-21cFroTWzwxtPRbst8s1MrBshuli2QpxETybjNyyAf65OHyprcJJ4ii2qAj3U1cjvrbx6vK-pJu2oAbRCNO-gJyz0LKLQ_yVHICkfq-ycX_0G00)

## 新しいバージョンをリリースする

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
npm ci
npm run release:check
npm publish
```

公開したバージョンの GitHub Release を作成し、リリースノートを自動生成します。[GitHub Release の作成](https://github.com/npm-update-package/npm-update-package/releases/new)・[リリースノートの自動生成](https://docs.github.com/en/repositories/releasing-projects-on-github/automatically-generated-release-notes)
