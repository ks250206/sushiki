"""Cross-check the compiled Shiki playground with SymPy (development only)."""
import json
from math import isclose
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

for k in range(1, 13):
    f = x*y**2 + k*x**2*y/(k+1) - y
    df = sp.diff(f, y)
    primitive = sp.integrate(f, y) + k*x**3
    area = sp.integrate(f, (y, sp.Rational(1,2), 2 - k))
    for mode, expected, params in [('derivative', df, 'y'), ('primitive', primitive, 'y'),
                                   ('definite', area, f'y;1/2;{2-k}')]:
        checks.append((mode, source(f), source(expected), params, True))
        checks.append((mode, source(f), source(expected + x*y), params, False))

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

# Check decompositions by reconstruction so pivot and eigenvector choices
# need not coincide with those made by SymPy.
extra = []
for k in range(1, 13):
    f, g = (x-k)**2*(x+1), (x-k)*(x+2)
    h = sp.expand((x**2+x+1)**2*(x-k))
    system = [x+y-k-1, x*x+y*y-k*k-1]
    extra.extend([
        ('gcd', source(f), source(g), sp.gcd(f, g)),
        ('lcm', source(f), source(g), sp.lcm(f, g)),
        ('factor', source(h), '', h),
        ('system', *map(source, system), sp.nonlinsolve(system, [x, y])),
        ('integrate', f'2*x*cos(x^2+{k})', '', 2*x*sp.cos(x*x+k)),
        ('integrate', f'x^2*sin({k}*x)', '', x**2*sp.sin(k*x)),
        ('limit', f'(sqrt({k*k}+x)-{k})/x', '0', sp.limit((sp.sqrt(k*k+x)-k)/x, x, 0)),
        ('latex', rf'\frac{{{k}x^{{2}}y}}{{3}}', '', k*x**2*y/3),
        ('lu', f'0,{k};2,3', '', sp.Matrix([[0,k],[2,3]])),
        ('diagonalize', f'{k},1;1,{k}', '', sp.Matrix([[k,1],[1,k]])),
    ])
js = """
import {calculate} from './docs/engine.mjs'
const cases = JSON.parse(process.argv[1])
console.log(JSON.stringify(cases.map(([op,a,b])=>calculate(op,a,b,'real'))))
"""
results = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', js,
    json.dumps([row[:3] for row in extra])]))


def as_matrix(line):
    return sp.Matrix([[sp.Rational(v) for v in row.split(', ')]
                      for row in line.split(' = ')[1].split('; ')])


for (op, a, b, expected), out in zip(extra, results, strict=True):
    assert not out.startswith('エラー'), (op, a, b, out)
    lines = out.splitlines()
    if op == 'lu':
        perm, lower, upper = map(as_matrix, lines[1:])
        assert perm*expected == lower*upper and lower.is_lower and upper.is_upper
    elif op == 'diagonalize':
        basis, diag = map(as_matrix, lines[1:])
        assert expected*basis == basis*diag and basis.det() and diag.is_diagonal()
    elif op == 'system':
        pairs = [tuple(map(sp.Rational, line.split(' = (')[1][:-1].split(', '))) for line in lines]
        assert len(pairs) == len(expected) and sp.FiniteSet(*pairs) == expected
    else:
        value = sp.sympify(lines[0].replace('^', '**'), locals={'x':x, 'y':y})
        if op == 'integrate':
            value = sp.diff(value, x)
        if op == 'factor':
            assert value.is_Mul
        assert sp.simplify(value-expected) == 0, (op, a, value, expected)
print(f"{len(extra)} additional SymPy comparisons passed")

# Reconstruct complex results in SymPy. Check IVPs by differentiating
# the returned solution and comparing both initial values independently.

v5 = []
coeffs = [(0, 0), (1, 0), (-1, 0), (2, 1), (-4, 4), (1, 2),
          (0, -2), (3, 2), (0, 1), (2, 5), (-2, -3), (3, 1)]
for k, (a, b) in enumerate(coeffs, 1):
    t = sp.Rational(2*k-11, 4)
    complex_value = (k+sp.I)**3/(2-sp.I)
    f = x**2+2*k*x+k*k+2
    forcing = x*x/k + x - k
    v5.extend([
        ('rect', source(complex_value), '', 'real', complex_value),
        ('complex', f'(x+{k}*I)^2', source(sp.expand((x+k*sp.I)**2)), 'real', True),
        ('csolve', source(f), '', 'real', sp.solveset(f, x, domain=sp.S.Complexes)),
        ('integrate', f'exp(-x^2+{k}*x-1)', '', 'real', sp.exp(-x**2+k*x-1)),
        ('diff', f'erf({k}*x)', '', 'real', sp.diff(sp.erf(k*x), x)),
        ('ode', source(forcing), '', f'{a},{b},{k},-1', (a,b,k,-1,forcing)),
    ])
    for fun in [sp.gamma, sp.erf, sp.erfc, sp.sinh, sp.cosh]:
        v5.append(('special', fun.__name__+'(x)', str(float(t)), 'real', float(fun(t))))

