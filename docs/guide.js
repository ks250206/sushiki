const el = (id) => document.getElementById(id);
const matrix = "2, 1, 0\n1, 2, 1\n0, 1, 2";
const setOps = ["union", "intersection", "difference", "complement"];
const exampleRules = "sin(x)^2+cos(x)^2 = 1\n(x+1)^2 = x^2+2*x+1";
const examples = {
  using: ["abs((sin(x)^2+cos(x)^2)+(x+1)^2)", "abs(1+(x^2+2*x+1))"],
  piece: ["x <= 0: 1\nelse: 2", "0"],
  pieceint: ["x < 0: -x\nelse: x", "-2, 3"],
  piecewise: ["x < 0: -x\nelse: x", "abs(x)"],
  domainint: ["(x^2-1)/(x-1)"],
  laurent: ["exp(x)/x^2", "0, 3"],
  sides: ["1/(2*x-1)", "1/2"],
  eigenpair: ["0, 2\n1, 0", "sqrt(2); sqrt(2), 1"],
  polys: ["x+y+z-6\ny-x-1\nz^2-9", "x,y,z"],
  periodic: ["sin(2*x)", "1/2"],
  conditions: ["x^3 <= 2 & x != 0"],
  implies: ["x > 0 & x < 1", "x^2 < x"],
  inequality: ["x^2", "2"],
  order: ["x*(x-1)", "0", "x:int"],
  union: ["[0, 1) | (1, 2]", "{1, 3}"],
  intersection: ["(-inf, 3]", "[0, inf)"],
  difference: ["[-2, 3]", "{0} | (1, 2]"],
  complement: ["(-1, 1) | {2}"],
  logic: ["p & (p -> q)", "q"],
  truth: ["(p -> q) <-> (!p | q)"],
  ode: ["0", ""],
  rect: ["(1+2*I)/(3-I)"],
  complex: ["(x+I*y)*(x-I*y)", "x^2+y^2"],
  csolve: ["x^2 + 2*x + 5"],
  special: ["erf(x)", "1"],
  expand: ["(x + 1)^3"],
  simplify: ["sin(x)^2 + cos(x)^2"],
  factor: ["x^3 - 6*x^2 + 11*x - 6"],
  solve: ["x^2 - 5*x + 6"],
  diff: ["x^2*sin(x)"],
  integrate: ["3*x^2 + 2*x"],
  series: ["exp(x)", "5"],
  prove: ["(x + y)^2", "x^2 + 2*x*y + y^2"],
  ge: ["x^2 + 2*x + 1", "0"],
  sum: ["n", "n*(n + 1)/2"],
  divrem: ["x^3 + 2", "x - 1"],
  division: ["x^3 + 2", "x - 1", "x^2 + x + 1", "3"],
  derivative: ["x^2*y^3 + y", "2*x*y^3"],
  primitive: ["2*x*y^3", "x^2*y^3 + y"],
  definite: ["x*y + 1", "2*y + 2"],
  system: ["x^2 + y^2 - 5", "x + y - 3"],
  gcd: ["(x-1)^2*(x+2)", "(x-1)*(x+3)"],
  lcm: ["(x-1)^2*(x+2)", "(x-1)*(x+3)"],
  latex: ["\\frac{3x^{2}y}{2} + \\sqrt{4}"],
  plot: ["x^3 - 3*x", "-2.5, 2.5"],
  lu: ["0, 2\n3, 4"],
  eigenvectors: ["2, 1\n1, 2"],
  diagonalize: ["2, 1\n1, 2"],
  lemma: [""],
  limit: ["(1-cos(x))/x^2", "0"],
  cancel: ["(x^2-1)/(x^2+x)"],
  apart: ["1/(x^2-1)"],
  isolate: ["x^3 - 2"],
  sign: ["(x^2-2)^2*(x-3)"],
  det: [matrix],
  inverse: [matrix],
  rank: [matrix],
  charpoly: [matrix],
  rref: ["1,2,3\n2,4,6"],
};
const form = el("calc"),
  mode = el("mode"),
  left = el("left"),
  right = el("right"),
  given = el("given");
