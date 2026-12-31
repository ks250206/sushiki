"""Cross-check the compiled Shiki playground with SymPy (development only)."""
import json
import subprocess
import sympy as sp

x, y = sp.symbols("x y", real=True)
cases = []
for k in range(-3, 4):
    f = (x + k*y)**4
    for mode, result in (("expand", f), ("diff", sp.diff(f, x)),
                         ("integrate", sp.integrate(f, x))):
        cases.append((mode, str(f).replace("**", "^"), result))
    cases.append(("factor", f"x^2+({k})*x-2", x*x+k*x-2))
for f in (sp.sin(x), sp.cos(x), sp.exp(x)):
    cases.append(("series", str(f), f.series(x, 0, 6).removeO()))
    cases.append(("diff", str(f*x**2).replace("**", "^"), sp.diff(f*x**2, x)))

for k in range(1, 21):
    f = (x+k)*(x-1)*(x-2)
    expanded = sp.expand(f)
    matrix = sp.Matrix([[k, 1], [1, 2]])
    cases.extend([
        ('expand', f'(x+{k})*(x-1)*(x-2)', expanded),
        ('factor', str(expanded).replace('**','^'), expanded),
        ('solve', str(expanded).replace('**','^'), sp.solveset(f, x, domain=sp.S.Reals)),
        ('diff', f'sin({k}*x)*x^2', sp.diff(sp.sin(k*x)*x**2,x)),
        ('integrate', f'x*exp({k}*x)', sp.integrate(x*sp.exp(k*x), x)),
        ('cancel', f'(x^2-{k*k})/(x^2+{k}*x)', sp.cancel((x**2-k*k)/(x**2+k*x))),
        ('det', f'{k},1;1,2',matrix.det()),
        ('charpoly', f'{k},1;1,2',matrix.charpoly().as_expr().subs(matrix.charpoly().gen, x)),
        ('series', f'exp({k}*x)', sp.exp(k*x).series(x,0,6).removeO()),
    ])
z = sp.Symbol('z',real=True)
cases.extend([('expand','(x+y+z)^15',sp.expand((x+y+z)**15)),('expand','(x+1)^100',sp.expand((x+1)**100))])
js = """
import {calculate} from './docs/engine.mjs'
const cases = JSON.parse(process.argv[1])
console.log(JSON.stringify(cases.map(([mode,f]) => calculate(mode,f,'','real').split('\\n')[0])))
"""
outputs = json.loads(subprocess.check_output([
    'node', '--input-type=module', '-e', js,
    json.dumps([(mode, f) for mode, f, _ in cases])]))
for (mode, source, expected), value in zip(cases, outputs, strict=True):
    assert value != 'エラー', (mode,source)
    if mode == 'solve':
        roots = [sp.Rational(r) for r in value.removeprefix('x = ').split(', ')]
        assert len(roots) == len(expected) and sp.FiniteSet(*roots) == expected, (source, roots)
        continue
    result = sp.sympify(value.replace('^', '**'), locals={'x': x, 'y': y, 'z': z})
    if mode == 'factor':
        assert not result.is_Add and result.is_Mul, (source, value)
        assert all(sp.degree(t,x) <= 1 for t in sp.Mul.make_args(result)), value
    if mode == 'integrate':
        assert sp.simplify(sp.diff(result, x)-sp.diff(expected, x)) == 0
    if mode == 'cancel':
        assert sp.degree(sp.fraction(result)[1],x)==1, (source, result)
    if mode == 'expand':
        assert sp.expand(result) == result and len(result.as_ordered_terms())==len(sp.expand(expected).as_ordered_terms()), value
    assert sp.simplify(result - expected) == 0, (mode, source, result, expected)
print(f"{len(cases)} SymPy comparisons passed")

# Generate candidates in SymPy and exercise both verdicts in compiled Shiki.
def source(expr):
    return str(expr).replace('**', '^')


checks = []
for k in range(1, 21):
    f = sp.expand((x - k)**4 / (k + 1) + k*x - 1)
    d = (-1)**k * (k*x**2 + 1) / (k + 2)
    u, r = sp.div(f, d, x, domain=sp.QQ)
    df, primitive = sp.diff(f, x), sp.integrate(f, x) + k
    checks.extend([
        ('derivative', source(f), source(df), 'real', True),
        ('derivative', source(f), source(df + x**5), 'real', False),
        ('primitive', source(f), source(primitive), 'real', True),
        ('primitive', source(f), source(primitive - x), 'real', False),
        ('division', source(f), source(d), f'{source(u)};{source(r)}', True),
        ('division', source(f), source(d), f'{source(u-1)};{source(r+d)}', False),
    ])

js = r"""
import { calculate, evaluate } from './docs/engine.mjs'
for (const [op, f, g, params, valid] of JSON.parse(process.argv[1])) {
    const out = calculate(op, f, g, params)
    const record = out.split('\n@@proof@@\n')[1]
    if (!record || !out.startsWith(valid ? '証明成立' : '候補が不正解') ||
        out !== evaluate(op, f, g, params, record)) throw Error([op, f, g, params, out])
    if (valid && op === 'division') {
        const [u,r] = calculate('divrem', f, g, 'real').split('\n')
        const actual = u.slice(4) + ';' + r.slice(5)
        if (!calculate(op, f, g, actual).startsWith('証明成立')) throw Error(actual)
    }
}
"""
subprocess.run(['node', '--input-type=module', '-e', js, json.dumps(checks)], check=True)
print(f"{len(checks)} SymPy certificate comparisons passed")
