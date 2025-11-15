export const DEFAULTS = { cuisine: "chinese", budget: 15, basicPriceByLevel: { 1: 10, 2: 15, 3: 22 } };
export function decideAmountFromPriceLevel(priceLevel) {
  const lvl = String(priceLevel || "1"); return DEFAULTS.basicPriceByLevel[lvl] || DEFAULTS.basicPriceByLevel[1];
}
