"""Generate the PulseTrust A/B timeline from synchronized wrist recordings.

Examples:
  python3 research/arena.py /path/to/ppg+dalia.zip     # fixed S10 prototype
  python3 research/arena.py /path/to/per-person-npz/  # leave-one-subject-out

Method
------
Every 2 s, use just the preceding 8 s of wrist PPG (64 Hz) and ACC (32 Hz).
A picks the highest-power optical bin. B discounts peaks coinciding with wrist
movement, then updates an online maximum-score path over the 40..200 BPM grid.
The path may restart after a large jump. No backward pass or future samples.
The motion discount is capped at 3.5 log-power units. It scales with the square
root of the relative ACC power in that bin and saturates at 0.08 g dynamic RMS.
B's transition penalty is the absolute change in BPM divided by the chosen
step scale, capped at 5.5. The previous path score is discounted by 10%.
These constants are engineering choices. Each version reports the same
spectral concentration heuristic centred on its selected frequency.
The score is neither calibrated confidence nor a probability of correctness.

With multiple people, select the step scale using the lowest mean of the
*other* participants' all-window MAEs, weighted equally per participant.
Only this parameter is selected using ECG-derived labels. Each person's
held-out estimates use their wrist data and that selected scale. This is
exploratory internal validation. S10 was examined during prototype design.
With one subject, use the fixed 6 BPM scale and make no generalization claim.
All evaluation output uses ECG references rounded to 0.01 BPM.
"""
import argparse
import json
from pathlib import Path
import re

import numpy as np

from build import FS, WINDOW, STRIDE, get_data, baseline

BINS = np.arange(40, 201)
SCALES = (6, 2, 14)  # fixed first option also breaks ties
DEST = Path(__file__).resolve().parents[1] / 'data' / 'cohort.js'


def spectra(ppg, acc, count):
    """Use the same exact frequency bins and taper as build.baseline."""
    p, a, dynamic = [], [], []
    for i in range(count):
        t = STRIDE*i
        optical = ppg[t*FS:(t+WINDOW)*FS]
        xyz = acc[t*32:(t+WINDOW)*32]
        if len(optical) != WINDOW*FS or xyz.shape != (WINDOW*32, 3):
            raise ValueError(f'incomplete wrist data at {t}s')
        moving = xyz-xyz.mean(axis=0)
        p.append(abs(np.fft.rfft((optical-optical.mean())*np.hanning(len(optical)), n=60*FS)[BINS])**2)
        aa = np.fft.rfft(moving*np.hanning(len(xyz))[:, None], n=60*32, axis=0)[BINS]
        a.append((abs(aa)**2).sum(axis=1))
        dynamic.append(np.sqrt((moving**2).sum(axis=1).mean()))
    return np.array(p), np.array(a), np.array(dynamic)


def tracker(evidence, scale):
    """Max-plus linear transition implemented with prefix and suffix scans."""
    offset = BINS / scale
    result = []
    previous = np.zeros(len(BINS))
    for frame in evidence:
        discounted = 0.90*previous
        left = np.maximum.accumulate(discounted+offset)-offset
        right = np.maximum.accumulate((discounted-offset)[::-1])[::-1]+offset
        score = frame+np.maximum(np.maximum(left, right), -5.5)
        best = score.argmax()
        result.append(best)
        previous = score-score[best]
    return np.array(result)


def candidates(ppg, acc, count):
    p, a, rms = spectra(ppg, acc, count)
    def relative(x):
        return x / np.maximum(x.max(axis=1, keepdims=True), 1e-12)
    strength = np.minimum(rms[:, None]/0.08, 1.0)
    evidence = np.log(np.maximum(relative(p), 1e-8))-3.5*strength*np.sqrt(relative(a))

    def pair(idx):
        near = np.abs(BINS[None, :]-BINS[idx, None]) <= 9
        def share(x):
            return (x*near).sum(axis=1)/np.maximum(x.sum(axis=1), 1e-12)
        score = np.rint(100*share(p)*(1-share(a))).astype(int)
        return BINS[idx], score
    return pair(p.argmax(axis=1)), [pair(tracker(evidence, s)) for s in SCALES]