const output = el("output"),
  math = el("math"),
  save = el("save"),
  file = el("file");
const lemmas = new Map();
const calculus = ["diff", "integrate", "derivative", "primitive", "definite"];
const odeFields = ["ode-a", "ode-b", "ode-y", "ode-dy"];
const isProof = () =>
  [
    "prove",
    "order",
    "eigenpair",
    "implies",
    "logic",
    "ode",
    "complex",
    "ge",
    "sum",
    "division",
    "derivative",
    "piecewise",
    "using",
    "primitive",
    "definite",
  ].includes(mode.value);
function parameter() {
  if (mode.value === "using") return el("rules").value;
  if (mode.value === "ode")
    return odeFields.map((id) => el(id).value).join(",");
  const x = el("axis").value;
  if (mode.value === "definite")
    return [x, el("lower").value, el("upper").value].join(";");
  if (calculus.includes(mode.value)) return x === "x" ? "real" : x;
  if (mode.value === "sum") return el("startAt").value;
  if (mode.value === "division")
    return [el("quotient").value, el("remainder").value].join(";");
  if (mode.value === "inequality") return el("op").value;
  const h = given.value === "custom" ? el("facts").value : given.value;
  return mode.value === "order" ? el("op").value + ";" + h : h;
}
let worker, timer, certificate;
function reset() {
  worker?.terminate();
  worker = undefined;
  clearTimeout(timer);
  certificate = null;
  save.disabled = true;
  el("stop").hidden = true;
  math.replaceChildren();
  el("plot-solution").hidden = true;
  for (const id of ["graph", "steps"]) {
    el(id).hidden = true;
    el(id).replaceChildren();
  }
  el("register").hidden = true;
}
function select(op, args = examples[op]) {
  mode.value = op;
  el("rules-field").hidden = op !== "using";
  el("rules").required = op === "using";
  if (op === "using" && !el("rules").value) el("rules").value = exampleRules;
  el("use-saved").disabled = lemmas.size === 0;
  el("ode-fields").hidden = op !== "ode";
  odeFields.forEach((id, i) => {
    el(id).value = [2, 5, 1, -1][i];
    el(id).required = op === "ode";
    el(id).disabled = op !== "ode";
  });
  el("relation").hidden = !["order", "inequality"].includes(op);
  el("op").value = op === "order" ? ">=" : "<=";
  left.value = args[0];
  el("axis").value = "x";
  el("calculus-fields").hidden = !calculus.includes(op);
  el("lower-field").hidden = el("upper-field").hidden = op !== "definite";
  el("lower").value = "0";
  el("upper").value = "2";
  el("lemma-field").hidden = op !== "lemma";
  if (op === "lemma") chooseLemma();
  right.value = args[1] ?? "";
  given.value = op === "division" ? "real" : (args[2] ?? "real");
  el("division-fields").hidden = op !== "division";
  for (const [i, id] of ["quotient", "remainder"].entries()) {
    el(id).required = op === "division";
    el(id).value = op === "division" ? args[i + 2] : "";
  }
  el("from").hidden = op !== "sum";
  el("startAt").value = "1";
  el("rhs").hidden = args[1] === undefined;
  right.required = !el("rhs").hidden && op !== "ode";
  right.placeholder = op === "ode" ? "空欄なら自動で解きます" : "";
  el("hyp").hidden = ![
    "prove",
    "ge",
    "simplify",
    "order",
    "implies",
    "piecewise",
  ].includes(op);
  el("records").hidden = !isProof();
  const mat = [
    "det",
    "rank",
    "inverse",
    "rref",
    "charpoly",
    "lu",
    "eigenpair",
    "eigenvectors",
    "diagonalize",
  ].includes(op);
  left.rows =
    mat || ["polys", "piece", "piecewise", "pieceint"].includes(op) ? 3 : 1;
  el("lhs-label").textContent = mat
    ? "行列（列はカンマ、行は改行で区切る）"
    : ({
        piece: "条件分岐式 f(x)（1行に1つの条件と式）",
        piecewise: "条件分岐式 f(x)（1行に1つの条件と式）",
        pieceint: "条件分岐式 f(x)（1行に1つの条件と式）",
        domainint: "有理式（変数 x）",
        sum: "各項 f(n)",
        ode: "右辺 f(x)（64次以下の多項式）",
        rect: "複素数（虚数単位は大文字の I）",
        complex: "左辺（虚数単位は大文字の I）",
        csolve: "x の一次式または二次式（= 0）",
        special: "式（例　erf(x)、gamma(x)、cosh(x)）",
        derivative: "元の式（多項式・初等関数）",
        periodic: "左辺（sin・cos・tan に一次式を指定）",
        polys: "連立方程式の左辺（右辺は 0、1行に1式）",
        definite: "被積分関数（多項式）",
        system: "1つ目の式（= 0）",
        solve: "左辺（= 0）",
        latex: "LaTeX 数式（$ は不要）",
        plot: "関数 y = f(x)",
        lemma: "書き換える式",
        gcd: "1つ目の多項式",
        lcm: "1つ目の多項式",
        primitive: "被積分関数（多項式・初等関数）",
        divrem: "割られる多項式 f(x)",
        division: "割られる多項式 f(x)",
      }[op] ?? (isProof() ? "左辺" : "数式"));
  el("rhs-label").textContent =
    {
      piece: "評価点（有理数）",
      piecewise: "比較する式",
      pieceint: "積分区間（下端, 上端）",
      laurent: "展開の中心, 最高次数",
      sides: "近づく点（有理数、inf、-inf）",
      sum: "和の候補 F(n)",
      ode: "検査したい解 y(x)（任意）",
      special: "x の値（整数または小数）",
      division: "割る多項式 d(x)",
      divrem: "割る多項式 d(x)",
      derivative: "偏導関数の候補",
      periodic: "右辺（0、±1、sin・cos は ±1/2 も可）",
      eigenpair: "固有値 ; ベクトルの成分（カンマ区切り）",
      polys: "変数の順序（カンマ区切り、最大8個）",
      definite: "定積分の値の候補",
      plot: "x の範囲（下限, 上限）",
      system: "2つ目の式（= 0）",
      gcd: "2つ目の多項式",
      lcm: "2つ目の多項式",
      primitive: "原始関数の候補（積分定数は任意）",
      ge: "右辺（左辺 ≧ 右辺）",
      series: "次数（0〜64）",
      limit: "x が近づく整数",
    }[op] ?? "右辺";
  if (setOps.includes(op)) {
    el("lhs-label").textContent = "集合 A（区間や有限集合を | で結合）";
    el("rhs-label").textContent = "集合 B";
  }
  if (op === "inequality" || op === "order")
    el("lhs-label").textContent = "左辺（変数 x）";
  if (op === "conditions" || op === "implies") {
    el("lhs-label").textContent =
      (op === "conditions" ? "条件" : "前提") +
      "（変数 x、& はかつ、| はまたは、! は否定）";
    el("rhs-label").textContent = "結論";
  }
  if (op === "logic" || op === "truth") {
    el("lhs-label").textContent =
      (op === "logic" ? "前提" : "命題") + "（!、&、|、->、<-> が使えます）";
    el("rhs-label").textContent = "結論";
  }
  run();
}
function run(data = "") {
  reset();
  const op = mode.value;
  el("custom").hidden = given.value !== "custom";
  const h = parameter();
  const inputs = [op, left.value, right.value, h];
  let request = [...inputs, data];
  if (op === "lemma") {
    const item = lemmas.get(el("book").value);
    if (!item) {
      output.textContent =
        "先に「等式の証明」で実数全体の恒等式を証明し、補題に登録してください。";
      return;
    }
    request = [
      op,
      left.value,
      item.inputs[1],
      item.inputs[2],
      JSON.stringify(item.proof),
    ];
  }
  el("stop").hidden = false;
  output.textContent = "計算中…";
  const current = new Worker("./worker.js", { type: "module" });
  worker = current;
  function finish(text) {
    if (current !== worker) return;
    reset();
    const [body, record] = text.split("\n@@proof@@\n");
    const [content, formula] = body.split("\n@@math@@\n");
    const [message, values] = content.split("\n@@plot@@\n");
    if (values) drawGraph(JSON.parse(values), inputs[2]);
    if (
      (setOps.includes(op) || op === "inequality" || op === "conditions") &&
      !message.includes("\n")
    )
      numberLine(message);
    if (record) {
      certificate = JSON.stringify(
        { format: "sushiki/2", inputs, proof: JSON.parse(record) },
        null,
        2,
      );
      save.disabled = false;
      el("register").hidden = !(
        op === "prove" &&
        h === "real" &&
        message.startsWith("証明成立")
      );
      showSteps(JSON.parse(record).steps, formula);
    }
    const lines = message.split("\n");
    if (op === "ode" && record && lines[0] === "証明成立") {
      const solution = lines[2].slice(4);
      el("plot-solution").hidden = false;
      el("plot-solution").onclick = () => select("plot", [solution, "0, 8"]);
    }
    if (
      (op === "periodic" ||
        (op === "solve" && lines[0].includes("n は整数"))) &&
      lines[0] !== "エラー" &&
      lines[1] &&
      lines[1].length < 12000 &&
      window.katex
    ) {
      katex.render(lines[1], math, {
        throwOnError: false,
        displayMode: true,
        trust: false,
      });
      output.textContent = lines[0];
      return;
    }
    if (op === "truth" && lines[0] !== "エラー") {
      const rows = lines.map((line) => line.trim().split(/ +/));
      const widths = rows[0].map((v) => v.length);
      output.textContent = rows
        .map((row) => row.map((v, i) => v.padEnd(widths[i])).join("  "))
        .join("\n");
      return;
    }
    const canRender =
      lines.length === 2 &&
      lines[0] !== "エラー" &&
      !isProof() &&
      ![
        "domainint",
        "sides",
        "piece",
        "sign",
        "isolate",
        "solve",
        "divrem",
        "polys",
        "system",
        "eigenvectors",
        "lu",
        "diagonalize",
      ].includes(op);
    if (canRender && window.katex && lines[1].length < 12000) {
      katex.render(lines[1], math, {
        throwOnError: false,
        displayMode: true,
        trust: false,
      });
    }
    output.textContent = record
      ? lines.slice(0, 2).join(" · ") + (op === "ode" ? "\n" + lines[2] : "")
      : canRender
        ? lines[0]
        : message;
  }
  current.onmessage = (e) => finish(e.data);
  current.onerror = () =>
    finish("エラー\n計算エンジンを読み込めませんでした。");
  timer = setTimeout(
    () =>
      finish(
        "エラー\nブラウザの上限（15 秒）に達しました。式を短くして再試行してください。",
      ),
    15000,
  );
  current.postMessage(request);
}
el("stop").onclick = () => {
  reset();
  output.textContent = "計算を中止しました。";
};
form.onsubmit = (e) => {
  e.preventDefault();
  run();
};
form.oninput = () => {
  reset();
  output.textContent = "実行すると結果が表示されます。";
};
mode.onchange = () => select(mode.value);
el("op").onchange = () => run();
given.onchange = () => run();
el("axis").onchange = () => run();
el("use-saved").onclick = () => {
  el("rules").value = Array.from(
    lemmas.values(),
    (item) => item.inputs[1] + " = " + item.inputs[2],
  ).join("\n");
  run();
};
el("reset-rules").onclick = () => {
  el("rules").value = exampleRules;
  run();
};
function chooseLemma() {
  const item = lemmas.get(el("book").value);
  el("lemma-info").textContent = item
    ? item.inputs[1] + " → " + item.inputs[2]
    : "";
  left.value = item ? "(" + item.inputs[1] + ") + 1" : "";
}
el("book").onchange = () => {
  chooseLemma();
  run();
};
el("remember").onclick = () => {
  const name = el("lemma-name").value.trim();
  if (!certificate || !name || lemmas.has(name)) {
    output.textContent = "未使用の補題名を指定してください。";
    return;
  }
  lemmas.set(name, JSON.parse(certificate));
  el("book").add(new Option(name, name, true, true));
  el("lemma-name").value = "恒等式" + (lemmas.size + 1);
  select("lemma");
};
save.onclick = () => {
  if (!certificate) return;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([certificate], { type: "application/json" }),
  );
  a.download = "sushiki-proof.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
