# about-ogatomo

[ogtm.dev](https://ogtm.dev) — 小川 智也（Tomoya Ogawa）のポートフォリオサイト。

## 概要

- **Vite 8** + **Tailwind CSS v3** による静的サイト
- プロフィールや制作物などは `src/data/*.yaml` で管理し、HTML をビルド時に生成
- 日英対応（`src/i18n/`）。ページ内の言語切替はリロードなし
- `main` への push で GitHub Actions がテストとビルドを実行。Cloudflare Workers Builds が `dist/` をビルドし、Workers Static Assets で配信

## 開発

Node.js 20.19 以上の20系、または 22.12 以上を使用します。CI は Node.js 24 です。

画像原本の読み取り権限がある場合は、初回にサイトと同じ親ディレクトリに画像リポジトリを取得します。以下はサイトのルートで実行してください。

```bash
gh repo clone ogatomo21/about-ogatomo-images ../about-ogatomo-images
npm ci
npm run dev      # http://localhost:8080
npm run build    # dist/ に静的成果物を出力
npm run ci       # テスト + 本番ビルド + 成果物検査
npm run preview  # ビルド結果の確認
```

### 画像の更新

原本は非公開の `../about-ogatomo-images/images/` で管理します。作品とイベントの画像は `works/` に置き、サイト側の YAML にファイル名を記載します。ヘッダーは `header.jpg`、OGP は `profile-ogp.png` です。サイトの `public/images/` には置かないでください。

`npm run dev` と `npm run build` は、使用する画像のコピーから EXIF・XMP・IPTC を除去し、向きを補正して `.tmp/public/images/` に出力します。配信 URL は従来どおり `/images/...` です。原本を更新したら画像リポジトリの main に先に反映し、サイトを再ビルドしてください。画像だけの変更ではサイトのビルドは始まりません。

GitHub Actions の main と Cloudflare Workers Builds では、画像リポジトリの main を SSH で取得します。各サービスのビルド用シークレット `IMAGES_SSH_KEY_B64` に、画像専用の読み取り専用 Deploy Key の秘密鍵を Base64 で登録します。Worker の実行時変数や `VITE_` 変数には入れないでください。

PR では秘密鍵を使わず代替画像で検査します。原本へのアクセス権限がない場合も、以下の手順で同じ検査を実行できます。代替画像を使った `dist/` は公開しないでください。

```bash
npm ci
npm run images:prepare -- --fixtures
npm run ci:prepared
```

### コンテンツの更新

| 内容 | 編集先 |
|------|--------|
| プロフィールの構造化データ | `src/data/person.yaml` |
| 制作物 | `src/data/works.yaml` |
| リンク | `src/data/links.yaml` |
| スキル | `src/data/skills.yaml` |
| 経歴 | `src/data/career.yaml` |
| イベント・受賞 | `src/data/events.yaml` |
| UI 文言（日英） | `src/i18n/ja.json` / `en.json` |
| レイアウト | `src/index.html` |
| スタイル | `src/css/main.css` / Tailwind クラス |

変更後は `npm run test` と `npm run build`（または `dev`）で反映を確認してください。

## ライセンス

MIT — Tomoya Ogawa

詳細なエージェント向けドキュメントは [AGENTS.md](./AGENTS.md) を参照。

## 短縮リンク・管理画面

公開ドメインは `https://ogtm.dev`。静的ページを優先してPages Functionsで短縮リンクを解決します。管理画面は非公開リポジトリ `ogatomo21/about-ogatomo-admin` へ分離。運用手順は非公開の管理リポジトリで管理します。
