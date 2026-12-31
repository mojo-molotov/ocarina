"""Read a release back, as a user gets it: PyPI, npm and the books.

    python tooling/published.py 1.2.0 dist
    python tooling/published.py dashboard dist    the dashboard alone: npm

The registries can take minutes to serve a new version: it tries again before it fails.
"""

import base64
import hashlib
import json
import sys
import tarfile
import time
import urllib.request
from pathlib import Path

SITE = "https://mojo-molotov.github.io/ocarina"
ATTEMPTS = 10
PAUSE_S = 60


def fetch(url: str) -> bytes:
    """Read a page, and never an old copy of it."""
    request = urllib.request.Request(  # noqa: S310
        url, headers={"Cache-Control": "no-cache"}
    )
    with urllib.request.urlopen(request, timeout=30) as answer:  # noqa: S310
        return bytes(answer.read())


def npm_identity(file: Path) -> tuple[str, str]:
    """Read the name and the version in a packed npm package: they are its own."""
    with tarfile.open(file) as packed:
        manifest = packed.extractfile("package/package.json")
        if manifest is None:
            msg = f"{file} has no package.json."
            raise ValueError(msg)
        package = json.load(manifest)
    return package["name"], package["version"]


def missing_on_npm(dist: Path) -> list[str]:
    """Say what npm does not serve yet, or serves from another file."""
    found: list[str] = []
    for file in sorted((dist / "npm").iterdir()):
        name, own_version = npm_identity(file)
        path = f"{name.replace('/', '%2f')}/{own_version}"
        package = json.loads(fetch(f"https://registry.npmjs.org/{path}"))
        digest = base64.b64encode(hashlib.sha512(file.read_bytes()).digest()).decode()
        if package["dist"]["integrity"] != f"sha512-{digest}":
            found.append(f"npm: {file.name}")
        # The proof of where the file was built: the approval on npm must not lose it.
        if not package["dist"].get("attestations", {}).get("provenance"):
            found.append(f"npm: the provenance of {file.name}")
    return found


def missing(version: str, dist: Path) -> list[str]:
    """Say what is not online yet, or is not the file that was verified."""
    found: list[str] = []

    served = json.loads(fetch(f"https://pypi.org/pypi/ocarina/{version}/json"))
    digests = {file["filename"]: file["digests"]["sha256"] for file in served["urls"]}
    found.extend(
        f"PyPI: {file.name}"
        for file in sorted((dist / "python").iterdir())
        if digests.get(file.name) != hashlib.sha256(file.read_bytes()).hexdigest()
    )

    found += missing_on_npm(dist)

    if json.loads(fetch(f"{SITE}/version.json"))["release"] != version:
        found.append("the books of this version")
    found.extend(
        f"the {book}"
        for book in ("melody", "symphony")
        if b"Ocarina" not in fetch(f"{SITE}/{book}/")
    )
    return found


def main() -> int:
    """Try until everything is there."""
    version, dist = sys.argv[1], Path(sys.argv[2])
    for attempt in range(1, ATTEMPTS + 1):
        try:
            found = (
                missing_on_npm(dist)
                if version == "dashboard"
                else missing(version, dist)
            )
        except OSError as error:
            found = [f"{getattr(error, 'url', '') or ''} {error}".strip()]
        if not found:
            where = "npm" if version == "dashboard" else "PyPI, npm and the books"
            print(f"{version} is online: {where}.")
            return 0
        print(f"Attempt {attempt}, not there yet: {', '.join(found)}", flush=True)
        if attempt < ATTEMPTS:
            time.sleep(PAUSE_S)
    return 1


if __name__ == "__main__":
    sys.exit(main())
