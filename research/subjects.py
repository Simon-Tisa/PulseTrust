"""Extract PPG-DaLiA's 15 aligned wrist/reference records, without unpickling.

Download the official UCI ZIP (https://archive.ics.uci.edu/static/public/495/ppg+dalia.zip)
to a local path first, then run
    python3 subjects.py /path/to/ppg+dalia.zip /path/to/output
Only numeric, uncompressed NumPy arrays are written. The ZIP is processed one
record at a time and neither the extracted archive nor its files are executed.
"""
from pathlib import Path
import argparse
import codecs
import hashlib
import re
import struct
import zlib
from collections import deque

import numpy as np


# Digest of UCI's uncompressed inner data.zip member. The exact byte layout
# is checked before decoding so that future revisions cannot be misread.
INNER_SIZE = 2864337783
INNER_SHA256 = "fcda4d13f6475e88a24f1ef9658627dc98e04dd5c5dd790cd2b0a1a22e31913b"


def read_at(stream, pos, size):
    stream.seek(pos)
    buf = stream.read(size)
    if len(buf) != size:
        raise ValueError(f"File truncated at byte {pos}")
    return buf


def verify_inner(stream):
    """Check the official stored member. Also accept an extracted data.zip."""
    header = read_at(stream, 0, 30)
    method, _, n, size, k, extra = struct.unpack('<H4xIIIHH', header[8:])
    pos = 0
    if read_at(stream, 30, k) == b"data.zip":
        if method != 0 or n != INNER_SIZE or size != INNER_SIZE:
            raise ValueError("Unexpected UCI ZIP layout")
        pos = 30+k+extra
    h = hashlib.sha256()
    block = 2**20
    for i in range(0, INNER_SIZE, block):
        h.update(read_at(stream, pos+i, min(block, INNER_SIZE-i)))
    if h.hexdigest() != INNER_SHA256:
        raise ValueError("UCI data.zip has changed. Audit before decoding.")
    return pos


def extract(stream, pos, compressed, expected_size, checksum):
    """Retain only a small prefix and the tail that contains wrist data."""
    if not 0 < compressed <= 250_000_000 or not 0 < expected_size <= 2_200_000_000:
        raise ValueError("Unexpected recording size")
    data = read_at(stream, pos, compressed)
    inflater = zlib.decompressobj(-15)
    head = bytearray()
    tail = deque()
    kept = total = crc = 0
    for i in range(0, compressed, 16384):
        block = inflater.decompress(data[i:i+16384])
        total += len(block)
        if total > expected_size:
            raise ValueError("Exceeded expected data size")
        crc = zlib.crc32(block, crc)
        if len(head) < 1_000_000:
            head.extend(block)
        tail.append(block)
        kept += len(block)
        while kept - len(tail[0]) > 75_000_000:
            kept -= len(tail.popleft())
    if not inflater.eof or inflater.unused_data or crc != checksum or total != expected_size:
        raise ValueError("Failed compressed data integrity check")
    return decode(bytes(head), b''.join(tail))


def decode(head, tail):
    def literal(buf, marker, kind='<f8'):
        # Extract a single protocol-0 byte string from the expected ndarray.
        # No pickle module is used. Array sizes are bounded by the retained buffers.
        key = buf.index(marker) + len(marker)
        begin = buf.index(b"I00\nS'", key, key+360) + 6
        end = buf.index(b"'\n", begin)
        raw, used = codecs.escape_decode(buf[begin:end])
        if used != end-begin:
            raise ValueError("Malformed numeric literal")
        return np.frombuffer(raw, dtype=kind)

    d = dict(
        peaks=literal(head, b"S'rpeaks'\n", "<i4") / 700.,
        acc=literal(tail, b"S'wrist'\n").reshape(-1, 3),
        ppg=literal(tail, b"S'BVP'\n"),
        hr=literal(tail, b"S'label'\n"),
        activity=literal(tail, b"S'activity'\n"),
    )
    sec = len(d["ppg"])/64.
    if not (3000 <= sec <= 16000 and len(d["activity"]) == 4*sec
            and len(d["acc"]) == 32*sec and len(d["hr"]) == (sec-8)//2+1
            and np.all(np.diff(d['peaks']) >= 0)
            and all(np.all(np.isfinite(a)) for a in d.values())):
        raise ValueError(f"Unexpected signal layout: {[(k, a.shape) for k,a in d.items()]}")
    # Sanity check for gross alignment or decoding errors. A minority of the
    # original peak intervals are outliers. Use the published labels without
    # modification instead of recomputing estimates from these intervals.
    start = np.arange(len(d["hr"]))*2
    # S14 has a repeated marker at 1577.01 s. Ignore duplicates only
    # in the alignment check, preserving all source data in the output.
    peaks = np.unique(d["peaks"])
    first = np.searchsorted(peaks, start)
    last = np.searchsorted(peaks, start+8)-1
    if np.any(last <= first):
        raise ValueError("Insufficient R-peaks")
    cumulative = np.r_[0., np.cumsum(60/np.diff(peaks))]
    error = np.abs((cumulative[last]-cumulative[first])/(last-first) - d['hr'])
    print(f"Fraction of labels reproduced by simple ECG interval means: {np.mean(error < .001):.2%}", flush=True)
    if np.mean(error < .001) < .75:
        raise ValueError("Unexpected ECG timing alignment")
    return d


def run(path, out):
    out.mkdir(parents=True, exist_ok=True)
    seen = set()
    with path.open('rb') as src:
        pos = verify_inner(src)
        for _ in range(256):
            header = read_at(src, pos, 30)
            if header[:4] == b'PK\x01\x02':
                break
            if header[:4] != b'PK\x03\x04' or header[6:8] != b'\x00\x00':
                raise ValueError("Unexpected ZIP structure")
            method, crc, n, size, k, extra = struct.unpack('<H4xIIIHH', header[8:])
            name = read_at(src, pos+30, k)
            pos += 30 + k + extra
            match = re.fullmatch(rb'PPG_FieldStudy/(S(?:1[0-5]|[1-9]))/\1\.pkl', name)
            if match:
                tag = match[1].decode('ascii')
                if tag in seen or method != 8:
                    raise ValueError("Duplicate or unrecognized subject")
                print("Checking",tag, flush=True)
                d = extract(src, pos, n, size, crc)
                tmp = out / (tag + '.tmp.npz')
                np.savez(tmp, **d)
                tmp.replace(out / (tag + '.npz'))
                seen.add(tag)
                print(tag, len(d['hr']), 'published reference windows extracted', flush=True)
            pos += n
    if len(seen) != 15:
        raise ValueError(f"Expected 15 participants, found {len(seen)}")


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("archive", type=Path)
    p.add_argument("out", type=Path)
    args = p.parse_args()
    run(args.archive, args.out)