js = r"""
import { calculate, evaluate } from './docs/engine.mjs'
const tests = JSON.parse(process.argv[1])
console.log(JSON.stringify(tests.map(([op,a,b,c])=>{
    const result = calculate(op,a,b,c)
    if (['complex', 'ode', 'logic'].includes(op)) {
        const record = result.split('\n@@proof@@\n')[1]
        if (!record || (op !== 'logic' && !result.startsWith('証明成立')) || evaluate(op,a,b,c,record)!==result)
            throw Error([op,a,b,c,result])
    }
    return result
})))
"""
results = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', js,
    json.dumps([row[:4] for row in v5])]))


def read_expr(text):
    return sp.sympify(text.replace('^', '**').replace('pi()', 'pi'), locals={'x':x})


for (op, a, b, c, expected), out in zip(v5, results, strict=True):
    lines = out.splitlines()
    assert lines[0] != 'エラー', (a, b, c, out)
    if op == 'rect':
        re, im = lines[0].replace('実部 = ','').split('　虚部 = ')
        assert sp.simplify(read_expr(re)+sp.I*read_expr(im)-expected) == 0
    elif op == 'csolve':
        roots = [read_expr(t) for t in lines[0].removeprefix('x = ').split(', ')]
        assert sp.FiniteSet(*roots) == expected, (a, roots, expected)
    elif op == 'special':
        assert isclose(float(lines[0]), expected, rel_tol=1e-12, abs_tol=1e-15), (a,b,out)
    elif op == 'ode':
        u = read_expr(lines[2].removeprefix('y = '))
        v = sp.diff(u, x)
        aa, bb, y0, dy0, f = expected
        assert sp.simplify(u.subs(x,0)-y0) == 0 and sp.simplify(v.subs(x,0)-dy0) == 0
        assert sp.simplify(sp.diff(v,x)+aa*v+bb*u-f) == 0, (a,c,u)
    elif op == 'complex':
        assert lines[0] == '証明成立'
    else:
        result = read_expr(lines[0])
        if op == 'integrate':
            result = sp.diff(result, x)
        assert sp.simplify(result-expected) == 0, (a,result,expected)
print(f"{len(v5)} complex, special function and ODE comparisons passed")

# Compare exact sets, including excluded points and irrational endpoints.
def parse_region(text):
    def endpoint(s):
        if s.startswith("root("):
            raw, index = s[5:-1].split('#')
            poly = sum(sp.Rational(v)*x**i for i, v in enumerate(raw.split(';')))
            return sp.real_roots(poly)[int(index)]
        return sp.sympify(s, locals={'inf': sp.oo})
    spans = []
    for part in text.split(" | "):
        if part == '{}':
            continue
        if part.startswith('{'):
            spans.append(sp.FiniteSet(endpoint(part[1:-1])))
        else:
            lo, hi = part[1:-1].split(', ')
            spans.append(sp.Interval(endpoint(lo), endpoint(hi),
                                     left_open=part[0]=='(', right_open=part[-1]==')'))
    return sp.Union(*spans)


v6 = []
for k in range(1, 17):
    a = sp.Interval(-k, k, right_open=True)
    b = sp.Union(sp.FiniteSet(-k), sp.Interval.open(0, k+1))
    for op, expected in [('union', a | b), ('intersection', a & b), ('difference', a-b)]:
        v6.append((op, f'[-{k},{k})', f'{{-{k}}} | (0,{k+1})', 'real', expected))
    v6.append(('complement', f'[-{k},{k})', '', 'real', sp.S.Reals-a))
    for eq, expr_text, op, rhs in [
            (x**2 <= k, 'x^2', '<=', k),
            ((x+k)/(x-k) > 0, f'(x+{k})/(x-{k})', '>', 0),
            ((x-1)**2 >= k, '(x-1)^2', '>=', k),
            (sp.Abs(2*x+1) < k, 'abs(2*x+1)', '<', k)]:
        v6.append(('inequality', expr_text, str(rhs), op,
                   sp.solve_univariate_inequality(eq, x, relational=False)))

p, q, r = sp.symbols('p q r')
premises = [('p & (p -> q)', p & (p >> q)), ('p | q', p | q),
            ('p & !p', p & ~p), ('p <-> q', sp.Equivalent(p, q))]
claims = [('q', q), ('p -> q', p >> q), ('!r', ~r)]
for left, premise in premises:
    for right, claim in claims:
        v6.append(('logic', left, right, 'real', sp.satisfiable(premise & ~claim) is False))

results = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', js,
    json.dumps([row[:4] for row in v6])]))
for (op, a, b, c, expected), out in zip(v6, results, strict=True):
    if op == 'logic':
        assert out.startswith('証明成立' if expected else '反例あり'), (a, b, out)
    else:
        assert parse_region(out) == expected, (a, b, c, out, expected)
print(f"{len(v6)} set, inequality and logic comparisons passed")

# Real algebraic endpoints and compound predicates. Preserve exclusions
# separately from algebraic simplification of the input.
v7 = []
for k in range(1, 21):
    third = sp.real_root(k, 3)
    bounded = sp.Interval.open(-k, k)
    v7.extend([
        ('inequality', 'x^3', str(k), '<=', sp.Interval(-sp.oo, third)),
        ('inequality', f'x^4-{2*k+1}*x^2+{k*(k+1)}', '0', '<=',
         sp.Union(sp.Interval(-sp.sqrt(k+1), -sp.sqrt(k)), sp.Interval(sp.sqrt(k), sp.sqrt(k+1)))),
        ('inequality', f'sqrt(x+{k})', str(k), '<', sp.Interval.Ropen(-k, k*k-k)),
        ('inequality', f'abs(x-{k})', 'x', '<=', sp.Interval(sp.Rational(k,2),sp.oo)),
        ('inequality', f'(x^3-{k})/(x^3-{k})', '1', '==', sp.S.Reals-sp.FiniteSet(third)),
        ('conditions', f'!(1/(x-{k})>0)', '', 'real',
         sp.Interval.open(-sp.oo, k)),
        ('order', f'(x-{k})*(x-{k+1})', '0', '>=;x:int',
         sp.Interval.open(k, k+1).intersect(sp.S.Integers)==sp.S.EmptySet),
        ('order', 'x^3', str(k), '!=;x:rat',
         sp.solveset(x**3-k,x,domain=sp.S.Rationals)==sp.S.EmptySet),
        ('conditions', f'x>{-k} & x<{k} & x!=0', '', 'real', bounded-sp.FiniteSet(0)),
        ('implies', f'x>{-k} & x<{k}', f'x^2<{k*k-1}', 'real',
         sp.reduce_inequalities([x>-k,x<k,x**2>=k*k-1],x)==sp.false),
    ])
replay = r'''
import {calculate,evaluate} from './docs/engine.mjs'
import fs from 'node:fs'
for (const {inputs,proof} of JSON.parse(fs.readFileSync('validation/fixtures/v06.json'))) {
  const out=evaluate(...inputs,JSON.stringify(proof))
  if(!out.includes('再検査に成功'))throw Error([inputs,out])
}
console.log(JSON.stringify(JSON.parse(process.argv[1]).map(args=>{
  const out=calculate(...args)
  if(['implies','order'].includes(args[0])){
    const data=out.split('\n@@proof@@\n')[1]
    if(!data||evaluate(...args,data)!==out)throw Error([args,out])
  }
  return out.split('\n')[0]
})))
'''
results=json.loads(subprocess.check_output(['node','--input-type=module','-e',replay,
    json.dumps([row[:4] for row in v7])]))
for (op,a,b,c,expected), out in zip(v7,results,strict=True):
    if op in ('implies','order'):
        assert out == ('証明成立' if expected else '反例あり'), (op,a,b,c,out,expected)
    else:
        assert parse_region(out)==expected, (op,a,b,c,out,expected)
print(f"{len(v7)} algebraic, domain and implication comparisons and v0.6 replay passed")

v8 = []
for k in range(1, 21):
    f = sp.sin(k*x**2)
    g = sp.exp(k*x)*sp.cos(x)
    h = sp.cosh(x+k*y)
    system = [x+y+z-2*k, y-x-1, z**2-k**2]
    radical = k*k+1
    matrix = sp.Matrix([[0,radical],[1,0]])
    v8.extend([
        ('derivative', source(f), source(sp.diff(f,x)), True),
        ('derivative', source(g), source(sp.diff(g,x)), True),
        ('derivative', source(h), source(sp.diff(h,x)), True),
        ('derivative', source(f), source(sp.diff(f,x)+1), False),
        ('primitive', source(sp.diff(g,x)), source(g+7), True),
        ('periodic', f'sin({k}*x)', '1/2',
         {sp.pi*(sp.Rational(1,6)+2*sp.Symbol('n'))/k,
          sp.pi*(sp.Rational(5,6)+2*sp.Symbol('n'))/k}),
        ('polys', ';'.join(map(source,system)), 'x,y,z', sp.nonlinsolve(system,[x,y,z])),
        ('diagonalize', f'0,{radical};1,0','', matrix),
    ])
    for t in [sp.sqrt(radical), sp.sqrt(radical)+1]:
        v = sp.Matrix([t,1])
        v8.append(('eigenpair',f'0,{radical};1,0',f'sqrt({radical}); {source(t)},1',
                   matrix*v==sp.sqrt(radical)*v))