def process(uid, data):
    ref = data['hr'].round(2)
    n = len(ref)
    windows = np.lib.stride_tricks.sliding_window_view(data['activity'], WINDOW*4)[::STRIDE*4][:n]
    if len(windows) != n or not np.isfinite(ref).all():
        raise ValueError(f'{uid}: reference or annotation span mismatch')
    # Tag only windows entirely inside one labeled activity.
    active = np.all(windows == windows[:, :1], axis=1) & np.isin(windows[:, 0], range(1, 9))
    activity = np.where(active, windows[:, 0], 0).astype(int)
    a, choices = candidates(data['ppg'], data['acc'], n)
    errors = np.array([np.abs(ref-b).mean() for b, q in choices])
    return dict(id=uid, ref=ref, activity=activity, base=a, choices=choices, errors=errors)


def verify_tracker():
    """Check the fast online recurrence against exhaustive transitions."""
    sample = np.random.default_rng(64064).normal(size=(100, len(BINS)))
    for scale in SCALES:
        cost = np.minimum(np.abs(BINS[:, None]-BINS[None, :])/scale, 5.5)
        score = np.zeros(len(BINS))
        brute = []
        for frame in sample:
            score = frame + (0.90*score[None, :]-cost).max(axis=1)
            score -= score.max()
            brute.append(score.argmax())
        np.testing.assert_array_equal(tracker(sample, scale), brute)


def generate(path, verify=False):
    def run(uid, data):
        sample = process(uid, data)
        if verify:
            # Decode each stored array once for the independent baseline.
            check = baseline({k: data[k] for k in ('ppg', 'acc', 'hr')})
            np.testing.assert_array_equal(sample['base'], check, err_msg=uid)
        return sample

    if verify:
        verify_tracker()
    if path.is_dir():
        files = [p for p in path.glob('S*.npz') if re.fullmatch(r'S(?:[1-9]|1[0-5])', p.stem)]
        if not files:
            raise ValueError('No subject NPZ files')
        sessions = []
        for f in sorted(files, key=lambda f: int(f.stem[1:])):
            with np.load(f, allow_pickle=False) as record:
                sessions.append(run(f.stem, record))
    else:
        sessions = [run('S10', get_data(path))]

    subjects = []
    for k, sample in enumerate(sessions):
        training = [s['errors'] for j, s in enumerate(sessions) if j != k]
        chosen = int(np.mean(training, axis=0).argmin()) if training else 0
        ref = sample['ref']
        a, qa = sample['base']
        b, qb = sample['choices'][chosen]
        rows = [[WINDOW+i*STRIDE, int(m), float(r), int(x), int(u), int(y), int(v)]
                for i, (m, r, x, u, y, v) in enumerate(zip(sample['activity'], ref, a, qa, b, qb))]
        subjects.append(dict(id=sample['id'], scale=SCALES[chosen], rows=rows))
        print(f"{sample['id']} N={len(rows)} step={SCALES[chosen]} "
              f"MAE {abs(ref-a).mean():.3f} -> {abs(ref-b).mean():.3f}", flush=True)
    return dict(subjects=subjects, validation='loso' if len(subjects)>1 else 'fixed',
                scales=list(SCALES), window=WINDOW, stride=STRIDE)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('path', type=Path)
    parser.add_argument('--verify', action='store_true')
    args = parser.parse_args()
    obj = generate(args.path, args.verify)
    source = 'window.PULSE_COHORT='+json.dumps(obj, allow_nan=False, separators=(',', ':'))+';\n'
    if args.verify:
        if source != DEST.read_text(encoding='utf-8'):
            raise SystemExit('Cohort mismatch')
        print('Byte-for-byte timeline verification passed')
    else:
        temporary = DEST.with_suffix('.tmp')
        temporary.write_text(source, encoding='utf-8')
        temporary.replace(DEST)
        print('Wrote', DEST.name)
