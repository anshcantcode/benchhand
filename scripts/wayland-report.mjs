import { spawnSync } from "node:child_process";

if (process.platform !== "linux") {
  console.error("Run this report in the Linux desktop session where Benchhand runs.");
  process.exitCode = 1;
} else {
  const probe = (command, args) => {
    const { error, status, stdout } = spawnSync(command, args, {
      encoding: "utf8", timeout: 5_000, maxBuffer: 512 * 1024,
    });
    if (error?.code === "ENOENT") return { status: "tool not installed" };
    if (error?.code === "ETIMEDOUT") return { status: "timed out" };
    if (error || status !== 0) return { status: "unavailable" };
    return { status: "queried", stdout };
  };

  const session = ["x11", "wayland", "tty"].includes(process.env.XDG_SESSION_TYPE)
    ? process.env.XDG_SESSION_TYPE : "other or unset";
  const knownDesktops = ["cosmic", "gnome", "hyprland", "kde", "niri", "sway", "wlroots", "xfce"];
  const desktop = (process.env.XDG_CURRENT_DESKTOP || "").toLowerCase().split(":")
    .filter((entry) => knownDesktops.includes(entry));
  console.log(`Session: ${session}`);
  console.log(`Desktop: ${[...new Set(desktop)].join(", ") || "other or unset"}`);
  console.log(`Wayland socket variable: ${process.env.WAYLAND_DISPLAY ? "set" : "unset"}`);
  console.log(`X11 display variable: ${process.env.DISPLAY ? "set" : "unset"}`);

  const portal = probe("gdbus", [
    "introspect", "--session", "--dest", "org.freedesktop.portal.Desktop",
    "--object-path", "/org/freedesktop/portal/desktop",
  ]);
  console.log(`Desktop portal: ${portal.status}`);
  for (const name of ["Screenshot", "ScreenCast", "RemoteDesktop"]) {
    const advertised = new RegExp(`^\\s*interface org\\.freedesktop\\.portal\\.${name}\\s*\\{`, "m");
    console.log(`${name}: ${portal.status !== "queried" ? "unknown"
      : advertised.test(portal.stdout) ? "advertised" : "not advertised"}`);
  }

  const wayland = session === "wayland" || Boolean(process.env.WAYLAND_DISPLAY);
  if (wayland) {
    const globals = probe("wayland-info", []);
    console.log(`Wayland registry: ${globals.status}`);
    for (const name of [
      "zwlr_screencopy_manager_v1", "zwlr_virtual_pointer_manager_v1",
      "zwp_virtual_keyboard_manager_v1", "zwp_input_method_manager_v2",
    ]) {
      const advertised = new RegExp(`^interface: '${name}'(?:,|\\s|$)`, "m");
      console.log(`${name}: ${globals.status !== "queried" ? "unknown"
        : advertised.test(globals.stdout) ? "advertised" : "not advertised"}`);
    }
  }

  console.log("No capture, input, or portal permission requests were made.");
}