el("open").onclick = () => file.click();
file.onchange = async () => {
  const item = file.files[0];
  file.value = "";
  if (!item) return;
  reset();
  try {
    if (item.size > 1_000_000) throw Error();
    const doc = JSON.parse(await item.text());
    const h = parameter();
    if (doc.format !== "sushiki/2" || !doc.proof || !Array.isArray(doc.inputs))
      throw Error();
    if (
      JSON.stringify(doc.inputs) !==
      JSON.stringify([mode.value, left.value, right.value, h])
    ) {
      output.textContent =
        "入力が記録と異なります。保存時と同じ操作・式・仮定を指定してください。";
      return;
    }
    run(JSON.stringify(doc.proof));
  } catch {
    output.textContent =
      "記録を読めません。1 MB 以内の sushiki 形式（sushiki/2）の JSON を指定してください。";
  }
};
document
  .querySelectorAll("[data-op]")
  .forEach(
    (b) =>
      (b.onclick = () =>
        select(
          b.dataset.op,
          b.dataset.lhs
            ? [b.dataset.lhs, b.dataset.rhs, b.dataset.given]
            : undefined,
        )),
  );
document.querySelectorAll("[data-tex]").forEach((node) => {
  if (window.katex)
    katex.render(node.dataset.tex, node, {
      throwOnError: false,
      displayMode: true,
    });
});
select("expand");

