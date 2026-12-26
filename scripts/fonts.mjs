// Copies the self-hosted font files the site uses out of node_modules.
import fs from "node:fs";
const want = { martel: [400, 700, 800], mukta: [400, 600, 700], poppins: [400, 600, 700], newsreader: [400, 600, 700], "public-sans": [400, 600, 700] };
fs.mkdirSync("public/fonts", { recursive: true });
for (const [f, weights] of Object.entries(want)) for (const w of weights) for (const s of ["latin", "devanagari"]) {
  const n = `${f}-${s}-${w}-normal.woff2`, src = `node_modules/@fontsource/${f}/files/${n}`;
  if (fs.existsSync(src)) fs.copyFileSync(src, `public/fonts/${n}`);
}
