// Lets `node --test` run our TypeScript unit tests without extra packages:
// Node strips the types itself; this hook resolves the "@/…" alias and
// extensionless imports ("./draw" → "./draw.ts") the way Next.js does.
// Used by `npm run test` (see package.json).
import { existsSync, statSync } from "node:fs";
import { register } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

if (!globalThis.__studyhubLoader) {
  globalThis.__studyhubLoader = true;
  register(import.meta.url);
}

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const EXTENSIONS = [".ts", ".tsx", "/index.ts"];

function candidate(path) {
  if (existsSync(path) && statSync(path).isFile()) return path;
  for (const ext of EXTENSIONS) if (existsSync(path + ext)) return path + ext;
  return null;
}

export async function resolve(specifier, context, next) {
  if (specifier.startsWith("@/")) {
    const found = candidate(ROOT + specifier.slice(2));
    if (found) return next(pathToFileURL(found).href, context);
  }
  if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL?.startsWith("file:")) {
    const found = candidate(fileURLToPath(new URL(specifier, context.parentURL)));
    if (found) return next(pathToFileURL(found).href, context);
  }
  return next(specifier, context);
}
