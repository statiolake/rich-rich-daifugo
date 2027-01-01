# Rich Rich Daifugo

すべてのローカルルールを共存させた、カオスな大富豪です。ブラウザだけで動きます。

- 公開先: https://statiolake.github.io/rich-rich-daifugo/
- ルール一覧: [RULES.md](RULES.md)

## 遊び方

### ひとりで遊ぶ

プレイヤー名を入れてゲームを始めると、CPU と対戦できます。

### 友達と対戦する

WebRTC でブラウザ同士を直接つなぎます。接続に必要なコードは、チャットなどで送り合ってください。

1. ホストがオファーコードを発行し、ゲストに送る
2. ゲストがオファーコードを貼り付け、表示されたアンサーコードをホストに送り返す
3. ホストがアンサーコードを貼り付けると接続が完了する

ゲストが複数いるときは、1 人ずつ別のオファーコードを発行します。

コードには接続用の IP アドレスが含まれるので、公開の場には貼らないでください。中継サーバー (TURN) は使わないため、ネットワークの環境によっては接続できないことがあります。

## 開発

```sh
npm ci
npm run dev      # 開発サーバー
npm test         # テスト
npm run build    # 型チェックと本番ビルド (dist/)
npm run preview  # 本番ビルドの確認
npm run train:cpu  # CPU の重みを自己対戦で学習し直す (約 10 分)
```

[効果の種類](src/core/rules/effects/EffectDefinitions.ts)を増減したときや、[CPU が見る特徴](src/core/cpu/AnswerFeatures.ts)を変えたときは、重みが合わなくなるので学習し直してください。テストが知らせます。

## 公開

`main` に push すると、[GitHub Actions](.github/workflows/deploy.yml) がビルドして GitHub Pages に公開します。

初回だけ、リポジトリの Settings → Pages → Build and deployment で、Source を「GitHub Actions」にしてください。
