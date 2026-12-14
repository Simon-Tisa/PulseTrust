"""Build PulseTrust replay data from the UCI PPG-DaLiA S10 synchronized signals.

Usage: python3 build.py [path/to/ppg+dalia.zip]
If no archive is supplied, stream only the verified prefix containing S10.
No Python object from the external file is ever deserialized or executed.
"""

import argparse
import codecs
import hashlib
import json
from pathlib import Path
from urllib.request import Request, urlopen
import zlib

import numpy as np

ARCHIVE = "https://archive.ics.uci.edu/static/public/495/ppg+dalia.zip"
URL = "https://doi.org/10.24432/C53890"
OFFSET = 774675                     # start of raw DEFLATE stream for S10/S10.pkl
PREFIX = 128530869                  # first byte after that stream
DIGEST = "2d5e83351f83950ed8fa0a7e7aa2ce60522b64011c79ecc32144c7d7095c6317"
# Absolute line boundaries within the *uncompressed*, pinned ASCII representation.
# Only the four signal/label arrays and a separate ECG timing check are used. ACC is the wrist array, NOT the chest array.
LITERALS = {
    "acc": (1619778396, 1651193053, (340736, 3)),
    "ppg": (1651193117, 1665627216, (681472,)),
    "hr": (1667413326, 1667515081, (5321,)),
    "activity": (1667515149, 1668779085, (42592,)),
}
FS, WINDOW, STRIDE = 64, 8, 2
DURATION = 60


def get_data(path=None):
    request = Request(ARCHIVE, headers={"Range": f"bytes=0-{PREFIX-1}"})
    with (open(path, "rb") if path else urlopen(request, timeout=90)) as f:
        raw = f.read(PREFIX)
    if hashlib.sha256(raw).hexdigest() != DIGEST:
        raise ValueError("UCI archive prefix changed. Re-audit offsets before using this version.")

    # Read only a bounded tail of the pinned member. Never call pickle.load.
    start = min(v[0] for v in LITERALS.values())
    tail = bytearray()
    first = bytearray()
    pos = 0
    inflater = zlib.decompressobj(-15)
    for i in range(OFFSET, PREFIX, 8192):
        part = inflater.decompress(raw[i:i + 8192])
        if pos < 178914:
            first.extend(part[:178914-pos])
        tail.extend(part[max(0, start-pos):])
        pos += len(part)
    if not inflater.eof or pos != 1668779257:
        raise ValueError("S10 decompression failed.")
    data = {}
    for k, (a, b, shape) in LITERALS.items():
        literal = tail[a-start:b-start].rstrip(b"\n")
        if literal[:2] not in (b"S'",b'S"') or literal[-1] != literal[1]:
            raise ValueError("Unrecognized data literal")
        values, consumed = codecs.escape_decode(literal[2:-1])
        if consumed != len(literal)-3:
            raise ValueError("Invalid literal length")
        array = np.frombuffer(values, dtype="<f8").reshape(shape)
        if not np.isfinite(array).all():
            raise ValueError("Non-finite value in " + k)
        data[k] = array
    if first[168:170] != b"S'" or first[178912:178914] != b"'\n":
        raise ValueError("Unexpected R-peak data layout")
    data["peaks"] = np.frombuffer(codecs.escape_decode(first[170:178912])[0], dtype="<i4") / 700
    return data

def baseline(data):
    """Strongest optical frequency; heuristic quality uses only wrist data."""
    n = len(data["hr"])
    bins = np.arange(40, 201)    # integer BPM from 40 to 200, inclusive
    estimate, quality = [], []
    for i in range(n):
        t = i * STRIDE
        ppg = data["ppg"][t * FS : (t + WINDOW) * FS]
        xyz = data["acc"][t * 32 : (t + WINDOW) * 32]
        pulse = np.abs(np.fft.rfft((ppg-ppg.mean())*np.hanning(len(ppg)), n=60*FS)[bins])**2
        centered = xyz - xyz.mean(axis=0)
        motion = np.abs(np.fft.rfft(centered*np.hanning(len(xyz))[:,None], n=60*32, axis=0)[bins])**2
        motion = motion.sum(axis=1)
        peak = int(bins[pulse.argmax()])
        near = np.abs(bins-peak) <= 9
        concentration = pulse[near].sum() / max(pulse.sum(), 1e-12)
        overlap = motion[near].sum() / max(motion.sum(), 1e-12)
        quality.append(round(100 * concentration * (1-overlap)))
        estimate.append(peak)
    return np.array(estimate), np.array(quality)


