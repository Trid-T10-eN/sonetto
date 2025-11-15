#!/usr/bin/env node
import "dotenv/config";
import yargs from "yargs";
import { hideBin } from "yargs/helpers";
import readlineSync from "readline-sync";
import chalk from "chalk";

import { resolveLatLng, findTopPlaces } from "./places.js";
import { DEFAULTS, decideAmountFromPriceLevel } from "./state.js";
import { payWithLocus } from "./payments.js";
import { speakWithClaude } from "./claude.js";

const argv = await yargs(hideBin(process.argv))
  .command("$0 [prompt]", "Get lunch; optionally pay", y =>
    y.positional("prompt", { type: "string", default: "get me lunch" })
     .option("lat", { type: "number", describe: "Latitude (optional)" })
     .option("lng", { type: "number", describe: "Longitude (optional)" })
     .option("cuisine", { type: "string", describe: "Cuisine (e.g., mexican, chinese)" })
     .option("pay", { type: "boolean", default: false })
     .option("amount", { type: "number" })
  )
  .help().alias("h","help")
  .parse();

const { prompt, lat, lng, cuisine, pay: wantPay, amount: amountOverride } = argv;

const GOOGLE_KEY = process.env.GOOGLE_PLACES_API_KEY || "";
const LOCUS = {
  base: process.env.LOCUS_BASE || "https://api.locus.money/v1",
  key: process.env.LOCUS_API_KEY || "",
  from: process.env.LOCUS_SOURCE_ACCOUNT || process.env.LOCUS_FROM_ACCOUNT || "",
  to: process.env.LOCUS_MERCHANT_ACCOUNT || process.env.LOCUS_TO_ACCOUNT || ""
};
const CLAUDE_ON = !!process.env.ANTHROPIC_API_KEY;

function inferCuisine(str) {
  const s = String(str || "").toLowerCase();
  if (/mexican/.test(s)) return "mexican";
  if (/chinese|szechuan|sichuan/.test(s)) return "chinese";
  if (/japanese|sushi/.test(s)) return "japanese";
  if (/indian/.test(s)) return "indian";
  if (/thai/.test(s)) return "thai";
  if (/italian|pizza/.test(s)) return "italian";
  if (/korean/.test(s)) return "korean";
  if (/mediterranean|greek/.test(s)) return "mediterranean";
  return DEFAULTS.cuisine; // fallback
}

async function say(text) {
  if (!CLAUDE_ON) return text;
  return (await speakWithClaude(`Rephrase succinctly, friendly: ${text}`)) || text;
}

(async () => {
  // 1) Resolve location (uses Google Geolocation if no lat/lng passed)
  const { lat: LAT, lng: LNG } = await resolveLatLng({
    lat: Number.isFinite(Number(lat)) ? Number(lat) : undefined,
    lng: Number.isFinite(Number(lng)) ? Number(lng) : undefined,
    googleKey: GOOGLE_KEY
  });

  const CUISINE = cuisine?.trim() || inferCuisine(prompt);

  console.log(chalk.bold.blue("Sonetto • agentic lunch\n"));
  console.log(chalk.gray(`Prompt: ${prompt}`));
  console.log(chalk.gray(`Location: ${LAT.toFixed(5)}, ${LNG.toFixed(5)}`));
  console.log(chalk.gray(`Cuisine: ${CUISINE}`));
  console.log(chalk.gray(`Google: on  |  Claude: ${CLAUDE_ON ? "on" : "off"}  |  Locus: ${wantPay ? "requested" : "off"}`));

  // 2) Confirm cuisine/budget
  const ask = await say(`Shall I look for ${CUISINE} around $${DEFAULTS.budget}?`);
  const ok = readlineSync.keyInYNStrict(`\nSonetto: ${ask}`);
  const chosenCuisine = ok ? CUISINE : (readlineSync.question("Sonetto: What cuisine would you like? ").trim() || CUISINE);

  // 3) Search top N
  console.log(chalk.blue(`\nSearching nearby ${chosenCuisine}...`));
  const places = await findTopPlaces({ lat: LAT, lng: LNG, cuisine: chosenCuisine, googleKey: GOOGLE_KEY, limit: 5 });

  console.log(chalk.green("\nTop nearby options:"));
  places.forEach((p, i) => {
    const distKm = Number.isFinite(p.distance_m) ? (p.distance_m / 1000).toFixed(2) : "—";
    const price = "$".repeat(p.priceLevel || 1);
    console.log(`${i+1}. ${p.name}  •  ${p.rating}★  •  ${distKm} km  •  ${price}  •  ${p.address}`);
  });

  let idx = readlineSync.questionInt(`\nSonetto: Pick a number (1–${places.length}): `);
  if (!Number.isFinite(idx) || idx < 1 || idx > places.length) idx = 1;
  const bestPlace = places[idx - 1];

  const distKm = Number.isFinite(bestPlace.distance_m) ? (bestPlace.distance_m / 1000).toFixed(2) : "—";
  const line = await say(`I found ${bestPlace.name}, rated ${bestPlace.rating}, about ${distKm} km away. Want to try it?`);
  const go = readlineSync.keyInYNStrict(`\nSonetto: ${line}`);
  if (!go) {
    console.log(chalk.cyan("Okay, maybe later."));
    process.exit(0);
  }

  const amount = Number.isFinite(amountOverride) ? amountOverride : decideAmountFromPriceLevel(bestPlace.priceLevel);
  console.log(chalk.gray(`Estimated total: $${amount}`));

  if (!wantPay) {
    console.log(chalk.yellow("\nPreview mode (no payment)."));
    console.log(chalk.green(`Selected: ${bestPlace.name}`));
    process.exit(0);
  }

  const confirm = readlineSync.keyInYNStrict(`\nSonetto: Confirm payment of $${amount.toFixed(2)} to ${bestPlace.name}?`);
  if (!confirm) {
    console.log(chalk.cyan("Payment cancelled."));
    process.exit(0);
  }

  console.log(chalk.blue("\nPaying via Locus..."));
  const receipt = await payWithLocus({
    apiKey: LOCUS.key,
    base: LOCUS.base,
    fromAccount: LOCUS.from,
    toAccount: LOCUS.to,
    amount,
    memo: `Sonetto lunch at ${bestPlace.name}`
  });

  console.log(receipt?.mock ? chalk.yellow(`(Mock) Paid. Receipt: ${receipt.id}`) : chalk.green(`Paid ✅  Receipt: ${receipt.id}`));
  process.exit(0);
})();
