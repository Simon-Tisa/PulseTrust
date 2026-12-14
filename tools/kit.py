"""Assemble the offline kit after package.py and the browser screenshot runs.

Run python3 tools/kit.py from PulseTrust, or pass --captures to read another
screenshot directory. No browser, network access, or nonstandard packages needed.
"""
import argparse
from filecmp import cmp
from pathlib import Path
from shutil import copyfile
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1]
RELEASE = ROOT / "release"
SCREEN_ZIP = "PulseTrust-screens.zip"
KIT_ZIP = "PulseTrust-Kit.zip"

# Keep 01–13 compatible with the original kit. Use the WebGL shots, not FLAT.
CAPTURES = (
    ("pt-desktop", "01-Opening.png"),
    ("pt-answer", "02-Reveal.png"),
    ("pt-inside", "03-Inside.png"),
    ("pt-lab", "04-Signal-lab.png"),
    ("pt-method", "05-Method.png"),
    ("pt-phone", "06-Mobile.png"),
    ("pt-cn", "07-Chinese.png"),
    ("pr-arena", "08-Algorithm-comparison.png"),
    ("pr-alerts", "09-Alert-simulation.png"),
    ("pr-report", "10-Release-review.png"),
    ("pr-focus", "11-Cycling-review.png"),
    ("pr-reportzh", "12-Review-Chinese.png"),
    ("pr-390endecide", "13-Alerts-mobile.png"),
    ("pt-archive", "14-Archive.png"),
    ("pt-history", "15-History.png"),
    ("pt-quality", "16-Quality.png"),
    ("pt-events", "17-Events.png"),
    ("pt-export", "18-Export.png"),
    ("pt-personalzh", "19-Personal-Chinese.png"),
    ("pt-personalphone", "20-Personal-mobile.png"),
    ("pt-import", "21-Import.png"),
    ("pip-pet", "22-Pip.png"),
    ("pip-wardrobe", "23-Wardrobe.png"),
    ("pip-secret", "24-Moonbeam.png"),
    ("pip-book", "25-Artbook.png"),
    ("pip-quest", "26-Goals.png"),
    ("pip-phone", "27-Mobile-wardrobe.png"),
    ("pip-insights", "28-Health-review.png"),
    ("pip-recap", "29-Recap.png"),
    ("pip-room", "30-Playroom.png"),
    ("pc-challenge", "31-Challenge.png"),
    ("pc-complete", "32-Duo.png"),
    ("pip-english", "33-Pip-EN.png"),
    ("wear-guide", "34-WHOOP.png"),
    ("wear-preview", "35-Import-preview.png"),
    ("wear-receipt", "36-Saved.png"),
    ("wear-oura", "37-Oura-mobile.png"),
)


def inputs(captures):
    """Resolve the entire manifest first so missing captures leave the old kit intact."""
    files = [RELEASE / "PulseTrust.html", RELEASE / "PulseTrust-source.zip",
             ROOT / "README.md", ROOT / "使用指南.md"]
    files += sorted(RELEASE.glob("*.pdf")) + sorted(RELEASE.glob("*.csv"))
    required = ["PulseTrust-Review-EN.pdf", "PulseTrust-Review-ZH.pdf",
                "PulseTrust-Review-Cycling.pdf", "PulseTrust-input-windows-S10.csv",
                "PulseTrust-report-all.csv", "PulseTrust-report-cycling.csv"]
    issues = []
    for path in set(files + [RELEASE / name for name in required]):
        if not path.is_file() or not path.stat().st_size:
            issues.append(f"Missing or empty file: {path}")
    screens = {}
    for key, filename in CAPTURES:
        path = captures / (key + ".png")
        if not path.exists() and (captures / key).is_file():
            path = captures / key
        if not path.is_file():
            issues.append(f"Missing capture: {path}")
            continue
        with path.open("rb") as fh:
            if fh.read(8) != b"\x89PNG\r\n\x1a\n":
                issues.append(f"Invalid PNG signature: {path}")
                continue
        screens[filename] = path
    if issues:
        raise SystemExit("\n".join(sorted(issues)))
    with ZipFile(RELEASE / "PulseTrust-source.zip") as source:
        bad = source.testzip()
        if bad or not source.namelist():
            raise ValueError(f"Corrupt or empty source archive: {bad}")
    return files, screens


def extras():
    paths = ["assets/pip-family.png", "assets/pip-outfits.png",
             "research/pip-design.md", "research/insights.md",
             "research/circle.md", "research/health-import.md",
             "research/README.md", "research/teardown.md"]
    return {"PulseTrust/" + path: ROOT / path for path in paths}


def build_verified(path, entries):
    """Write only files in the manifest. Extract and byte-compare every member."""
    with ZipFile(path, "w", compression=ZIP_DEFLATED) as archive:
        for name, source in entries.items():
            archive.write(source, name)
    with TemporaryDirectory(dir=path.parent) as scratch, ZipFile(path) as archive:
        if sorted(archive.namelist()) != sorted(entries):
            raise ValueError(f"Unexpected archive manifest: {path.name}")
        for name, source in entries.items():
            extracted = archive.extract(name, scratch)  # Also verifies ZIP CRC.
            if not cmp(source, extracted, shallow=False):
                raise ValueError(f"Round-trip mismatch: {name}")
    print(f"Verified {path.name}: {len(entries)} files, {path.stat().st_size:,} bytes")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--captures", type=Path, default=Path("/private/tmp"))
    parser.add_argument("--check", action="store_true", help="Validate inputs only")
    args = parser.parse_args()
    files, screens = inputs(args.captures)
    extra = extras()
    for path in extra.values():
        if not path.is_file() or not path.stat().st_size:
            raise SystemExit(f"Missing kit asset: {path}")
    if args.check:
        print(f"Inputs ready: {len(screens)} screenshots, {len(files)+len(extra)} other files")
        return
    # Stage both archives before replacing the previous release on this filesystem.
    with TemporaryDirectory(dir=RELEASE, prefix=".kit-") as scratch:
        stage = Path(scratch)
        shots = stage / "screens"
        shots.mkdir()
        for name, source in screens.items():
            copyfile(source, shots / name)
        build_verified(stage / SCREEN_ZIP,
                       {f"PulseTrust/screens/{n}": shots / n for n in screens})
        build_verified(stage / KIT_ZIP,
                       {f"PulseTrust/{p.name}": p for p in files + [stage / SCREEN_ZIP]} | extra)
        (RELEASE / "screens").mkdir(exist_ok=True)
        for name in screens:
            (shots / name).replace(RELEASE / "screens" / name)
        for name in (SCREEN_ZIP, KIT_ZIP):
            (stage / name).replace(RELEASE / name)


if __name__ == "__main__":
    main()

