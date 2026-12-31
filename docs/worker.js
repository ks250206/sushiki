import { evaluate } from "./engine.mjs";
self.onmessage = ({ data }) => {
  try {
    self.postMessage(evaluate(...data));
  } catch {
    self.postMessage(
      "エラー\n処理できません。入力と計算量の上限を確認してください。",
    );
  }
};