function showSteps(steps, formula) {
  const list = el("steps");
  list.hidden = false;
  function typeset(target, tex) {
    if (!tex || !window.katex || tex.length > 12000) return;
    katex.render(tex, target, {
      displayMode: true,
      throwOnError: false,
      trust: false,
    });
  }
  typeset(math, formula);
  for (const step of steps) {
    const li = document.createElement("li");
    let tex;
    if (step === "y'' + a*y' + b*y - f = 0") tex = "y''+ay'+by-f(x)=0";
    if (step === "Re(lhs - rhs) = 0") tex = "\\operatorname{Re}(L-R)=0";
    if (step === "Im(lhs - rhs) = 0") tex = "\\operatorname{Im}(L-R)=0";
    if (step.startsWith("b[n+1]"))
      tex = "b_{n+1}=\\frac{a_n}{n+1},\\quad b_0\\in\\mathbb{R}";
    if (step.startsWith("b[n]")) tex = "b_n=(n+1)a_{n+1}";
    if (step.endsWith("(hi^(n+1)-lo^(n+1))/(n+1)"))
      tex = "\\int_a^b t^n\\,dt=\\frac{b^{n+1}-a^{n+1}}{n+1}";
    if (step === "f = d*q + r") tex = "f=dq+r";
    if (step === "deg(r) < deg(d)") tex = "\\deg r < \\deg d";
    if (step === "deg(r) >= deg(d)") tex = "\\deg r \\ge \\deg d";
    if (tex && window.katex) typeset(li, tex);
    else
      li.textContent = step
        .replace(
          "smooth polynomial residual = 0",
          "微分・恒等式の規則で整理した差は 0",
        )
        .replace("residual at origin = ", "全変数を 0 としたときの差　")
        .replace("v = 0 or A v != lambda v", "零ベクトル、または Av ≠ λv")
        .replace("A v - lambda v = 0", "Av − λv = 0")
        .replace("v != 0", "零ベクトルではありません")
        .replace("dimension = ", "次元　")
        .replace("lambda = ", "固有値　")
        .replace(/^SAT variables = /, "SAT の変数数　")
        .replace(/^closed branches = /, "反例がないことを確認した分岐数　")
        .replace(/^no admissible counterexample in /, "仮定を満たす反例なし　")
        .replace(/^excluded = /, "定義域からの除外　")
        .replace(/^holds = /, "成立範囲　")
        .replace(/^assignments = /, "真偽の組み合わせ　")
        .replace(/^premise true = /, "前提が真になる組み合わせ　")
        .replace(
          /^vacuous: unsatisfiable premise/,
          "前提が常に偽のため含意が成立します",
        )
        .replace(
          /^conclusion true whenever premise holds/,
          "前提が真のとき、結論は必ず真です",
        )
        .replace(/^counterexample: /, "反例　")
        .replace(/^x in /, "仮定　x ∈ ")
        .replace(/^solution over R = /, "実数解　")
        .replace(/^undefined in bounds = /, "指定区間内の未定義点　")
        .replace(/^counterexamples = /, "反例の集合　")
        .replace(" intersect ", " ∩ ")
        .replace(/^difference = /, "差 = ")
        .replace(/^integral = /, "積分値 = ")
        .replace(/^partial = /, "偏導関数 = ")
        .replace(/^matched coefficients: (\d+)$/, "係数 $1 個が一致")
        .replace(/^exact interpolation: (\d+)$/, "厳密な補間に使用した点数　$1")
        .replace("residual != 0", "方程式の左辺と右辺の差が 0 になりません")
        .replace("residual derivative order ", "残差の微分次数 ")
        .replace(" at 0 = ", "、原点での値 = ")
        .replace(
          ", expected ",
          mode.value === "ode" ? "　指定値は " : "　正しい係数は ",
        );
    list.append(li);
  }
}

