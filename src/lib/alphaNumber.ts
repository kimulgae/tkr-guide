export function suffixToTier(suffix: string): number {
  if (!suffix) return 0;
  let tier = 0;
  const up = suffix.toUpperCase();
  for (let i = 0; i < up.length; i++) {
    const code = up.charCodeAt(i);
    if (code < 65 || code > 90) return 0;
    tier = tier * 26 + (code - 64);
  }
  return tier;
}

export function tierToSuffix(tier: number): string {
  if (tier <= 0) return "";
  let s = "";
  let n = tier;
  while (n > 0) {
    n -= 1;
    s = String.fromCharCode(65 + (n % 26)) + s;
    n = Math.floor(n / 26);
  }
  return s;
}

export function parseAlphaNumber(
  input: string | number,
  unitBase: 1000 | 10000 = 1000
): number {
  if (typeof input === "number") return Number.isFinite(input) ? input : 0;
  const cleaned = String(input ?? "").replace(/,/g, "").trim();
  const m = cleaned.match(/^([+-]?\d+(?:\.\d+)?)\s*([a-zA-Z]*)$/);
  if (!m) return 0;
  const num = parseFloat(m[1]);
  const tier = suffixToTier(m[2]);
  return num * Math.pow(unitBase, tier);
}

export function formatAlphaNumber(
  val: number,
  unitBase: 1000 | 10000 = 1000
): string {
  if (!Number.isFinite(val) || val === 0) return "0";
  const sign = val < 0 ? "-" : "";
  const abs = Math.abs(val);
  if (abs < unitBase) {
    return (
      sign +
      (abs >= 100
        ? Math.round(abs).toLocaleString("ko-KR")
        : abs.toFixed(1).replace(/\.0$/, ""))
    );
  }
  const tier = Math.floor(Math.log(abs) / Math.log(unitBase));
  const scaled = abs / Math.pow(unitBase, tier);
  return `${sign}${scaled.toFixed(2).replace(/\.?0+$/, "")}${tierToSuffix(tier)}`;
}
