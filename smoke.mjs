import "dotenv/config";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

console.log("CWD:", process.cwd());
console.log(".env present:", fs.existsSync(path.join(process.cwd(), ".env")));
const key = process.env.GOOGLE_PLACES_API_KEY || "";
console.log("GOOGLE_PLACES_API_KEY loaded:", !!key);
if (key) console.log("Key mask:", key.slice(0, 6) + "..." + key.slice(-4));