run_v8 = r"""
import {calculate,evaluate} from './docs/engine.mjs'
import fs from 'node:fs'
const legacy=['logic','(x>1) & (x<3)','x^2>1','real']
const checked=calculate(...legacy)
if(!checked.startsWith('証明成立') || evaluate(...legacy,checked.split('\n@@proof@@\n')[1])!==checked)
    throw Error(checked)
for (const version of ['v07','v08']) for (const {inputs,proof} of JSON.parse(fs.readFileSync('validation/fixtures/'+version+'.json'))) {
  const out=evaluate(...inputs,JSON.stringify(proof))
  if(!out.includes('再検査に成功'))throw Error([inputs,out])
}
console.log(JSON.stringify(JSON.parse(process.argv[1]).map(([mode,a,b])=>{
  const args=[mode,a,b,'real']
  const out=calculate(...args)
  if(['eigenpair','derivative','primitive','piecewise'].includes(mode)){
    const data=out.split('\n@@proof@@\n')[1]
    if(!data || evaluate(...args,data)!==out)throw Error([args,out])
  }
  return out.split('\n@@')[0]
})))
"""
results=json.loads(subprocess.check_output(['node','--input-type=module','-e',run_v8,
    json.dumps([row[:3] for row in v8])]))

def radical_matrix(line):
    return sp.Matrix([[read_expr(v) for v in row.split(', ')]
                      for row in line.split(' = ')[1].split('; ')])

for (op,a,b,expected),out in zip(v8,results,strict=True):
    lines=out.splitlines()
    assert lines[0]!='エラー', (a,b,out)
    if op=='diagonalize':
        basis,diag=map(radical_matrix,lines[1:])
        assert diag.is_diagonal() and basis.det()!=0
        assert (expected*basis-basis*diag).applyfunc(sp.simplify)==sp.zeros(2)
    elif op=='periodic':
        terms=lines[0].split('　')[0].removeprefix('x = ').split(' または ')
        assert len(terms)==2 and set(map(lambda e:sp.expand(read_expr(e)),terms))==set(map(sp.expand,expected))
    elif op=='polys':
        rows=[tuple(map(sp.Rational,t.split(' = ')[1][1:-1].split(', '))) for t in lines]
        assert len(rows)==len(expected) and sp.FiniteSet(*rows)==expected
    else:
        assert lines[0]==('証明成立' if expected else '候補が不正解'), (a,b,out)
print(f"{len(v8)} elementary, periodic, multivariate and eigenpair comparisons and v0.7 replay passed")

v9 = []
for k in range(1, 21):
    for f in [1/(x*x+k), 1/(x-k)**2, sp.exp(x)*sp.sin(k*x), sp.sin(k*x)**2, sp.log(k*x)]:
        v9.append(('integrate',source(f).replace('log(', 'ln('),'',f))
    branches = sp.Piecewise((-k*x, x < 0), (k*x, True))
    rows = f'x<0: -{k}*x; else: {k}*x'
    v9.extend([
        ('pieceint', rows, f'-{k},1', sp.integrate(branches,(x,-k,1))),
        ('piecewise', rows, f'abs({k}*x)', all(sp.simplify((branches-sp.Abs(k*x)).subs(x,t))==0 for t in [sp.Symbol("p",positive=True),sp.Symbol("m",negative=True),0])),
        ('laurent', f'exp({k}*x)/x', '0,3', (sp.exp(k*x)/x).series(x,0,4).removeO()),
    ])
    for t in [k, k+1]:
        v9.append(('primitive',f'{k}/(x^2+1)',f'{t}*atan(x)',sp.diff(t*sp.atan(x),x)==k/(1+x*x)))

results=json.loads(subprocess.check_output(['node','--input-type=module','-e',run_v8,
    json.dumps([row[:3] for row in v9])]))
for (op,a,b,expected),out in zip(v9,results,strict=True):
    line=out.splitlines()[0]
    assert line!='エラー', (a,b,out)
    if op=='integrate':
        assert sp.trigsimp(sp.diff(read_expr(line),x)-expected).simplify()==0, (a,line)
    elif op=='pieceint':
        assert read_expr(line)==expected, (a,b,line)
    elif op=='laurent':
        value,order=line.split(' + O(')
        assert order=='(x)^4)' and sp.expand(read_expr(value)-expected)==0, (a,b,line)
    else:
        assert expected is not None and line==('証明成立' if expected else '候補が不正解'), (a,b,line,expected)
print(f"{len(v9)} integration, proof, piecewise and Laurent comparisons and v0.8 replay passed")
