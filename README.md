# sushiki（数式）

Shiki で書いた記号計算ライブラリです。有理数のまま式を展開し、微分や積分、方程式の求解、多項式の恒等式の証明ができます。

## 使ってみる

[Shiki 0.14.3](https://github.com/ks250206/shiki-lang/releases/tag/v0.14.3) をインストールし、このリポジトリで次のコマンドを実行してください。

```sh
shiki run examples/guide
shiki test
shiki prove src/bounds.shiki
shiki prove src/coefficient_laws.shiki
shiki prove src/linear_bounds.shiki --proof-terms --trust checked
```

```shiki
import sushiki as s

fn main() effects { Console } {
  let x = s.symbol("x")
  let a = s.pow(x + 1, 3)
  let b = s.parse("x^3 + 3*x^2 + 3*x + 1").unwrap()
  println(s.show(s.expand(a).unwrap()))
  println(s.show(s.diff(a, "x").unwrap()))
  let p = s.prove_equal(a, b)
  println(p.verdict)
  for line in p.steps { println(line) }
  assert s.check(a, b, s.Given.Real, p)

  let g = s.Goal { kind: "eq", lhs: s.parse("(x^2-1)/(x^2+x)").unwrap(), rhs: s.parse("(x-1)/x").unwrap(), .. }
  let result = s.prove(g, 64).unwrap()
  assert result.verdict == s.Verdict.Conditional
  let data = s.save_proof(result).unwrap()
  assert s.verify(g, s.load_proof(data).unwrap()) == s.Status.Valid
  println(result.conditions.join(", "))
}
```

## 日本語公式ガイド

[ブラウザで試す](https://ks250206.github.io/sushiki/#play) · [導入と SymPy 対応表](https://ks250206.github.io/sushiki/#start) · [証明と反例](https://ks250206.github.io/sushiki/#proof) · [API 一覧](https://ks250206.github.io/sushiki/#api)

既存の Shiki プロジェクトに追加する場合は次を実行してください。

```sh
shiki add sushiki --git https://github.com/ks250206/sushiki.git --tag v0.3.0
shiki lock
```

## v0.3.0 の主な機能

| 分野 | 対応内容 |
| --- | --- |
| 数式 | 整数・有理数・有限小数、四則演算子、同時代入、F64 評価、LaTeX 表示 |
| 代数 | 疎な多変数多項式、商と余り、元の分母を保つ約分、単純極の部分分数分解、有理根・二次因子の分解 |
| 求解 | 方程式の実数解、Sturm 列による実根の分離と重複度、符号表、二分法 |
| 解析 | 高階・偏微分、基本的な積分と区間の特異点検査、左右極限、無限遠、64 次までの有理数係数の局所級数、定数係数の一次 ODE、収束条件付き片側ラプラス変換 |
| 線形代数 | 行列式、逆行列、連立方程式、階数、簡約行階段形、特性多項式、実固有値、勾配・発散・回転 |
| 証明 | 複数の仮定、条件付き恒等式、平方完成・符号表、有限和の帰納法、望遠和、厳密な反例、JSON 証明記録の再検査 |

### v0.3 で多項式の答えを検査する

[導関数・原始関数・商と余りの検査](https://ks250206.github.io/sushiki/#polynomial-proofs)を追加しました。対象は有理数係数の一変数多項式です。導関数と原始関数は各次数の係数を比較します。除算は等式と余りの次数を検査します。

```shiki
let f = s.parse("x^3+2").unwrap()
let d = s.symbol("x") - 1
let (u, r) = s.div_rem(f, d, "x").unwrap()
assert s.prove_division(f, d, u, r, "x").verdict == s.Verdict.Proved
let df = s.diff(f, "x").unwrap()
assert s.prove_derivative(f, df, "x").verdict == s.Verdict.Proved
assert s.prove_primitive(df, f + 7, "x").verdict == s.Verdict.Proved
```

v0.2 の証明記録の形式を維持しています。`Goal` に省略可能な `divisor` と `remainder` が加わりました。除算の命題は `division_goal` で作れます。

### 約分しても元の定義域を維持する

`(x^2-1)/(x^2+x)` は `(x-1)/x` に約分できます。元の定義域からは 0 と −1 が除かれます。元の式が 2 に等しい方程式を解くと、候補の −1 は分母を 0 にするため解から除外されます。[Playground](https://ks250206.github.io/sushiki/#play) の「条件付き約分」で仮定を変更してみてください。

### 証明記録を扱う

`prove` の結果は Proved、Disproved、Conditional、Unknown の 4 種類です。`verify` は記録を命題と照合し、記録に指定された規則を検査します。Valid でも結論が反例や条件付きの場合があります。命題の成立には Proved も確認してください。近似値は証明に使いません。

### v0.1 からの移行

`cancel` は部分約分にも対応し、`solve_set` は解なし、全域と除外条件、明示解、実根の分離区間を区別します。従来の主要な関数名を維持しています。Given の網羅的な match、Proof の構築や保存形式に依存している場合は変更が必要です。v0.1 の記録は再生成してください。

実行時に Python は不要です。計算量や厳密数のサイズには上限があります。実根分離は 32 次までで、因数分解や記号積分が一般の式に対応するわけではありません。[適用範囲と制限](https://ks250206.github.io/sushiki/#limits)を参照してください。

## 検証

Linux x86_64、Shiki 0.14.3、C コンパイラ、Python 3、Node.js 24、npm、Git を用意します。

```sh
python3 -m pip install sympy==1.14.0 z3-solver==4.15.4.0 wasmtime==51.0.0
bash scripts/verify.sh
bash scripts/guide.sh
ulimit -s 65536
python3 scripts/targets.py
python3 -m http.server 4131 --directory docs
```

- 単体テスト、[akashi](https://github.com/ks250206/akashi) の 1,000 試行、SymPy との 336 件の比較、ガイドのコード例、JavaScript 版のベンチマークを実行します。
- インタープリター、JavaScript、Native、Wasm で利用例を実行し、証明の保存と再検査を含む出力を照合します。
- Shiki の形式検証は8関数を対象にしています。次数加算・参照先・商の次数の3関数は checked、格子点と有界整数による係数計算の5関数は Z3 を信頼する設定です。範囲外の有理数演算と検査器全体は形式検証の対象外です。

## ライセンス

[MIT](LICENSE)
