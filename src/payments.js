import axios from "axios";
export async function payWithLocus({ apiKey, base, fromAccount, toAccount, amount, memo }) {
  if (!apiKey || !base || !fromAccount || !toAccount) {
    await new Promise(r => setTimeout(r, 600));
    return { id: "mock_pay_" + Math.random().toString(36).slice(2, 8), status: "succeeded", mock: true };
  }
  const res = await axios.post(`${base}/payments`, {
    source_account: fromAccount, destination_account: toAccount, asset: "USDC",
    amount: amount.toFixed(2), memo: memo || "Sonetto lunch"
  }, { headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" } });
  return res.data;
}
