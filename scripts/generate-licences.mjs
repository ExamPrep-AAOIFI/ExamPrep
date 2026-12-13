/*
 * Lists every production dependency (direct and indirect) with its version,
 * licence, link and licence text, for Profile → About → Open-source
 * licences. Runs before `next dev` and `next build` (package.json "predev"
 * and "prebuild"); the output is not committed.
 *
 * Uses license-checker-rseidelsohn (BSD-3-Clause), a maintained fork of
 * license-checker.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import * as checker from "license-checker-rseidelsohn";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "lib", "licences", "generated.json");

/** A licence text is only shown when it comes from a real licence file. */
function licenceText(file) {
  if (!file || /readme/i.test(basename(file))) return null;
  try {
    return readFileSync(file, "utf8").replace(/\r\n/g, "\n").trim();
  } catch {
    return null;
  }
}

/** https link to the source, else the npm page. */
function linkFor(name, version, repository) {
  const repo = typeof repository === "string" ? repository.replace(/^git\+/, "").replace(/\.git$/, "") : "";
  if (/^https:\/\//.test(repo)) return repo;
  return `https://www.npmjs.com/package/${name}/v/${version}`;
}

checker.init({ start: root, production: true, excludePrivatePackages: true }, (err, packages) => {
  if (err) {
    console.error("[licences] could not list dependencies:", err.message);
    process.exit(1);
  }
  const list = Object.entries(packages).map(([id, info]) => {
    const at = id.lastIndexOf("@");
    const name = id.slice(0, at);
    const version = id.slice(at + 1);
    const licence = Array.isArray(info.licenses) ? info.licenses.join(" OR ") : String(info.licenses ?? "UNKNOWN");
    return {
      name,
      version,
      licence: licence.replace(/\*$/, ""),
      link: linkFor(name, version, info.repository),
      text: licenceText(info.licenseFile),
    };
  });
  list.sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version));
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify({ generatedAt: new Date().toISOString(), packages: list }));
  console.log(`[licences] ${list.length} production packages listed`);
});
