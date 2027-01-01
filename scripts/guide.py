"""Turn the tested example and actual public signatures into static guide HTML."""
import html
import subprocess
import tempfile
import re
from pathlib import Path

def read(path):
    return Path(path).read_text(encoding="utf8")

lib = read('src/lib.shiki')
exports = re.findall(r'pub import (\w+)\.\{([^}]+)\}', lib)
groups = dict(pieces="条件分岐式",periodic="三角関数の周期解",quadratic="固有対の検査",sets="実数集合",order="不等式と仮定推論",logic="命題論理",ode="二階線形微分方程式",complex="複素数",expr="式の構築と評価",syntax="入力と表示",poly="多項式と求解",
              calculus="微積分と解析",matrix="行列",proof="証明探索と帰納法", context="仮定と条件付き簡約", evidence="命題・記録・再検査",
              series="局所級数", roots="実根の分離と符号表")
sections = []
for module, heading in groups.items():
    names = dict(exports)[module].split(', ')
    code = read('src/'+module+'.shiki')
    lines = []
    for name in names:
        signature = re.search(r'^pub (?:fn|struct|enum) '+name+r'\b[^{]*', code, re.M)
        assert signature, name
        s = signature[0].strip()
        if not s.startswith('pub fn'):
            s += ' {' + code[signature.end()+1:].split('}',1)[0] + '}'
        lines.append(s.replace('pub ', ''))
    sections.append('<details><summary>'+heading+' <small>'+str(len(names))+'</small></summary><pre>'
                    +html.escape('\n'.join(lines))+'</pre></details>')
page = read('scripts/guide.html').replace('@@EXAMPLE@@',html.escape(read('examples/guide/src/main.shiki').strip()))
page = page.replace('@@API@@','\n'.join(sections))
for anchor in re.findall(r'href="#([^"]+)"', page):
    assert page.count(f'id="{anchor}"') == 1, anchor
assert '@@' not in page
Path('docs/index.html').write_text(page, encoding='utf8')

# Execute each Shiki fragment in its own scope against the local package.
snippets = [html.unescape(s) for s in re.findall(r'<pre>(let .*?)</pre>',page,re.S)]
assert len(snippets) >= 8
assert set(groups) == set(dict(exports))
with tempfile.TemporaryDirectory(dir='validation') as directory:
    root = Path(directory)
    (root/'src').mkdir()
    (root/'shiki.toml').write_text(read('examples/guide/shiki.toml'))
    functions = [f'@test fn case_{i}() {{\n{s}\n}}' for i,s in enumerate(snippets)]
    (root/'src/lib.shiki').write_text('import sushiki as s\nimport std.exact\n'+'\n'.join(functions))
    subprocess.run(['shiki','test','--frontend','stage0'],cwd=root,check=True)
