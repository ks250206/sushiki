const el = (id) => document.getElementById(id);
const matrix = "2, 1, 0\n1, 2, 1\n0, 1, 2";
const examples = {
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
    "ode",
    "complex",
    "ge",
    "sum",
    "division",
    "derivative",
    "primitive",
    "definite",
  ].includes(mode.value);
function parameter() {
  if (mode.value === "ode")
    return odeFields.map((id) => el(id).value).join(",");
  const x = el("axis").value;
  if (mode.value === "definite")
    return [x, el("lower").value, el("upper").value].join(";");
  if (calculus.includes(mode.value)) return x === "x" ? "real" : x;
  if (mode.value === "sum") return el("startAt").value;
  if (mode.value === "division")
    return [el("quotient").value, el("remainder").value].join(";");
  return given.value === "custom" ? el("facts").value : given.value;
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
  el("ode-fields").hidden = op !== "ode";
  odeFields.forEach((id, i) => {
    el(id).value = [2, 5, 1, -1][i];
    el(id).required = op === "ode";
    el(id).disabled = op !== "ode";
  });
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
  el("hyp").hidden = !["prove", "ge", "simplify"].includes(op);
  el("records").hidden = !isProof();
  const mat = [
    "det",
    "rank",
    "inverse",
    "rref",
    "charpoly",
    "lu",
    "eigenvectors",
    "diagonalize",
  ].includes(op);
  left.rows = mat ? 3 : 1;
  el("lhs-label").textContent = mat
    ? "行列（列はカンマ、行は改行で区切る）"
    : ({
        sum: "各項 f(n)",
        ode: "右辺 f(x)（64次以下の多項式）",
        rect: "複素数（虚数単位は大文字の I）",
        complex: "左辺（虚数単位は大文字の I）",
        csolve: "x の一次式または二次式（= 0）",
        special: "式（例　erf(x)、gamma(x)、cosh(x)）",
        derivative: "元の多項式",
        definite: "被積分関数（多項式）",
        system: "1つ目の式（= 0）",
        solve: "左辺（= 0）",
        latex: "LaTeX 数式（$ は不要）",
        plot: "関数 y = f(x)",
        lemma: "書き換える式",
        gcd: "1つ目の多項式",
        lcm: "1つ目の多項式",
        primitive: "被積分関数（多項式）",
        divrem: "割られる多項式 f(x)",
        division: "割られる多項式 f(x)",
      }[op] ?? (isProof() ? "左辺" : "数式"));
  el("rhs-label").textContent =
    {
      sum: "和の候補 F(n)",
      ode: "検査したい解 y(x)（任意）",
      special: "x の値（整数または小数）",
      division: "割る多項式 d(x)",
      divrem: "割る多項式 d(x)",
      derivative: "偏導関数の候補",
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
    const canRender =
      lines.length === 2 &&
      lines[0] !== "エラー" &&
      !isProof() &&
      ![
        "sign",
        "isolate",
        "solve",
        "divrem",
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
given.onchange = () => run();
el("axis").onchange = () => run();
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
