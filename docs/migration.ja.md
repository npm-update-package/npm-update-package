[English](migration.md) | **日本語**

# 移行ガイド

複数のメジャーバージョンを飛ばす場合は、現在のバージョンから順に該当する節をお読みください。Node.js は移行先の要件を満たすバージョンを使用します。途中のバージョンを一つずつインストールせずに、必要な変更をまとめて適用できます。

<a name="v8"></a>

## v7 から v8 への移行

### Node.js と CI の設定を確認する

npm-update-package を実行する環境で `node --version` を確認してください。対応する Node.js は 22.x の 22.22.2 以降、24.x の 24.15.0 以降、または 26.x です。ローカルのバージョン指定ファイルや CI でバージョンを固定している場合は更新してください。これは CLI の実行要件です。更新対象のプロジェクトでは別のバージョンの Node.js をサポートできます。

### 設定ファイルと CLI 引数を更新する

`npm-update-package.config.*`、package.json のスクリプト、CI ワークフローを確認してください。旧名を使うとエラーになります。認証には引き続き `--github-token` を使います。

| v7 の設定 | v8 の設定 | v7 の CLI 引数 | v8 の CLI 引数 |
| --- | --- | --- | --- |
| `ignorePackages` | `ignoreDeps` | `--ignore-packages` | `--ignore-deps` |
| `fetchReleaseNotes` | `fetchChangeLogs` | `--fetch-release-notes` | `--fetch-change-logs` |

