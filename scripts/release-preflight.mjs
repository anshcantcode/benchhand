import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const root = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");
const packageName = "benchhand";

function quotedField(block, key) {
  for (const line of block.split(/\r?\n/)) {
    const match = line.match(/^\s*([a-z]+)\s*=\s*"([^"]+)"\s*(?:#.*)?$/);
    if (match?.[1] === key) return match[2];
  }
}

export function checkRelease({ pkg, npmLock, cargo, cargoLock, tauri, changelog, tag }) {
  const cargoPackage = cargo.split(/^\s*\[package\]\s*$/m)[1]?.split(/^\s*\[/m)[0] ?? "";
  const lockPackage = cargoLock.split(/^\s*\[\[package\]\]\s*$/m).slice(1)
    .find((block) => quotedField(block, "name") === packageName) ?? "";
  const versions = {
    "package.json": pkg.version,
    "package-lock.json": npmLock.version,
    "package-lock.json (root package)": npmLock.packages?.[""]?.version,
    "src-tauri/Cargo.toml": quotedField(cargoPackage, "version"),
    "src-tauri/Cargo.lock": quotedField(lockPackage, "version"),
    "src-tauri/tauri.conf.json": tauri.version,
  };
  const problems = [];
  const expected = tag ? tag.slice(1) : pkg.version;
  if (tag && !/^v\d+\.\d+\.\d+(?:-[\da-z.-]+)?$/i.test(tag)) {
    problems.push(`Invalid release tag: ${tag}`);
  }
  if (typeof expected !== "string" || !expected) {
    problems.push("Missing Benchhand version in package.json");
  }
  for (const [file, version] of Object.entries(versions)) {
    if (!version || version !== expected) {
      problems.push(`${file}: expected ${expected ?? "<version>"}, found ${version ?? "<missing>"}`);
    }
  }
  const lines = changelog.split(/\r?\n/);
  const heading = tag ? `## [${expected}]` : "";
  if (heading) {
    const start = lines.findIndex((line) => line === heading || line.startsWith(`${heading} - `));
    const end = start < 0 ? -1 : lines.findIndex((line, i) => i > start && line.startsWith("## ["));
    if (start < 0 || !lines.slice(start + 1, end < 0 ? undefined : end)
      .some((line) => line.trim() && !line.trimStart().startsWith("#"))) {
      problems.push(`CHANGELOG.md needs release notes under ${heading}`);
    }
  }
  return problems;
}

async function main() {
  const paths = ["package.json", "package-lock.json", "src-tauri/Cargo.toml",
    "src-tauri/Cargo.lock", "src-tauri/tauri.conf.json", "CHANGELOG.md"];
  const [pkg, npmLock, cargo, cargoLock, tauri, changelog] = await Promise.all(paths.map(read));
  const tag = process.env.GITHUB_REF_TYPE === "tag" ? process.env.GITHUB_REF_NAME : undefined;
  if (process.env.GITHUB_REF_TYPE === "tag" && !tag) {
    throw new Error("GitHub did not supply a release tag.");
  }
  const problems = checkRelease({
    pkg: JSON.parse(pkg), npmLock: JSON.parse(npmLock), cargo, cargoLock,
    tauri: JSON.parse(tauri), changelog, tag,
  });
  if (problems.length) {
    console.error(problems.join("\n"));
    process.exitCode = 1;
  } else {
    console.log(`Benchhand version check passed${tag ? ` for ${tag}` : ""}.`);
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  await main();
}
