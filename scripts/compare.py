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

js = """
import {calculate} from './docs/engine.mjs'
const cases = JSON.parse(process.argv[1])
console.log(JSON.stringify(cases.map(([mode,f]) => calculate(mode,f,'','real').split('\\n')[0])))
"""
outputs = json.loads(subprocess.check_output([
    'node', '--input-type=module', '-e', js,
    json.dumps([(mode, f) for mode, f, _ in cases])]))
for (mode, source, expected), value in zip(cases, outputs, strict=True):
    result = sp.sympify(value.replace('^', '**'), locals={'x': x, 'y': y})
    assert sp.simplify(result - expected) == 0, (mode, source, result, expected)
print(f"{len(cases)} SymPy comparisons passed")
