# Flatpak developer package

This x86-64 packaging preview wraps the published v0.4.3 Debian bundle in the GNOME 50 runtime, which supplies WebKitGTK 4.1. The manifest pins the exact release asset digest. The **Flatpak package** GitHub Actions workflow builds a downloadable `Benchhand-x86_64.flatpak` bundle, without publishing it.

Build and try it locally on a Linux desktop with Flatpak and flatpak-builder:

```sh
cd packaging/flatpak
flatpak remote-add --user --if-not-exists flathub https://dl.flathub.org/repo/flathub.flatpakrepo
flatpak install --user flathub org.gnome.Platform//50 org.gnome.Sdk//50
flatpak-builder --user --arch=x86_64 --force-clean --repo=repo build io.github.anshcantcode.benchhand.yml
flatpak build-bundle repo Benchhand-x86_64.flatpak io.github.anshcantcode.benchhand \
  --runtime-repo=https://dl.flathub.org/repo/flathub.flatpakrepo
flatpak install --user Benchhand-x86_64.flatpak
flatpak run io.github.anshcantcode.benchhand
```

The sandbox allows network access for configured models and services, talks to the desktop keyring, and has no blanket home-directory access. Test folder access through the system picker. Host CLI processes, system startup, global shortcuts, and desktop capture/input do not have the same access as a native package and are not supported by this preview. Use the native package for those workflows. To try the packaged CLI inside the same sandbox, replace the last command with `flatpak run --command=benchhand-terminal io.github.anshcantcode.benchhand help`.

## Before a Flathub submission

The current artifact is for sideload testing only, not a Flathub submission. Convert the release-binary recipe to an offline source build with pinned Rust and npm dependencies, review the keyring and desktop sandbox permissions, and verify the app on a real Linux desktop. See [Flathub's packaging requirements](https://docs.flathub.org/docs/for-app-authors/requirements).
