# Harmonia

数学・物理・天文の現象を、**決定的なシミュレーション**で再現し、**インタラクティブな図譜 HTML** として開くためのハーネスです。

見た目がそれらしい絵では通しません。標本は数式・パラメータ・シード・段階的な読み・描画定義を一つのレシピに閉じ込め、`check --json` が保存則、対称性、数値誤差、発散を検証します。失敗したときは、どの式のどのパラメータが原因かを `Fix:` で返します。

元の構想は [mathematical-phenomena-atlas](https://github.com/kt3k/ideas/blob/main/mathematical-phenomena-atlas.md) です。印刷用のプレートに加えて、知らない人でも操作しながら法則へ近づけることを、このリポジトリの主出力にしています。設計の詳細は [docs/design.md](docs/design.md) にあります。

## プレート

| Plate | 標本 | 見ること |
| --- | --- | --- |
| I | 黄金角の葉序 | 開度 π(3−√5) と r = c√n。斜列は隣り合うフィボナッチ数 |
| II | フーリエ級数とギブズ現象 | 奇数次の部分和。不連続の過衝は (2/π)Si(π) に残り、項を増やしても消えない |
| III | 閉じた軌道と共鳴 | 逆二乗則だけで Runge–Lenz ベクトルが保存し軌道が閉じる。3:2 では σ = 2λ₁−3λ₂ が停留する |

## 使い方

Node.js 22 以降。

```bash
npm install
npm test
npm run build
npm run serve
```

ブラウザで <http://127.0.0.1:4173> を開きます。ビルド結果は自己完結した静的ファイルなので、`dist/index.html` を直接開いても動きます。

各プレートは景（ステージ）で進みます。景には問い、平易な説明、折りたたんだ手がかりと式、その景で触る少数のパラメータ、注目する数値があります。プリセットは、法則が成り立つ点と、わざと外した点を行き来するためのものです。パラメータが既定から離れると、標箋が「試行中の変種」に変わります。

## コマンド

```bash
npx tsx src/cli.ts check --json
npx tsx src/cli.ts check phyllotaxis --json
npx tsx src/cli.ts check phyllotaxis --set angleDeg=90 --json
npx tsx src/cli.ts check resonance --set integrator=1 --json
npx tsx src/cli.ts build --out dist
npx tsx src/cli.ts verify --json
npx tsx src/cli.ts list
```

`check` は終了コード 0 が pass、1 が検定の失敗です。失敗したレポートには `fixes` が入り、各要素は `Fix:` で始まります。

```json
{
  "ok": false,
  "results": [
    {
      "specimen": "phyllotaxis",
      "fixes": [
        "Fix: angleDeg を (3−√5)×180 ≈ 137.507764 にしてください。…"
      ]
    }
  ]
}
```

`build` は既定パラメータの検定が通った標本だけを図譜に入れます。索引のサムネイル SVG は、ブラウザ用キャンバスと同じシーングラフから描いています。

## 開発

```bash
npm run typecheck
npm test
```

標本を足す手順は [docs/design.md](docs/design.md) の「標本を追加する」にあります。シミュレーションは `Math.random` も時計も使わず、同じパラメータとシードから同じ状態を返します。

## ライセンス

[MIT](LICENSE)