- **除外する依存関係**　`ignoreDeps` は大文字と小文字を区別してパッケージ名を完全一致で判定します。カンマや空白で区切っていた名前は個別に指定してください。glob や正規表現は [パッケージルール](../README.ja.md#packagerulesenabled) に移し、`enabled: false` を指定します。glob は大文字と小文字を区別せず、正規表現には RE2 の構文を使うため、対象を再確認してください。`ignoreDeps` による除外はすべてのルールに優先します。
- **リリースへのリンク**　真偽値はそのまま使えます。v8.0.0 は現在のバージョンより後で更新先までの GitHub Release があればリンクを掲載します。現在のバージョンは除外し、`CHANGELOG.md` は取得しません。

次の設定と CLI 引数は値も含めて削除してください。

| 設定 | CLI 引数 | v8 の動作 |
| --- | --- | --- |
| `additionalLabels` | `--additional-labels` | 既定のラベルに追加する設定は廃止されました。ラベルを指定するには、新設の `labels` を使います。 |
| `prTitle` | `--pr-title` | PR タイトルを自動生成します。タイトルに特定の接頭辞を要求する場合は、チェックを見直してください。 |
| `commitMessage` | `--commit-message` | コミットメッセージを自動生成します。`chore(deps):` など特定の接頭辞を要求する場合は、チェックを見直してください。 |
| `fetchInterval` | `--fetch-interval` | 同じパッケージのリリースを確認する間隔は 1 秒に固定されます。 |
| `prBodyGithubHost` | `--pr-body-github-host` | GitHub の比較ページとリリースへのリンクに `redirect.github.com` を使います。 |

#### PR に付けるラベルを指定する

v7 の `additionalLabels` は既定の `npm-update-package` にラベルを追加していました。v8 の `labels`（`--labels`）では、付けるラベルをすべて指定します。

- v7 の `"additionalLabels": ["dependencies"]` と同じ結果にするには、`"labels": ["npm-update-package", "dependencies"]` を指定してください。
- 既定のラベルだけを付ける場合は `labels` を省略します。
- ラベルを付けない場合は `"labels": []` を指定するか、CLI で `--labels` を値なしで渡します。

### 設定値を更新する

| v7 の `outdatedPrStrategy` | v8 の `outdatedPrStrategy` | 動作 |
| --- | --- | --- |
| `create` | `keep` | 新しい PR を作成しても古い PR を残します。 |
| `recreate`（既定） | `replace`（既定） | 新しい PR で更新内容をすべてカバーできる古い PR を閉じます。 |
| `skip` | `skip` | 追跡中の PR があれば更新をスキップします。 |

`--outdated-pr-strategy` にも同じ新しい値を使います。既定値を使っていた場合は変更不要です。

- **更新対象の依存関係**　`dependencyTypes` または `--dependency-types` から `bundledDependencies` を削除し、`dependencies`、`devDependencies`、`peerDependencies`、`optionalDependencies` のうち一つ以上を選びます。設定を省略すると 4 種類すべてが対象です。v7 で `[]` を指定していた場合は、従来と同じ対象にするために `dependencies`、`devDependencies`、`optionalDependencies` を明示してください。package.json 自体のバンドル設定はそのまま残します。
- **パッケージルール**　`matchPackageNames` で `*` または `**` を使う場合は単独で指定します。TypeScript 以外をすべて対象にするには `["**", "!typescript"]` を `["!typescript"]` に変更してください。`groupName` は前後の空白が取り除かれます。空白だけで区別していたグループは名前を変更してください。

### パッケージルールに例外を設ける

広い範囲に適用したルールに、後続のルールで例外を設けられます。たとえば、`@types/*` を `enabled: false` で除外した後に、`@types/node` だけを `enabled: true` で更新対象に戻せます。`ignoreDeps` に指定したパッケージは対象に戻せません。

`groupName` と `allowedVersions` は、省略すると前の指定を引き継ぎ、`null` を指定すると解除します。次の例では、`@example/*` を SDK グループにまとめて更新先を v2 系に制限し、`@example/cli` だけを両方の指定から外します。

```json
{
  "packageRules": [
    { "matchPackageNames": ["@example/*"], "groupName": "SDK", "allowedVersions": "^2" },
    { "matchPackageNames": ["@example/cli"], "groupName": null, "allowedVersions": null }
  ]
}
```

### 型定義のバージョンを揃えるか決める

[`alignTypes`](../README.ja.md#aligntypes) の既定値は `true` です。本体と対応する `@types` パッケージのメジャーとマイナーを揃えます。パッチは異なっても構いません。対応するバージョンが公開されるまで更新が保留されることがあります。両方が SemVer 形式で指定されていて更新対象であり、同じグループに属しているか、どちらもグループ指定がない場合に適用されます。グループ指定がなければ本体の名前で自動的にまとめます。片方の更新だけでバージョンが揃う場合、PR ではそのパッケージだけを更新します。

`@types/node` は既定でプロジェクトの `engines.node` が許容する最低バージョンに合わせます。たとえば `>=22` なら 22.0.x が対象です。指定がなければ通常どおり更新します。`*` など下限のない範囲を指定すると、警告を出して `@types/node` の更新だけをスキップします。該当するルールで `allowedVersions` を明示すると、その制約が優先されます。

[`nodeVersionSource`](../README.ja.md#nodeversionsource) は既定の `engines` のほか、`volta`、`nvmrc`、`node-version` を選べます。たとえば `--node-version-source nvmrc` で `.nvmrc` を参照すると、`22` なら 22.x、`22.12.0` なら 22.12.x が対象です。`allowedVersions: null` で以前の制約を解除すると、自動調整が有効な場合は選択した参照元が再び使われます。

v7 と同様に個別にバージョンを選ぶには `"alignTypes": false` または `--align-types false` を指定します。特定の組み合わせだけ無効にするには、どちらか一方に一致するルールに `alignTypes: false` を指定してください。逆に、全体で無効にし、特定の組み合わせだけ `alignTypes: true` で有効にできます。両方のパッケージ名を照合し、最後に `alignTypes` を指定したルールを採用します。

### 移行例

既定のラベルを残し、特定のパッケージとスコープを除外し、型定義を個別に更新する例です。既存のパッケージルールがある場合は除外ルールを追加し、順序を確認してください。一致したルールのうち、最後に `enabled` を指定したものが優先されます。

**v7** — `npm-update-package.config.json`

```json
{
  "ignorePackages": ["typescript", "@example/*"],
  "additionalLabels": ["dependencies"],
  "fetchReleaseNotes": false,
  "outdatedPrStrategy": "recreate",
  "fetchInterval": 1000
}
```

**v8** — `npm-update-package.config.json`

```json
{
  "ignoreDeps": ["typescript"],
  "packageRules": [
    { "matchPackageNames": ["@example/*"], "enabled": false }
  ],
  "labels": ["npm-update-package", "dependencies"],
  "fetchChangeLogs": false,
  "outdatedPrStrategy": "replace",
  "alignTypes": false
}
```

設定ファイルがないプロジェクトで同じ設定を使う場合の v8 のコマンドです。実行するとブランチのプッシュや PR の作成・置き換えが行われることがあります。

```sh
npx npm-update-package@8 \
  --github-token "$GITHUB_TOKEN" \
  --ignore-deps typescript \
  --package-rules '[{"matchPackageNames":["@example/*"],"enabled":false}]' \
  --labels npm-update-package dependencies \
  --fetch-change-logs false \
  --outdated-pr-strategy replace \
  --align-types false
```

### 更新候補の選び方を確認する

- npm の `min-release-age` を設定している場合、最新版が公開直後でも、条件を満たす更新候補のうち最も新しいバージョンを選びます。たとえば `min-release-age=7` で 1.0.0 を使用中の場合、昨日公開された 1.1.0 を見送り、15 日前に公開された 1.0.1 に更新できます。
- バージョン制約や型定義の調整で更新先を選ぶ際、`package.json` のワイルドカードを維持したまま PR に具体的なバージョンを表示します。たとえば 6.3.x から 6.8.6 に更新すると、`package.json` には `6.8.x` と記載されます。

### 初回実行前に自動化への影響を確認する

- PR タイトルやコミットメッセージを解析する場合は、単独のメジャー更新では `Update dependency react to v19` のようにメジャー番号だけが表示される点に注意してください。複数の更新をまとめる場合はグループ名を使い、更新先が異なるとバージョンが省略されることがあります。
- 作成済みの PR を確認してください。同じリポジトリ内の自動生成されたブランチ名と PR 本文のメタデータで追跡します。ラベルを外しても追跡は続きます。PR 本文を自動編集する場合は、GitHub の「Important」アラートに続くメタデータを残してください。`replace` を使う前に、マージ先のブランチを変更した PR を確認してください。
- PR 本文からメモやリンクを読み取る場合は、該当箇所が省略される場合も考慮してください。[本文が 50,000 文字を超える場合](../README.ja.md#fetchchangelogs)は、追跡用のメタデータを残して本文を短縮することがあります。
- 実行ログ末尾の集計を解析するスクリプトを更新してください。グループ内のパッケージも含めて、パッケージごとに 1 行の表で結果を表示します。
- `gitUserName` と `gitUserEmail` は npm-update-package が作成するコミットだけに適用されます。後続のステップで必要な Git の名義は別途設定してください。
- ラベル、担当者、レビュアーが設定されていない場合は警告を確認してください。これらの設定に失敗しても後続の更新を続けます。既存の PR では次回実行時も再試行しないため、必要に応じて手動で設定してください。抽選前に重複するログイン名を取り除きます。

<a name="v7"></a>

## v6 から v7 への移行

CLI の実行には Node.js 22.x、24.x、26.x のいずれかを使います。CI が Node.js 20 の場合は実行環境を更新するか、更新できるまで `npm-update-package` を `6.1.1` に固定してください。v8 に直接移行する場合は [v8 の最低バージョン](#v8) を確認してください。

v7 では `semver.diff` を使って更新の種類を判定します。判定結果が `major`、`minor`、`patch` のいずれにも該当しない更新はスキップします。

[v7.0.0 のリリースノート](https://github.com/npm-update-package/npm-update-package/releases/tag/v7.0.0)

<a name="v6"></a>

## v5 から v6 への移行

CLI が対応するパッケージマネージャーは npm のみになりました。`npm` を指定していた場合も、スクリプトや CI ワークフローから `--package-manager` とその値を削除してください。読み書きできる `package-lock.json` があるディレクトリで実行します。

Yarn を使っていた場合は、先にプロジェクトと CI を npm に移行してください。`npm install --package-lock-only` でロックファイルを生成し、内容を確認してコミットしたら、`npm ci` とテストで動作を確認します。Yarn のロックファイルだけでは実行できません。Yarn を使い続ける必要がある場合は v5 を使用してください。

更新対象を限定している場合は `--dependency-types` を確認してください。v6 では、更新の確認時と `package.json` への書き込み時の両方に指定が適用されます。

[v6.0.0 のリリースノート](https://github.com/npm-update-package/npm-update-package/releases/tag/v6.0.0)

<a name="v5"></a>

## v4 から v5 への移行

CLI オプションの変更は不要です。Node.js の要件は引き続き `>=20` ですが、CI のテスト対象は 22、24、26 です。テスト対象のバージョンを推奨します。インストールスクリプトと公開手順の変更は、ソースリポジトリで作業する開発者向けです。手順は [CONTRIBUTING](https://github.com/npm-update-package/npm-update-package/blob/v5.0.0/CONTRIBUTING.ja.md) にまとまり、[日本語版 README](https://github.com/npm-update-package/npm-update-package/blob/v5.0.0/README.ja.md) も追加されました。

[v5.0.0 のリリースノート](https://github.com/npm-update-package/npm-update-package/releases/tag/v5.0.0)

<a name="v4"></a>

## v3 から v4 への移行

ローカルと CI で CLI を実行するには Node.js 20 以上が必要です。v4 で Node.js 22 が CI のテスト対象に加わりました。スクリプトや CI ワークフローの `--fetch-sleep-time` を `--fetch-interval` に変更し、ミリ秒単位の値は引き継ぎます。たとえば `--fetch-sleep-time 2000` は `--fetch-interval 2000` になります。v8 に直接移行する場合は引数とその値を削除してください。

パッケージが ES モジュールに移行しました。内部の JavaScript ファイルを直接呼び出している場合は、`npm-update-package` コマンドに切り替えてください。

[v4.0.0 のリリースノート](https://github.com/npm-update-package/npm-update-package/releases/tag/v4.0.0)

<a name="v3"></a>

## v2 から v3 への移行

ローカルと CI で CLI を実行するには Node.js 18 以上が必要です。CLI 引数の変更は不要です。

[v3.0.0 のリリースノート](https://github.com/npm-update-package/npm-update-package/releases/tag/v3.0.0)

<a name="v2"></a>

## v1 から v2 への移行

ローカルと CI で CLI を実行するには Node.js 16 以上が必要です。v2 で Node.js 20 が CI のテスト対象に加わりました。CLI 引数の変更は不要です。

[v2.0.0 のリリースノート](https://github.com/npm-update-package/npm-update-package/releases/tag/v2.0.0)

<a name="v1"></a>

## v0 から v1 への移行

v1.0.0 は npm での公開が取り消されたため、npm からインストールできる最初の v1 は v1.0.1 です。CLI コマンドと Node.js の要件（`>=14`）は v0.59.0 と同じです。

`dist/src/bin.js` を直接呼び出すスクリプトは `npm-update-package` コマンドに切り替えてください。エントリーポイントが `dist/src/bin/npm-update-package.js` に移動しました。

[v1.0.1 のリリースノート](https://github.com/npm-update-package/npm-update-package/releases/tag/v1.0.1)
