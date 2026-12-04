#!/usr/bin/env python3
"""Write a WinGet manifest for a published Benchhand Windows installer."""

import argparse
import hashlib
from pathlib import Path
import re
from urllib.request import urlopen

PACKAGE = "AnshCantCode.Benchhand"
REPOSITORY = "https://github.com/anshcantcode/benchhand"
SCHEMA = "1.6.0"


def installer_asset(version: str) -> str:
    if not re.fullmatch(r"(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)", version):
        raise ValueError("Expected a release version such as 0.4.3")
    return f"Benchhand_{version}_x64-setup.exe"


def installer_checksum(checksums: str, asset: str) -> str:
    rows = [
        match[1].upper()
        for line in checksums.splitlines()
        if (match := re.fullmatch(r"([0-9A-Fa-f]{64}) [ *](.+)", line))
        and match[2] == asset
    ]
    if len(rows) != 1:
        raise ValueError(f"Expected one valid checksum for {asset} in SHA256SUMS.txt")
    return rows[0]


def write_manifests(version: str, output: Path, checksums: str, binary: Path) -> None:
    asset = installer_asset(version)
    checksum = installer_checksum(checksums, asset)
    digest = hashlib.sha256()
    with binary.open("rb") as installer:
        if installer.read(2) != b"MZ":
            raise ValueError(f"{binary} is not a Windows executable")
        installer.seek(0)
        for chunk in iter(lambda: installer.read(1024 * 1024), b""):
            digest.update(chunk)
    if digest.hexdigest().upper() != checksum:
        raise ValueError(f"Downloaded {asset} does not match SHA256SUMS.txt")

    folder = output / "a" / "AnshCantCode" / "Benchhand" / version
    folder.mkdir(parents=True, exist_ok=True)
    shared = f'PackageIdentifier: {PACKAGE}\nPackageVersion: "{version}"\n'
    for kind, suffix, contents in (
        ("version", "", "DefaultLocale: en-US\n"),
        (
            "installer",
            ".installer",
            f"""InstallerType: nullsoft
Installers:
- Architecture: x64
  InstallerUrl: {REPOSITORY}/releases/download/v{version}/{asset}
  InstallerSha256: "{checksum}"
""",
        ),
        (
            "defaultLocale",
            ".locale.en-US",
            f"""PackageLocale: en-US
Publisher: AnshCantCode
PublisherUrl: https://github.com/anshcantcode
PackageName: Benchhand
PackageUrl: {REPOSITORY}
License: Apache-2.0
LicenseUrl: {REPOSITORY}/blob/v{version}/LICENSE
ShortDescription: A local-first team of AI teammates.
ReleaseNotesUrl: {REPOSITORY}/releases/tag/v{version}
Moniker: benchhand
""",
        ),
    ):
        text = (
            f"# yaml-language-server: $schema=https://aka.ms/winget-manifest.{kind}.{SCHEMA}.schema.json\n"
            f"\n{shared}{contents}ManifestType: {kind}\nManifestVersion: {SCHEMA}\n"
        )
        (folder / f"{PACKAGE}{suffix}.yaml").write_text(text, encoding="utf-8")


def download(url: str, into: Path) -> None:
    with urlopen(url, timeout=60) as response, into.open("wb") as output:
        for chunk in iter(lambda: response.read(1024 * 1024), b""):
            output.write(chunk)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("version", help="Published Benchhand version without the v prefix")
    parser.add_argument("--output", type=Path, required=True, help="Output manifests folder")
    parser.add_argument("--assets", type=Path, help="Use a local folder of release assets; do not download")
    args = parser.parse_args()
    try:
        asset = installer_asset(args.version)
        if args.assets:
            write_manifests(args.version, args.output, (args.assets / "SHA256SUMS.txt").read_text(), args.assets / asset)
        else:
            from tempfile import TemporaryDirectory

            with TemporaryDirectory(prefix="benchhand-winget-") as temp:
                temp = Path(temp)
                base = f"{REPOSITORY}/releases/download/v{args.version}"
                download(f"{base}/SHA256SUMS.txt", temp / "SHA256SUMS.txt")
                download(f"{base}/{asset}", temp / asset)
                write_manifests(args.version, args.output, (temp / "SHA256SUMS.txt").read_text(), temp / asset)
    except (ValueError, OSError) as error:
        parser.exit(1, f"{error}\n")


if __name__ == "__main__":
    main()
