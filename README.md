# うんちキャッチャー

塀の上の動物たちが落とすうんちを、掃除人を左右に動かして拾う一人用の暇つぶしゲームです。

**▶ 遊ぶ: https://work-furukawa.github.io/unchi-catcher/**

| <img src="img/icon-pc.svg" width="72" alt=""> | <img src="img/icon-phone.svg" width="72" alt=""> |
|:---:|:---:|
| PC | スマホ |

PCでもスマホでも、ブラウザだけで遊べます。インストールは不要です。

## 遊び方

- 難易度を選ぶとすぐに始まります。難易度が上がるほど動物の列が増えます（easy 3 / normal 4 / hard 5 / super 7 / hell 10）
- 1個拾うと1点です。3回落とすとゲームオーバーです
- 時間がたつほど、落ちる速さと落とす頻度が上がります
- タイトル画面の「設定」で、キャラクター（8種）、動物（8種）、背景（3種）を変えられます。「おまかせ」にすると、遊ぶたびに変わります
- 難易度ごとの最高スコアは、遊んでいる端末のブラウザに保存されます

| 端末 | 移動 | 一時停止 |
|---|---|---|
| スマホ | 画面のどこでも指を左右にスライド | 右上のボタン |
| PC | ← → キー、またはマウス | Esc、P、または右上のボタン |

## 開発

```sh
npm install
npm run dev      # 開発用サーバー（スマホで確認するときは npm run dev -- --host）
npm test         # ルールなどの自動テスト
npm run test:e2e # ブラウザでの自動テスト（初回は npx playwright install chromium webkit が必要）
npm run build    # 公開用のファイルを dist/ に作成
```

`main` に取り込むと、GitHub Actions がテストを実行し、すべて通ったときだけ GitHub Pages に公開します（リポジトリの Settings > Pages で、Source を「GitHub Actions」にしておく必要があります）。

落ちる速さや頻度などの調整用の数値は、`src/config.ts` にまとめてあります。

キャラクター、動物、背景の絵は `src/art/`、選択肢の一覧は `src/look.ts` にあります。

- [アプリ仕様書](docs/superpowers/specs/2026-12-20-poo-sweeper-design.md)
- [着せ替えの仕様書](docs/superpowers/specs/2026-12-20-dress-up-design.md)
- [実装計画](docs/superpowers/plans/2026-12-20-poo-sweeper.md)
