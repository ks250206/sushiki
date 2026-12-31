const el = (id) => document.getElementById(id);
const matrix = "2, 1, 0\n1, 2, 1\n0, 1, 2";
const examples = {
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
  derivative: ["(x + 1)^3 / 3", "x^2 + 2*x + 1"],
  primitive: ["x^2 + 2*x + 1", "(x + 1)^3 / 3 + 7"],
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
const isProof = () =>
  ["prove", "ge", "sum", "division", "derivative", "primitive"].includes(mode.value);
function parameter() {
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
}
function select(op, args = examples[op]) {
  mode.value = op;
  left.value = args[0];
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
  right.required = !el("rhs").hidden;
  el("hyp").hidden = !["prove", "ge", "simplify"].includes(op);
  el("records").hidden = !isProof();
  const mat = ["det", "rank", "inverse", "rref", "charpoly"].includes(op);
  left.rows = mat ? 3 : 1;
  el("lhs-label").textContent = mat
    ? "行列（列はカンマ、行は改行で区切る）"
    : ({
        sum: "各項 f(n)",
        derivative: "元の多項式 f(x)",
        primitive: "被積分関数 f(x)",
        divrem: "割られる多項式 f(x)",
        division: "割られる多項式 f(x)",
      }[op] ?? (isProof() ? "左辺" : "数式"));
  el("rhs-label").textContent =
    {
      sum: "和の候補 F(n)",
      division: "割る多項式 d(x)",
      divrem: "割る多項式 d(x)",
      derivative: "導関数の候補",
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
  el("stop").hidden = false;
  output.textContent = "計算中…";
  const current = new Worker("./worker.js", { type: "module" });
  worker = current;
  function finish(text) {
    if (current !== worker) return;
    reset();
    const [message, record] = text.split("\n@@proof@@\n");
    if (record) {
      certificate = JSON.stringify(
        { format: "sushiki/2", inputs, proof: JSON.parse(record) },
        null,
        2,
      );
      save.disabled = false;
    }
    const lines = message.split("\n");
    const canRender =
      lines.length === 2 &&
      lines[0] !== "エラー" &&
      !isProof() &&
      !["sign", "isolate", "solve", "divrem"].includes(op);
    if (canRender && window.katex && lines[1].length < 12000) {
      katex.render(lines[1], math, {
        throwOnError: false,
        displayMode: true,
        trust: false,
      });
    }
    output.textContent = canRender ? lines[0] : message;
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
  current.postMessage([...inputs, data]);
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
