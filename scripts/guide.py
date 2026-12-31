"""Turn the tested example and actual public signatures into static guide HTML."""
import html
import re
from pathlib import Path

def read(path):
    return Path(path).read_text(encoding="utf8")

lib = read('src/lib.shiki')
exports = re.findall(r'pub import (\w+)\.\{([^}]+)\}', lib)
groups = dict(expr="式の構築と評価",syntax="入力と表示",poly="多項式と求解",
              calculus="微積分と解析",matrix="行列",proof="証明と再検査")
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
