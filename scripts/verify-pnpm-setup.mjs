import { Buffer } from "node:buffer";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";

const { packageManager } = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8"),
);
const pin = /^pnpm@(\d+\.\d+\.\d+)\+sha512\.([a-f0-9]{128})$/.exec(
  packageManager,
);
if (!pin || !process.env.PNPM_HOME) {
  throw new Error(
    "pnpm setup requires PNPM_HOME and a SHA-512 packageManager pin",
  );
}
const [, version, hash] = pin;
const integrity = "sha512-" + Buffer.from(hash, "hex").toString("base64");

// action-setup v6 strips the hash for self-update. Its pinned bootstrap
// records the selected release and registry integrity in a fresh lockfile.
// Check that format before running pnpm or loading workspace dependencies.
const lines = readFileSync(
  join(process.env.PNPM_HOME, "pnpm-lock.yaml"),
  "utf8",
).split(/\r?\n/);
const selected = lines.indexOf("      pnpm:");
const packages = lines.indexOf("packages:");
const snapshots = lines.indexOf("snapshots:");
const entry = lines.indexOf(`  pnpm@${version}:`);
if (
  selected < 0 ||
  selected !== lines.lastIndexOf("      pnpm:") ||
  lines[selected + 1] !== `        specifier: ${version}` ||
  lines[selected + 2] !== `        version: ${version}` ||
  !(selected < packages && packages < entry && entry < snapshots) ||
  entry !== lines.lastIndexOf(`  pnpm@${version}:`) ||
  lines[entry + 1] !== `    resolution: {integrity: ${integrity}}`
) {
  throw new Error("pnpm setup does not match the reviewed packageManager pin");
}
console.log(`Verified pnpm ${version} resolution and SHA-512 integrity.`);
