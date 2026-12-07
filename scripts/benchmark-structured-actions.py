"""Compare two Benchhand revisions against a loopback OpenAI-compatible model."""
import argparse
import json
import shutil
import socket
import subprocess
import sys
import tempfile
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent.parent
CASES = ("astronomy", "workshop", "weather", "music", "garden")
MANIFEST = """[package]
name = "structured-action-benchmark"
version = "0.0.0"
edition = "2021"

[dependencies]
reqwest = { version = "0.12", default-features = false, features = ["json", "rustls-tls"] }
serde_json = "1"
tokio = { version = "1", features = ["macros", "rt", "sync"] }
uuid = { version = "1", features = ["v4"] }
"""


def git(*args):
    return subprocess.check_output(["git", "-C", str(ROOT), *args])


def commit(revision):
    return git("rev-parse", "--verify", "--end-of-options", f"{revision}^{{commit}}").decode().strip()


def check_endpoint(endpoint):
    url = urlsplit(endpoint)
    if (url.scheme != "http" or url.hostname not in ("127.0.0.1", "::1")
            or url.username is not None or url.query or url.fragment
            or url.path.rstrip("/") != "/v1" or url.port is None):
        raise ValueError("Use a loopback endpoint, e.g. http://127.0.0.1:11434/v1.")
    with socket.create_connection((url.hostname, url.port), timeout=3):
        pass


def build(work, label, revision):
    project = work / label
    src = project / "src"
    (src / "services").mkdir(parents=True)
    (project / "Cargo.toml").write_text(MANIFEST, encoding="utf-8")
    # Seed Cargo with this revision's lockfile. Cargo then replaces the desktop
    # package entry and removes dependencies outside the HTTP adapter.
    (project / "Cargo.lock").write_bytes(git("show", f"{revision}:src-tauri/Cargo.lock"))
    (src / "main.rs").write_bytes(
        Path(__file__).with_name("benchmark-structured-actions.rs").read_bytes()
    )
    for file in ("services.rs", "services/anthropic.rs"):
        (src / file).write_bytes(git("show", f"{revision}:src-tauri/src/{file}"))
    build_target = work / "target"
    subprocess.run(
        ["cargo", "build", "--quiet", "--target-dir", str(build_target)],
        cwd=project, check=True,
    )
    name = (
        "structured-action-benchmark.exe" if sys.platform == "win32"
        else "structured-action-benchmark"
    )
    binary = project / name
    shutil.copy2(build_target / "debug" / name, binary)
    return binary


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("baseline", help="baseline Git commit or ref")
    parser.add_argument("candidate", help="candidate Git commit or ref")
    parser.add_argument("--model", required=True, help="model ID served by the local endpoint")
    parser.add_argument("--endpoint", default="http://127.0.0.1:11434/v1")
    parser.add_argument("--case", metavar="CASE", action="append", choices=CASES,
                        help="case to run, repeatable; default is all five")
    args = parser.parse_args()
    cases = list(dict.fromkeys(args.case or CASES))
    check_endpoint(args.endpoint)
    revisions = {label: commit(getattr(args, label)) for label in ("baseline", "candidate")}
    print(json.dumps({"revisions": revisions, "model": args.model, "cases": cases}), flush=True)
    with tempfile.TemporaryDirectory(prefix="benchhand-actions-") as tmp:
        binaries = {
            label: build(Path(tmp), label, revision) for label, revision in revisions.items()
        }
        scores = dict.fromkeys(binaries, 0)
        for index, case in enumerate(cases):
            # Alternate ordering so one revision doesn't always run first.
            labels = ("baseline", "candidate") if index % 2 == 0 else ("candidate", "baseline")
            for label in labels:
                result = subprocess.check_output(
                    [str(binaries[label]), args.endpoint, args.model, case], text=True
                )
                record = json.loads(result)
                scores[label] += int(record["passed"])
                print(json.dumps({"case": case, "revision": label, **record}), flush=True)
        print(json.dumps({"passed": scores, "trials_per_revision": len(cases)}))


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, subprocess.CalledProcessError) as exc:
        sys.exit(f"Benchmark interrupted; no comparison summary: {exc}")
