# sushiki（数式）

Shiki で書いた記号計算ライブラリです。有理数のまま式を展開し、微分や積分、方程式の求解、多項式の恒等式の証明ができます。

## 使ってみる

[Shiki 0.15.2](https://github.com/ks250206/shiki-lang/releases/tag/v0.15.2) をインストールし、このリポジトリで次のコマンドを実行してください。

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
shiki add sushiki --git https://github.com/ks250206/sushiki.git --tag v0.9.0
shiki lock
```

## v0.9.0 の主な機能

| 分野 | 対応内容 |
| --- | --- |
| 集合・不等式 | 実数区間と有限集合、和・共通部分・差・補集合、根号を含む厳密な端点、1変数の不等式、整数・有理数・範囲の仮定による判定 |
| 命題論理 | 真理値表、充足可能性、含意の証明と反例、JSON 再検査 |
| 数式 | 整数・有理数・有限小数、四則演算子、同時代入、F64 評価、LaTeX の一部の入力と出力、Playground のグラフ表示 |
| 代数 | 疎な多変数多項式、商と余り、最大公約数・最小公倍数、重複因子の分解、元の分母を保つ約分、単純極の部分分数分解、有理根・二次因子の分解 |
| 複素数 | 実部・虚部の分離、共役、絶対値、一次式と二次式の複素根 |
| 特殊関数 | ガンマ関数、誤差関数・相補誤差関数、双曲線関数、ガウス関数の積分 |
| 求解 | 方程式の実数解、三角関数の周期解、多変数の非線形連立方程式、Sturm 列による実根の分離と重複度、符号表、二分法 |
| 条件分岐 | 1変数の有理式、分岐点の値と左右極限、定義域、区間別の定積分、等式の証明 |
| 解析 | 高階・偏微分、置換積分・部分積分と区間の特異点検査、有理数点での左右極限、無限遠、べき級数とローラン級数、定数係数の一次・二階線形微分方程式、収束条件付き片側ラプラス変換 |
| 線形代数 | 行列式、逆行列、連立方程式、階数、簡約行階段形、特性多項式、実固有値、固有ベクトル、対角化、LU 分解、勾配・発散・回転 |
| 証明 | 初等関数の偏微分と原始関数、固有対、複素恒等式、二階微分方程式の解と初期条件、多項式の偏微分・原始関数・定積分、補題の登録と自動適用、複数の仮定、条件付き恒等式、平方完成・符号表、有限和の帰納法、望遠和、厳密な反例、JSON 証明記録の再検査 |

### v0.9 条件分岐、補題を使った自動証明、積分と級数

[公式ガイド](https://ks250206.github.io/sushiki/#v09) · [Playground](https://ks250206.github.io/sushiki/#play)

~~~shiki
let f = s.parse("1/(x^2+1)").unwrap()
let r = s.integrate_domain(f, "x").unwrap()
assert r.value == s.atan(s.symbol("x"))
assert s.prove_primitive(f, r.value, "x").verdict == s.Verdict.Proved

let rows = "x < 0: -x; else: x"
let goal = s.piece_goal(rows, s.parse("abs(x)").unwrap(), "x", s.Given.Real)
let p = s.prove(goal, 128).unwrap()
assert p.verdict == s.Verdict.Proved
assert s.verify(goal, p) == s.Status.Valid
~~~

- `integrate_domain` は有理式の原始関数と元の定義域を返します。重複極、二次分母、指数関数と三角関数の積などに積分の範囲を広げました。
- `laurent` は有理数を中心とする負のべきを含む級数を計算します。分母の零点の次数 k と指定次数 n に対して n + 2k ≤ 64 が必要です。`limit_at` は有理数点の片側極限を求めます。
- `parse_piecewise` は最大32枝を先頭から判定します。条件や選ばれた式が未定義の点を定義域から除外します。
- `using_goal` と `prove_using` は検査済みの等式を左から右に適用します。最大16補題、8段、128式まで探索します。見つからなければ判定不能です。証明形式は sushiki/2 を維持し、Goal に省略可能な facts を追加しました。

### v0.8 初等関数の微分と固有対を検査する

[公式ガイド](https://ks250206.github.io/sushiki/#v08) · [Playground](https://ks250206.github.io/sushiki/#play)

~~~shiki
let f = s.parse("sin(x^2)").unwrap()
let d = s.parse("2*x*cos(x^2)").unwrap()
assert s.prove_derivative(f,d,"x").verdict == s.Verdict.Proved
let a = [[s.int(0),s.int(2)],[s.int(1),s.int(0)]]
let r = s.sqrt(s.int(2))
assert s.verify_eigenpair(a,r,[r,s.int(1)]).unwrap()
~~~

solve_periodic は sin・cos・tan の一次式の引数と特定の右辺について、整数パラメータを使った一般解を返します。solve_polys は定数係数の代入消去などで解ける最大8変数・16式の系に対応します。証明記録は sushiki/2 のままです。Goal を直接構築するときは末尾の .. で eigen を省略できます。

### v0.7 条件から結論を証明する

[ガイド](https://ks250206.github.io/sushiki/#v07) · [Playground](https://ks250206.github.io/sushiki/#play)

~~~shiki
let p = s.prove_implication("x>0 & x<1","x^2<x","x",s.Given.Real)
assert p.verdict == s.Verdict.Proved
let a = s.reduce_conditions("x^3 <= 2 & x != 0","x").unwrap()
assert s.show_set(a) == "(-inf, 0) | (0, root(-2;0;0;1#0)]"
~~~

高次の実根は多項式と実根番号で表します。Edge を網羅的に分岐する場合は Algebraic を追加してください。比較の符号と除外点、SAT の分岐を再検査できます。命題は最大32変数、分岐は2,048節点、真理値表は8変数までです。計算上限に達した証明は Unknown を返します。

### 整数上の証明を試す

[Playground](https://ks250206.github.io/sushiki/#play) の「整数での証明」で、仮定を「実数全体」に変えてみてください。`x*(x-1) >= 0` の反例は開区間 `(0, 1)` にあり、この中に整数はありません。

~~~shiki
let f = s.parse("x*(x-1)").unwrap()
let p = s.prove_relation(f,">=",s.int(0),"x",s.Given.Integer("x"))
assert p.verdict == s.Verdict.Proved
assert s.prove_logic("p & (p -> q)","q").verdict == s.Verdict.Proved
~~~

[公式ガイド](https://ks250206.github.io/sushiki/#v06) に解集合の操作や未定義点の例があります。比較は実数1変数の多項式や有理式、絶対値・平方根の一部に対応します。証明記録は sushiki/2 を維持します。`Given` を網羅的に分岐するコードには `Lower` と `Upper` を追加してください。

### 複素数・特殊関数・微分方程式を試す

[Playground](https://ks250206.github.io/sushiki/#play) の「二階微分方程式」で、解の欄を空にして実行すると、解を求めて初期条件と方程式を検査します。自分で求めた候補の検査や、解のグラフ表示もできます。

~~~shiki
let ivp = s.IVP { a:2, b:5, y0:1, dy0:-1 }
let y = s.ode_second(ivp,s.int(0),"x").unwrap()
assert y == s.parse("exp(-x)*cos(2*x)").unwrap()
assert s.prove_ode(ivp,s.int(0),y,"x").verdict == s.Verdict.Proved
~~~

- [二階微分方程式](https://ks250206.github.io/sushiki/#ode)は y″ + ay′ + by = f(x) の形で、整数の係数と原点の整数初期値、64次以下の有理数係数の多項式 f に対応します。
- [複素数](https://ks250206.github.io/sushiki/#complex)の計算では complex_parts と prove_complex が大文字の I を虚数単位として扱います。通常の実数計算では I も変数です。
- [特殊関数](https://ks250206.github.io/sushiki/#special)では gamma(5/2) を 3√π/4、exp(−x²) の原始関数を √π erf(x)/2 と表せます。グラフの近似値は証明には使いません。

### 変数を選んで積分を検査する

[多変数の証明ガイド](https://ks250206.github.io/sushiki/#multivariate)では、x で積分するときに y を定数として扱う例を紹介しています。原始関数に y³ を足しても、x で偏微分すれば消えるので正解です。

~~~shiki
let f = s.parse("x*y+1").unwrap()
let h = s.parse("x^2*y/2+x+y^3").unwrap()
assert s.prove_derivative(h,f,"x").verdict == s.Verdict.Proved
assert s.prove_primitive(f,h,"x").verdict == s.Verdict.Proved
let value = s.parse("2*y+2").unwrap()
assert s.prove_definite(f,"x",0,2,value).verdict == s.Verdict.Proved
~~~

微分・原始関数では多項式のほか、sin・cos・exp・sinh・cosh の合成や積を検査できます。定積分は各単項式を有理数の上下端で評価し、候補との差を検査します。v0.2 以降の証明記録の形式を維持し、Goal に省略可能な interval を追加しています。

### 代数・行列・補題の適用範囲

- 従来の solve_system は2式・2変数、各式の全次数16以下で、代入や加減によって解を列挙できる場合に対応します。
- LU 分解は有理数の正方行列、固有ベクトルと対角化は実固有値を有理数や二次の根号で列挙できる対応範囲が対象です。
- [補題](https://ks250206.github.io/sushiki/#lemmas)は登録時と使用時に再検査します。補題の仮定を満たすと確認できる場合に、一致する部分式を書き換えます。
- [Playground](https://ks250206.github.io/sushiki/#play) の「定積分の証明」「グラフ」「LaTeX」から新機能を試せます。

### 約分しても元の定義域を維持する

`(x^2-1)/(x^2+x)` は `(x-1)/x` に約分できます。元の定義域からは 0 と −1 が除かれます。元の式が 2 に等しい方程式を解くと、候補の −1 は分母を 0 にするため解から除外されます。[Playground](https://ks250206.github.io/sushiki/#play) の「条件付き約分」で仮定を変更してみてください。

### 証明記録を扱う

`prove` の結果は Proved、Disproved、Conditional、Unknown の 4 種類です。`verify` は記録を命題と照合し、記録に指定された規則を検査します。Valid でも結論が反例や条件付きの場合があります。命題の成立には Proved も確認してください。近似値は証明に使いません。

### v0.1 からの移行

`cancel` は部分約分にも対応し、`solve_set` は解なし、全域と除外条件、明示解、実根の分離区間を区別します。従来の主要な関数名を維持しています。Given の網羅的な match、Proof の構築や保存形式に依存している場合は変更が必要です。v0.1 の記録は再生成してください。

実行時に Python は不要です。計算量や厳密数のサイズには上限があります。実根分離は 32 次までで、因数分解や記号積分が一般の式に対応するわけではありません。[適用範囲と制限](https://ks250206.github.io/sushiki/#limits)を参照してください。

## 検証

Linux x86_64、Shiki 0.15.2、C コンパイラ、Python 3、Node.js 24、npm、Git を用意します。

```sh
python3 -m pip install sympy==1.14.0 z3-solver==4.15.4.0 wasmtime==51.0.0
bash scripts/verify.sh
bash scripts/guide.sh
ulimit -s 65536
python3 scripts/targets.py
python3 -m http.server 4131 --directory docs
```

- 単体テスト、[akashi](https://github.com/ks250206/akashi) の 1,000 試行、SymPy との 1,400 件の比較、ガイドのコード例、JavaScript 版のベンチマークを実行します。
- インタープリター、JavaScript、Native、Wasm で利用例を実行し、証明の保存と再検査を含む出力を照合します。
- Shiki の形式検証は13関数を対象にしています。次数加算・参照先・商の次数・偏微分の指数・二階微分方程式の特解の次数範囲・区間の結合・整数の上限・分岐添字の条件の8関数は checked、格子点と有界整数による係数計算の5関数は Z3 を信頼する設定です。範囲外の有理数演算と検査器全体は形式検証の対象外です。

## ライセンス

[MIT](LICENSE)