ACTIVITIES = [
    (1, "sitting", "Reading", "Seated, reading quietly."),
    (7, "walking", "Walking", "Walking back to the office."),
    (4, "cycling", "Cycling", "Cycling outdoors on a campus route."),
]


def replay(data, estimate, quality):
    clips = []
    for code, ident, name, caption in ACTIVITIES:
        points = np.flatnonzero(data["activity"] == code)
        # Midpoint of each activity, floored to the preceding 2-second grid point.
        origin = int((points[0]+points[-1]) // 16) * 2 - DURATION // 2
        assert origin >= WINDOW and origin % STRIDE == 0
        assert np.all(data["activity"][(origin-WINDOW)*4:(origin+DURATION)*4] == code)
        # Each output is the most recent complete 8-second window, held for 2 seconds.
        indices = (origin + np.arange(DURATION) - WINDOW) // STRIDE
        # Independently check the reference at the replay's focal second.
        # The original S10 chest ECG sample clock is 700 Hz.
        end = origin + 18
        peaks = data["peaks"]
        selected = peaks[(peaks >= end-WINDOW) & (peaks < end)]
        reference = (60 / np.diff(selected)).mean()
        if not np.isclose(reference, data["hr"][indices[18]], atol=1e-6, rtol=0):
            raise ValueError("Reference alignment check failed for " + ident)
        x = data["ppg"][origin*FS:(origin+DURATION)*FS]
        xyz = data["acc"][origin*32:(origin+DURATION)*32]
        mag = np.linalg.norm(xyz, axis=1)
        clips.append(dict(
            name=name, id=ident, detail=caption, fs=FS,
            origin=origin, seconds=DURATION, subject="S10",
            rPeaks=(peaks[(peaks>=origin) & (peaks<origin+DURATION)] - origin).round(6).tolist(),
            ppg=x.round(3).tolist(), acc=mag.round(5).repeat(2).tolist(),
            hr=data["hr"][indices].round(2).tolist(),
            estimates=estimate[indices].tolist(), quality=quality[indices].tolist(),
        ))
    return clips


def benchmark(hr, estimate, quality):
    errors = np.abs(estimate-hr)
    results = []
    for threshold in range(101):
        valid = quality >= threshold
        results.append(dict(
            threshold=threshold, kept=int(valid.sum()), total=len(errors),
            coverage=round(float(valid.mean()*100), 2),
            mae=round(float(errors[valid].mean()), 3) if valid.any() else None,
        ))
    return results


def generate(path=None):
    data = get_data(path)
    estimate, quality = baseline(data)
    clips = replay(data, estimate, quality)
    summary = benchmark(data["hr"], estimate, quality)
    return dict(
        source="UCI PPG-DaLiA", title="PPG-DaLiA", url=URL,
        attribution="A. Reiss, I. Indlekofer & P. Schmidt (2019). PPG-DaLiA. UCI Machine Learning Repository.",
        license="CC BY 4.0", licenseUrl="https://creativecommons.org/licenses/by/4.0/",
        changes="S10 excerpts, acceleration magnitude, relative R-peak times, ECG label alignment, spectral estimates and quality scores.",
        subject="S10", units={"rPeaks":"s","ppg":"a.u.","acc":"g","estimates":"bpm","hr":"bpm","quality":"score / 100"},
        windowSeconds=WINDOW, strideSeconds=STRIDE, clips=clips, benchmark=summary,
    )


def encode(result):
    return "window.PULSE_RECORDS=" + json.dumps(result, separators=(",",":"), allow_nan=False) + ";\n"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", nargs="?", help="original UCI zip or its first 128530869 bytes")
    parser.add_argument("--verify", action="store_true", help="fail on mismatch without writing any output")
    args = parser.parse_args()
    output = Path(__file__).resolve().parents[1] / "data" / "records.js"
    records = generate(args.archive)
    code = encode(records)
    if args.verify:
        if code != output.read_text(encoding="utf-8"):
            raise SystemExit("Data mismatch. Check the dataset, code and NumPy version.")
        print("Byte-for-byte verification passed.")
    else:
        output.parent.mkdir(exist_ok=True)
        output.write_text(code, encoding="utf-8")
        print("Built", output)
    for clip in records["clips"]:
        print(clip["id"], clip["origin"], "t=18s:", *(clip[k][18] for k in ("estimates","hr","quality")))
    for t in [0, 30, 50, 70, 80, 90]:
        print(records["benchmark"][t])
