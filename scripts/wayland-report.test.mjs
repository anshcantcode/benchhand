import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("./wayland-report.mjs", import.meta.url));
const shellScript = (directory, name, content) =>
  writeFileSync(join(directory, name), `#!/bin/sh\n${content}\n`, { mode: 0o700 });

test("reports advertised capabilities without exposing raw probe output", {
  skip: process.platform !== "linux",
}, () => {
  const bin = mkdtempSync(join(tmpdir(), "benchhand-wayland-"));
  try {
    shellScript(bin, "gdbus", `
[ "$1" = introspect ] || exit 2
printf '%s\n' 'private detail' '  interface org.freedesktop.portal.Screenshot {' '  interface org.freedesktop.portal.RemoteDesktop2 {'
`);
    shellScript(bin, "wayland-info", `
printf '%s\n' "interface: 'zwlr_virtual_pointer_manager_v1', version: 2, name: 13" 'private display title'
`);
    const result = spawnSync(process.execPath, [script], {
      encoding: "utf8",
      env: { PATH: bin, XDG_SESSION_TYPE: "wayland", XDG_CURRENT_DESKTOP: "KDE:Private",
        WAYLAND_DISPLAY: "/private/socket", DISPLAY: ":23" },
    });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Desktop: kde/);
    assert.match(result.stdout, /Screenshot: advertised/);
    assert.match(result.stdout, /RemoteDesktop: not advertised/);
    assert.match(result.stdout, /zwlr_virtual_pointer_manager_v1: advertised/);
    assert.match(result.stdout, /zwp_virtual_keyboard_manager_v1: not advertised/);
    assert.doesNotMatch(result.stdout, /private|:23/i);
  } finally {
    rmSync(bin, { force: true, recursive: true });
  }
});

test("distinguishes a missing tool from an absent capability and skips Wayland queries on X11", {
  skip: process.platform !== "linux",
}, () => {
  const result = spawnSync(process.execPath, [script], {
    encoding: "utf8", env: { PATH: "", XDG_SESSION_TYPE: "x11" },
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Desktop portal: tool not installed/);
  assert.match(result.stdout, /Screenshot: unknown/);
  assert.doesNotMatch(result.stdout, /Wayland registry:/);
});
