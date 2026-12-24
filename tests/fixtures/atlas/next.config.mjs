import { mkdirSync, writeFileSync } from "node:fs";
const letters = [..."abcdefghijklmnopqrstuvwxyz"];
const codes = letters.flatMap((a) => letters.map((b) => a + b));
const names = {};
for (const language of Intl.DisplayNames.supportedLocalesOf(codes)) {
  const formatter = new Intl.DisplayNames(language, {
    type: "region",
    fallback: "none",
  });
  for (const code of codes) {
    const key = code.toUpperCase();
    const label = formatter.of(key);
    if (label) (names[key] ??= {})[language] = label;
  }
}
mkdirSync("public", { recursive: true });
writeFileSync(
  "public/regions.js",
  "window.regions=" + JSON.stringify(names) + ";",
);
export default { output: "export", experimental: { cpus: 1 } };
