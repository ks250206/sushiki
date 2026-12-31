const el = (id) => document.getElementById(id);
const form = el("calc");
const examples = {
  expand: ["(x + 1)^3"],
  simplify: ["sin(x)^2 + cos(x)^2"],
  factor: ["x^2 - 5*x + 6"],
  solve: ["x^2 - 5*x + 6"],
  diff: ["x^2*sin(x)"],
  integrate: ["3*x^2 + 2*x"],
  series: ["exp(x)"],
  prove: ["(x + y)^2", "x^2 + 2*x*y + y^2"],
  ge: ["(x - y)^2", "0"],
  sum: ["n", "n*(n + 1)/2"],
};
const mode = el("mode"),
  left = el("left"),
  right = el("right"),
  given = el("given");
const output = el("output"),
  math = el("math");
let worker, timer;
function select(op, args = examples[op]) {
  mode.value = op;
  left.value = args[0];
  right.value = args[1] ?? "";
  given.value = args[2] ?? "real";
  el("rhs").hidden = !args[1];
  el("hyp").hidden = !["prove", "ge"].includes(op);
  el("lhs-label").textContent =
    op === "sum" ? "各項 f(n) （1 から n まで）" : args[1] ? "左辺" : "数式";
  el("rhs-label").textContent =
    op === "sum"
      ? "和の候補 F(n)"
      : op === "ge"
        ? "右辺 （左辺 ≧ 右辺）"
        : "右辺";
  run();
}
function run() {
  worker?.terminate();
  clearTimeout(timer);
  math.replaceChildren();
  output.textContent = "計算中…";
  const op = mode.value;
  const finish = (text) => {
    clearTimeout(timer);
    worker.terminate();
    const lines = text.split("\n");
    if (
      lines.length === 2 &&
      lines[0] !== "エラー" &&
      !["prove", "ge", "sum"].includes(op) &&
      window.katex
    ) {
      katex.render(lines[1], math, {
        throwOnError: false,
        displayMode: true,
        trust: false,
      });
      output.textContent = lines[0];
    } else output.textContent = text;
  };
  worker = new Worker("./worker.js", { type: "module" });
  worker.onmessage = ({ data }) => finish(data);
  worker.onerror = () =>
    finish("読み込みに失敗しました。ページを再読み込みしてください。");
  timer = setTimeout(
    () => finish("計算時間が上限に達しました。式を短くしてください。"),
    5000,
  );
  worker.postMessage([op, left.value, right.value, given.value]);
}
form.onsubmit = (e) => {
  e.preventDefault();
  run();
};
mode.onchange = () => select(mode.value);
given.onchange = run;
document.querySelectorAll("[data-op]").forEach(
  (b) =>
    (b.onclick = () => {
      select(
        b.dataset.op,
        b.dataset.lhs
          ? [b.dataset.lhs, b.dataset.rhs, b.dataset.given]
          : undefined,
      );
    }),
);
document.querySelectorAll("[data-tex]").forEach((node) => {
  if (window.katex)
    katex.render(node.dataset.tex, node, {
      throwOnError: false,
      displayMode: true,
    });
});
select("expand");
