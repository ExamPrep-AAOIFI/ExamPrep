#!/usr/bin/env node
/*
 * Checks every text/background colour pair in app/globals.css against
 * WCAG AA, in every base theme (Ivory, White, Dark, Night) and every
 * accent (StudyHub and each data-accent block). Our own code: it reads the
 * OKLCH tokens, converts them to sRGB and works out the contrast ratio.
 *
 *   node scripts/check-contrast.mjs        # prints failures, exits 1 if any
 *   node scripts/check-contrast.mjs --all  # prints every pair
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const css = readFileSync(path.join(root, "app/globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** Every top-level rule's custom properties, by selector (merged if repeated). */
function readBlocks(text) {
  const blocks = new Map();
  const rule = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = rule.exec(text))) {
    const selector = m[1].split(";").pop().trim();
    const vars = blocks.get(selector) ?? {};
    for (const d of m[2].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) vars[d[1]] = d[2].trim();
    blocks.set(selector, vars);
  }
  return blocks;
}

const blocks = readBlocks(css);
const block = (sel) => blocks.get(sel) ?? {};

const THEMES = {
  ivory: [":root"],
  white: [":root", ".theme-white"],
  dark: [":root", ".dark"],
  night: [":root", ".dark", ".theme-night"],
};
const DARK = new Set(["dark", "night"]);
const accents = [...blocks.keys()]
  .map((s) => s.match(/^html\[data-accent="([\w-]+)"\]$/)?.[1])
  .filter(Boolean);

/* ── OKLCH → sRGB → relative luminance ─────────────────────────────── */
function oklchToLinearRgb(L, C, h) {
  const a = C * Math.cos((h * Math.PI) / 180);
  const b = C * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((v) => Math.min(1, Math.max(0, v)));
}
function luminance(value) {
  const m = value.match(/^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)\s*(?:\/\s*[\d.]+%?\s*)?\)$/);
  if (!m) return null;
  const L = m[2] ? Number(m[1]) / 100 : Number(m[1]);
  const [r, g, b] = oklchToLinearRgb(L, Number(m[3]), Number(m[4]));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/* ── Pairs: [text, background, minimum ratio] ──────────────────────── */
const PAIRS = [
  ["foreground", "background", 4.5],
  ["foreground", "card", 4.5],
  ["foreground", "muted", 4.5],
  ["foreground", "surface-raised", 4.5],
  ["heading", "background", 4.5],
  ["heading", "card", 4.5],
  ["heading", "surface-raised", 4.5],
  ["muted-foreground", "background", 4.5],
  ["muted-foreground", "card", 4.5],
  ["muted-foreground", "surface-raised", 4.5],
  ["primary", "background", 4.5],
  ["primary", "card", 4.5],
  ["primary", "surface-raised", 4.5],
  ["primary-foreground", "primary", 4.5],
  ["secondary-foreground", "secondary", 4.5],
  ["pill-foreground", "pill", 4.5],
  ["gold-strong", "background", 4.5],
  ["gold-strong", "card", 4.5],
  ["gold-strong", "gold-soft", 4.5],
  ["info-strong", "info-soft", 4.5],
  ["valid-strong", "valid-soft", 4.5],
  ["invalid-strong", "invalid-soft", 4.5],
  ["warning-strong", "warning-soft", 4.5],
  ["note-strong", "note-soft", 4.5],
  // Non-text: the focus ring. (Brand gold on Ivory is decorative only, for
  // bars and borders beside text; gold text uses --gold-strong. BRAND.md.)
  ["ring", "background", 3],
];

function resolve(vars, name, depth = 0) {
  const v = vars[`--${name}`];
  if (v === undefined || depth > 8) return null;
  const ref = v.match(/^var\(--([\w-]+)\)$/);
  return ref ? resolve(vars, ref[1], depth + 1) : v;
}

const all = process.argv.includes("--all");
let failures = 0;
let checked = 0;
for (const [theme, selectors] of Object.entries(THEMES)) {
  for (const accent of ["brand", ...accents]) {
    const vars = Object.assign({}, ...selectors.map(block));
    if (accent !== "brand") {
      Object.assign(vars, block(`html[data-accent="${accent}"]`));
      if (DARK.has(theme)) Object.assign(vars, block(`html.dark[data-accent="${accent}"]`));
    }
    for (const [fg, bg, min] of PAIRS) {
      const a = luminance(resolve(vars, fg) ?? "");
      const b = luminance(resolve(vars, bg) ?? "");
      if (a === null || b === null) {
        console.log(`?  ${theme}/${accent}: can't read --${fg} or --${bg}`);
        failures++;
        continue;
      }
      checked++;
      const r = ratio(a, b);
      const ok = r >= min;
      if (!ok) failures++;
      if (!ok || all) {
        console.log(`${ok ? "ok" : "FAIL"} ${theme}/${accent}: --${fg} on --${bg} ${r.toFixed(2)} (needs ${min})`);
      }
    }
  }
}
console.log(
  `${checked} pairs checked in ${Object.keys(THEMES).length} themes × ${accents.length + 1} accents: ${failures ? `${failures} failed` : "all pass WCAG AA"}.`,
);
process.exit(failures ? 1 : 0);
