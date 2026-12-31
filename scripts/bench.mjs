// Run after building the JS playground. Exclude module loading and warm-up.
import { calculate } from "../docs/engine.mjs";
for (const [mode, a, b] of [
  ["expand", "(x+y)^8", ""],
  ["expand", "(x+y+z)^15", ""],
  ["prove", "a*b*c*d*e", "e*d*c*b*a"],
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
  const out = run();
  const points = out.match(/exact interpolation: (\d+)/)?.[1];
  const terms = mode === "expand" ? out.split("\n")[0].split(" + ").length : undefined;
  console.log({mode, a, medianMs: samples[10].toFixed(3), p95Ms: samples[19].toFixed(3), terms, points});
}
