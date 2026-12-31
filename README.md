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
