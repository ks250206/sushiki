import { calculate } from "./engine.mjs";
self.onmessage = ({ data }) => {
  try {
    self.postMessage(calculate(...data));
  } catch {
    self.postMessage(
      "エラー\n計算の上限を超えました。式を短くしてみてください。",
    );
  }
};
