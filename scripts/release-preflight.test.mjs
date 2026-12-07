import assert from "node:assert/strict";
import { test } from "node:test";
import { checkRelease } from "./release-preflight.mjs";

const fixture = () => ({
  pkg: { version: "0.4.3" },
  npmLock: { version: "0.4.3", packages: { "": { version: "0.4.3" } } },
  cargo: '[package]\nname = "benchhand"\nversion = "0.4.3"\n\n[dependencies]\n',
  cargoLock: '[[package]]\nname = "another"\nversion = "0.4.4"\n\n[[package]]\nname = "benchhand"\nversion = "0.4.3"\n',
  tauri: { version: "0.4.3" },
  changelog: "# Changelog\n\n## [0.4.3] - 2026-10-27\n### Fixed\n- A bug.\n\n## [0.4.2]\n- Older change.\n",
});

test("checks consistent manifests on a branch and a tagged release", () => {
  assert.deepEqual(checkRelease(fixture()), []);
  assert.deepEqual(checkRelease({ ...fixture(), tag: "v0.4.3" }), []);
});

test("rejects Cargo, npm lockfile and Tauri version drift with file names", () => {
  const input = fixture();
  input.cargoLock = input.cargoLock.replace('version = "0.4.3"', 'version = "0.4.4"');
  input.npmLock.packages[""].version = "0.4.4";
  delete input.tauri.version;
  const result = checkRelease(input);
  assert.equal(result.length, 3);
  assert.match(result[0], /^package-lock\.json \(root package\):/);
  assert.match(result[1], /^src-tauri\/Cargo\.lock:/);
  assert.match(result[2], /^src-tauri\/tauri\.conf\.json:/);
});

test("rejects tags that disagree with manifests or omit release notes", () => {
  assert.match(checkRelease({ ...fixture(), tag: "v0.4.4" })[0], /expected 0.4.4/);
  const result = checkRelease({
    ...fixture(), tag: "v0.4.3",
    changelog: "## [0.4.3]\n\n### Fixed\n\n## [0.4.2]\n- Older change.\n",
  });
  assert.deepEqual(result, ["CHANGELOG.md needs release notes under ## [0.4.3]"]);
});
