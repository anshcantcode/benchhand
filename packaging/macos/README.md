# macOS developer preview

Use macOS 13 or newer, Xcode command-line tools, stable Rust and Node.js 22 or newer:

```sh
xcode-select --install  # once, if the tools are not installed
npm ci
npm run build:macos
```

The **macOS preview** GitHub Actions job also builds and checks the DMG on a macOS runner. The `benchhand-macos-aarch64-preview` artifact is an unsigned Apple Silicon development build. CI checks that both bundled executables are arm64 and that the app bundle version matches the project. Intel Macs, older macOS versions, and real desktop behavior still need separate testing. For a local build, open the resulting DMG from `src-tauri/target/release/bundle/dmg` and move Benchhand to Applications.

## Desktop smoke checklist

Run this checklist on a real logged-in macOS desktop; packaging CI does not grant Screen Recording, Accessibility or login-item access to itself.

1. With Benchhand unlisted in **System Settings → Privacy & Security**, use **Computer** to enable screen access but not input. Decline the system permission first: Benchhand should explain which permission is missing and should not enable access. Grant **Screen Recording** (called **Screen & System Audio Recording** on newer macOS releases), reopen Benchhand if macOS asks, and try again. Capture a display with a harmless window open.
2. Enable input. Decline **Accessibility** first and check that input stays off. Grant it, enable input again, and approve a harmless click or keystroke in a throwaway document. Revoke access from the tray’s **Stop computer control** menu and confirm an input action cannot run.
3. Enable tray background work, then close the window. Use **Open Benchhand** from the menu bar to reopen it. **Quit Benchhand** should exit.
4. Enable startup in **Preferences**, sign out and back in, and confirm Benchhand starts. Turn startup off and confirm that the login item no longer starts it.
5. Check the bundled CLI and credential sharing: with Benchhand open, run `/Applications/Benchhand.app/Contents/MacOS/benchhand-terminal team`. Confirm it lists your teammates; approve any Keychain prompt for the installed Benchhand executables.
