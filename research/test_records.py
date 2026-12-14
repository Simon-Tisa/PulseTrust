"""Offline sanity checks of the distributed replay, using the Python standard library."""

import cmath
import json
import math
from pathlib import Path
import unittest


def read_fixture():
    text = (Path(__file__).resolve().parents[1] / "data" / "records.js").read_text(encoding="utf-8")
    assert text.startswith("window.PULSE_RECORDS=")
    return json.loads(text.partition("=")[2].strip().removesuffix(";"))


def optical_peak(samples, fs):
    """Independent, direct DFT at integer beats/minute."""
    avg = sum(samples) / len(samples)
    x = [(v-avg)*(0.5-0.5*math.cos(math.tau*i/(len(samples)-1))) for i, v in enumerate(samples)]
    def strength(bpm):
        step = cmath.exp(-1j*math.tau*bpm/(60*fs))
        coeff = 0j
        for v in reversed(x):
            coeff = coeff*step + v
        return abs(coeff)
    return max(range(40,201), key=strength)


class TestRecords(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.records = read_fixture()

    def test_clocks(self):
        names = [c["id"] for c in self.records["clips"]]
        self.assertEqual(names, ["sitting", "walking", "cycling"])
        for clip in self.records["clips"]:
            self.assertEqual(clip["fs"], 64)
            self.assertEqual(clip["seconds"], 60)
            for k in ("ppg", "acc", "hr", "quality", "estimates"):
                vals = clip[k]
                self.assertTrue(all(map(math.isfinite, vals)))
                if k in ("ppg", "acc"):
                    self.assertEqual(len(vals), 64*60)
                else:
                    self.assertEqual(len(vals), 60)
                    self.assertEqual(vals[::2], vals[1::2])
            self.assertEqual(clip["acc"][::2], clip["acc"][1::2])
            self.assertTrue(all(0 <= q <= 100 for q in clip["quality"]))

    def test_recompute_optical_estimates(self):
        for clip in self.records["clips"]:
            for t in range(8, 60, 2):
                fs = clip["fs"]
                vals = clip["ppg"][(t-8)*fs:t*fs]
                self.assertEqual(optical_peak(vals, fs), clip["estimates"][t], (clip["id"],t))

    def test_focal_windows(self):
        comparison = [
            (c["origin"] + 18, c["estimates"][18], c["hr"][18], c["quality"][18])
            for c in self.records["clips"]
        ]
        self.assertEqual(comparison, [
            (792, 61, 60.31, 82), (8510, 41, 88.06, 16), (3040, 61, 125.27, 74)
        ])

    def test_ecg_beat_times(self):
        for c in self.records["clips"]:
            p = c["rPeaks"]
            self.assertTrue(0 <= p[0] and p[-1] < c["seconds"])
            self.assertTrue(all(u < v for u,v in zip(p,p[1:])))
            for t in range(8, 60, 2):
                r = [v for v in p if t-8 <= v < t]
                mean_rate = sum(60/(b-a) for a,b in zip(r,r[1:])) / (len(r)-1)
                self.assertAlmostEqual(mean_rate, c["hr"][t], delta=0.0052, msg=(c["id"], t))

    def test_thresholds(self):
        curve = self.records["benchmark"]
        self.assertEqual(len(curve), 101)
        self.assertEqual(curve[0]["kept"], 5321)
        self.assertEqual(curve[50]["kept"], 2373)
        self.assertEqual(curve[50]["mae"], 3.826)
        prev = 5321
        for k, point in enumerate(curve):
            self.assertEqual(point["threshold"], k)
            self.assertEqual(point["total"], 5321)
            self.assertTrue(0 <= point["kept"] <= prev)
            self.assertEqual(point["coverage"], round(point["kept"] * 100 / 5321, 2))
            self.assertEqual(point["mae"] is None, point["kept"] == 0)
            prev = point["kept"]


if __name__ == "__main__":
    unittest.main()
