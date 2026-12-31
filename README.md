# sushiki（数式）

Shiki で書いた記号計算ライブラリです。有理数のまま式を展開し、微分や積分、方程式の求解、多項式の恒等式の証明ができます。

## 使ってみる

[Shiki 0.14.3](https://github.com/ks250206/shiki-lang/releases/tag/v0.14.3) をインストールし、このリポジトリで次のコマンドを実行してください。

```sh
shiki run examples/guide
shiki test
shiki prove src/bounds.shiki
```

```shiki
import sushiki as s

fn main() effects { Console } {
  let a = s.parse("(x + 1)^3").unwrap()
  let b = s.parse("x^3 + 3*x^2 + 3*x + 1").unwrap()
  println(s.show(s.expand(a).unwrap()))
  println(s.show(s.diff(a, "x").unwrap()))
  let p = s.prove_equal(a, b)
  println(p.verdict)
  for line in p.steps { println(line) }
  assert s.check(a, b, s.Given.Real, p)
}
```

## 日本語公式ガイド

[ブラウザで試す](https://ks250206.github.io/sushiki/#play) · [導入と SymPy 対応表](https://ks250206.github.io/sushiki/#start) · [証明と反例](https://ks250206.github.io/sushiki/#proof) · [API 一覧](https://ks250206.github.io/sushiki/#api)

既存の Shiki プロジェクトに追加する場合は次を実行してください。

```sh
shiki add sushiki --git https://github.com/ks250206/sushiki.git --tag v0.1.0
shiki lock
```

## v0.1.0 の範囲

| 分野 | 対応内容 |
| --- | --- |
| 式 | 整数・有理数、文字列解析、代入、F64 評価、LaTeX 表示 |
| 代数 | 多変数多項式の展開、通分、割り切れる式の条件付き約分、一変数二次式までの実数解と因数分解、二分法 |
| 解析 | 偏微分、基本的な原始関数と定積分、有限点の極限、テイラー多項式、定数係数の一次 ODE、片側ラプラス変換 |
| 線形代数 | 記号行列の積、4 次までの行列式・逆行列・連立一次方程式、2 次の実固有値、勾配・発散・回転 |
| 証明 | 多項式恒等式、条件付き規則、反例、非負性、有限和の帰納法、等式の再検査と補題の連結 |

数式処理は Pure Shiki で実装しています。SymPy は比較テストでのみ使用します。判定は `Proved`、`Disproved`、`Conditional`、`Unknown` の 4 種類です。近似値は証明に使いません。多項式の係数比較を補間法で再検査するときは格子点 512 個までを扱います。条件や上限は[ガイド](https://ks250206.github.io/sushiki/#limits)を参照してください。

## 検証

Linux x86_64 で Shiki 0.14.3、Z3、Python 3 と SymPy 1.14.0、Node.js 24、npm、Git を用意して実行します。テスト用の [akashi](https://github.com/ks250206/akashi) は固定リビジョンを取得します。

```sh
bash scripts/verify.sh
bash scripts/guide.sh
python3 -m http.server 4131 --directory docs
```

`verify.sh` は単体テスト、格子点数の契約検証、性質検査、利用例、JavaScript 版と SymPy の比較、ベンチマークを実行します。形式検証は Z3 を信頼する設定での `next_grid` が対象です。`guide.sh` は API シグネチャと実行例を埋め込み、KaTeX を同梱します。公開用の生成物はコミットしません。

## ライセンス

[MIT](LICENSE)
