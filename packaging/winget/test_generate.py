import hashlib
from pathlib import Path
import tempfile
import unittest

from generate import installer_asset, installer_checksum, write_manifests


class GenerateManifest(unittest.TestCase):
    def test_requires_one_exact_checksum_for_the_nsis_installer(self):
        name = installer_asset("0.4.3")
        good = "b" * 64 + " *" + name
        self.assertEqual(installer_checksum("a" * 64 + "  " + name + ".backup\n" + good, name), "B" * 64)
        for checksums in ("", good + "\n" + good, "a" * 63 + "  " + name):
            with self.subTest(checksums=checksums), self.assertRaises(ValueError):
                installer_checksum(checksums, name)

    def test_verifies_assets_before_writing_the_three_files(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            installer = root / "installer.exe"
            installer.write_bytes(b"MZ synthetic installer")
            name = installer_asset("0.4.3")
            digest = hashlib.sha256(installer.read_bytes()).hexdigest()
            checksums = f"{digest}  {name}\n"
            output = root / "manifests"
            write_manifests("0.4.3", output, checksums, installer)
            files = sorted(output.rglob("*.yaml"))
            self.assertEqual(len(files), 3)
            self.assertIn(digest.upper(), files[0].read_text())
            self.assertIn("InstallerType: nullsoft", files[0].read_text())
            installer.write_bytes(b"MZ modified")
            with self.assertRaisesRegex(ValueError, "does not match"):
                write_manifests("0.4.3", output, checksums, installer)

    def test_rejects_path_or_prerelease_components(self):
        for version in ("v0.4.3", "0.04.3", "0.4.3-rc1", "0.4.3/../", "0.4.3\n"):
            with self.subTest(version=version), self.assertRaises(ValueError):
                installer_asset(version)