// Use only numeric samples returned by the Shiki worker. Break the curve
// at undefined samples and large jumps, and keep very large poles off scale.
function drawGraph(samples, range) {
  const graph = el("graph");
  graph.hidden = false;
  const [lo, hi] = range.split(",").map(Number);
  const values = samples.map((s) => (s === "" ? NaN : Number(s)));
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  const low = sorted[Math.floor(sorted.length * 0.02)];
  const high = sorted[Math.floor(sorted.length * 0.98)];
  const pad = Math.max((high - low) * 0.15, Math.abs(low) * 0.001, 0.001);
  const min = low - pad,
    max = high + pad;
  if (!Number.isFinite(max - min) || !(max > min) || !(lo < hi)) {
    graph.textContent = "表示範囲を調整してください。";
    return;
  }
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 700;
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", left.value + " のグラフ");
  const ctx = canvas.getContext("2d");
  ctx.scale(2, 2);
  const X = (x) => 80 + (472 * (x - lo)) / (hi - lo);
  const Y = (y) => 302 - (278 * (y - min)) / (max - min);
  ctx.fillStyle = "#fffef9";
  ctx.fillRect(0, 0, 600, 350);
  ctx.font = graph.clientWidth < 420 ? "24px monospace" : "18px monospace";
  ctx.fillStyle = "#385749";
  function line(x, y, a, b, color) {
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(a, b);
    ctx.stroke();
  }
  const label = (n, span) =>
    Math.abs(n) < 1e-12 * span ? "0" : String(Number(n.toPrecision(4)));
  for (let i = 0; i <= 4; i++) {
    const x = lo + ((hi - lo) * i) / 4,
      y = min + ((max - min) * i) / 4;
    line(X(x), 24, X(x), 302, "#d5e1d8");
    line(80, Y(y), 552, Y(y), "#d5e1d8");
    ctx.textAlign = "center";
    ctx.fillText(label(x, hi - lo), X(x), 330, 92);
    ctx.textAlign = "right";
    ctx.fillText(label(y, max - min), 69, Y(y) + 6, 64);
  }
  if (lo <= 0 && hi >= 0) line(X(0), 24, X(0), 302, "#637b70");
  if (min <= 0 && max >= 0) line(80, Y(0), 552, Y(0), "#637b70");
  ctx.beginPath();
  ctx.rect(80, 24, 472, 278);
  ctx.clip();
  ctx.lineWidth = 3.5;
  for (let i = 1; i < values.length; i++) {
    const a = Y(values[i - 1]),
      b = Y(values[i]);
    if (Math.abs(b - a) < 175)
      line(80 + (472 * (i - 1)) / 400, a, 80 + (472 * i) / 400, b, "#ac4226");
  }
  const note = document.createElement("small");
  note.textContent =
    "401 点の近似表示です。未定義の点や急な変化では線を切り、外れ値を省く場合があります。";
  graph.append(canvas, note);
}

