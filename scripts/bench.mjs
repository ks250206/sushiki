// Run after building the JS playground. Exclude module loading and warm-up.
import { calculate } from "../docs/engine.mjs";
for (const [mode, a, b] of [
  ["expand", "(x+y)^8", ""],
  ["diff", "x^3*sin(x)", ""],
  ["prove", "(x+y)^2", "x^2+2*x*y+y^2"],
]) {
  const run = () => calculate(mode, a, b, "real");
  if (/^(エラー|判定不能)/.test(run())) throw Error(mode);
  for (let i = 0; i < 10; i++) run();
  const samples = Array.from({ length: 21 }, () => {
    const t = performance.now();
    run();
    return performance.now() - t;
  }).sort((a, b) => a - b);
  console.log(mode, a, samples[10].toFixed(3), "ms median");
}