// Spacing encodes endpoint order only. Never round algebraic endpoints to floats.
function numberLine(text) {
  if (text === "{}") {
    math.textContent = "∅　空集合";
    return;
  }
  const points = new Set();
  const spans = text.split(" | ").map((part) => {
    const [a, b = a] = part.slice(1, -1).split(", ");
    points.add(a);
    points.add(b);
    return [a, b, part[0] !== "(", part.at(-1) !== ")"];
  });
  const labels = [...points].filter((x) => x !== "-inf" && x !== "inf");
  if (labels.length > 12 || labels.some((x) => x.length > 28)) return;
  const stride = Math.max(42, ...labels.map((x) => x.length * 8 + 18));
  const w = Math.max(
    el("graph").parentElement.clientWidth - 46,
    240,
    (labels.length + 1) * stride,
  );
  const x = (t) =>
    t === "-inf"
      ? 10
      : t === "inf"
        ? w - 10
        : ((labels.indexOf(t) + 1) * w) / (labels.length + 1);
  const box = el("graph");
  box.hidden = false;
  box.style.overflow = "auto";
  function item(tag, attrs, parent = box) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    parent.append(node);
    return node;
  }
  const svg = item("svg", {
    viewBox: "0 0 " + w + " 74",
    width: "100%",
    "aria-hidden": true,
  });
  svg.style.minWidth = Math.max(240, (labels.length + 1) * stride) + "px";
  const green = "#116046";
  item("path", { d: "M5 26H" + (w - 5), stroke: "#82978c" }, svg);
  for (const [a, b, l, r] of spans) {
    item(
      "line",
      { x1: x(a), x2: x(b), y1: 26, y2: 26, stroke: green, "stroke-width": 4 },
      svg,
    );
    for (const [v, closed] of [
      [a, l],
      [b, r],
    ]) {
      if (v === "-inf" || v === "inf") {
        const d = v === "inf" ? -9 : 9;
        item(
          "path",
          { d: "M" + x(v) + " 26l" + d + " -7v14Z", fill: green },
          svg,
        );
      } else
        item(
          "circle",
          {
            cx: x(v),
            cy: 26,
            r: 5,
            stroke: green,
            "stroke-width": 2,
            fill: closed ? green : "white",
          },
          svg,
        );
    }
  }
  for (const t of labels)
    item(
      "text",
      {
        x: x(t),
        y: 54,
        "text-anchor": "middle",
        "font-size": 13,
        "font-family": "monospace",
      },
      svg,
    ).textContent = t;
  const note = document.createElement("small");
  note.textContent = "○ 含まない　● 含む　端点は順序に沿って等間隔に表示";
  box.append(note);
}
