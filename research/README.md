# PulseTrust · How to read the replay

## One optical estimate, two different heart rates

Open the reading and cycling replays at 00:18. In both windows, the strongest optical rhythm is 61 beats per minute (BPM). The published ECG reference is 60.31 BPM while reading and 125.27 BPM while cycling. Both optical peaks look convincing to a simple quality filter. A regular rhythm can still be misleading.

The baseline runs on recordings from a research wristband. The watch interface is an illustrative design. The data cannot establish why the cycling estimate is wrong or how a commercial device would perform.

## Data and rights

Each clip comes from the same participant, S10, in [PPG-DaLiA, UCI Machine Learning Repository](https://archive.ics.uci.edu/dataset/495/ppg+dalia). The synchronized source includes wrist blood volume pulse (BVP), wrist acceleration, chest ECG R-peak annotations and ECG-derived heart rate labels. This project excerpts and aligns the original data, converts three acceleration axes to magnitude for display, and adds its own optical estimates and quality scores. No questionnaire attributes are included.

* A. Reiss, I. Indlekofer & P. Schmidt (2019). [PPG-DaLiA](https://doi.org/10.24432/C53890). UCI Machine Learning Repository. Data licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Preserve this attribution when sharing the adapted data.
* A. Reiss, I. Indlekofer, P. Schmidt & K. Van Laerhoven (2019). [Deep PPG: Large-Scale Heart Rate Estimation with Convolutional Neural Networks](https://doi.org/10.3390/s19143079). *Sensors*, 19(14), 3079. The paper describes the dataset. PulseTrust uses a separate spectral baseline.

For each activity, we chose a minute centered near its midpoint, aligned to the preceding two-second update. We picked 00:18 after inspecting the traces to illustrate a shared estimate. The aggregate evaluation includes the entire S10 session.

| Activity | Source offset | Window at 00:18 (s) | Wrist (BPM) | ECG (BPM) | Quality / 100 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Reading, seated | 774 | [784, 792) | 61 | 60.31 | 82 |
| Walking | 8,492 | [8,502, 8,510) | 41 | 88.06 | 16 |
| Cycling | 3,022 | [3,032, 3,040) | 61 | 125.27 | 74 |

## Signal clocks

The browser reads [records.js](../data/records.js) locally. Each clip lasts 60 seconds and carries its start time in the source recording as `origin`.

| Field | Definition |
| --- | --- |
| `ppg` | Wrist BVP at 64 Hz in arbitrary units. |
| `acc` | Magnitude of wrist acceleration in g, including gravity. Each 32 Hz magnitude is displayed twice to align with PPG. |
| `rPeaks` | R-peak times in seconds from the start of the clip, derived from the 700 Hz ECG. These markers indicate beat timing only. |
| `hr` | Published ECG reference in BPM. Each eight-second window summarizes instantaneous rates from consecutive R peaks. |
| `estimates` | Peak frequency of the optical signal in BPM. ECG values never enter the estimator. |
| `quality` | Wrist-only heuristic from 0 to 100. This score has no probability interpretation. |

The last three arrays provide one entry per second. They update every two seconds and hold each value until the next update. At second 18, the window is [10, 18) in clip time. At second 19, the same estimate still applies. The first eight seconds use the source samples immediately before the excerpt as needed. Curves drawn between updates are visual guides.

## Estimate and quality

For every eight-second window, remove each channel's mean and apply a Hann taper at its original sampling rate. Zero-pad to a 60-second Fourier grid and retain 40–200 BPM. One BPM is the grid spacing. Eight seconds of observations still limit spectral resolution.

1. Take the strongest wrist BVP power bin as the heart rate estimate.
2. Within the retained band, calculate the fraction of optical power within ±9 BPM of that peak.
3. Calculate the corresponding fraction of total acceleration power, summing spectra from the three centered axes. The displayed acceleration magnitude is for visualization only.
4. Multiply the optical fraction by one minus the motion fraction, scale by 100, then round to the nearest integer. A high score rewards a concentrated optical peak with little coincident motion energy.

## What happens when a reading is withheld?

The full S10 recording gives 5,321 overlapping windows. For each quality threshold, the report retains estimates at or above the threshold. Coverage is the percentage of windows retained. Mean absolute error (MAE) compares retained estimates with the original ECG labels.

| Minimum score | Windows kept | Coverage | MAE (BPM) |
| ---: | ---: | ---: | ---: |
| 0 | 5,321 | 100% | 14.065 |
| 30 | 4,144 | 77.88% | 10.122 |
| 50 | 2,373 | 44.60% | 3.826 |
| 70 | 1,035 | 19.45% | 1.337 |
| 80 | 181 | 3.40% | 0.765 |

At 50, over half of all readings disappear and the cycling example still passes. MAE is undefined when no windows remain. The overlapping windows come from one person, and the same recording was used to develop the demonstration. This descriptive analysis cannot establish performance for new users or a calibrated error guarantee. This educational prototype is unsuitable for medical decisions.

## Verification

From this directory, run the following offline with Python 3.9+ and no additional packages.

```sh
python3 test_records.py
```

The tests check timing, shapes, threshold counts, and all 78 complete in-clip optical estimates and R-peak reference windows. A direct discrete Fourier transform checks the optical values independently of the build's FFT.

For full reproduction, use Python 3.12 with NumPy 2.3.5. The optional archive path accepts the UCI ZIP or its first 128,530,869 bytes.

```sh
python3 build.py --verify
python3 build.py /path/to/ppg+dalia.zip --verify
```

Without an archive path, the script requests only the official UCI archive prefix containing the synchronized S10 file. It verifies a pinned SHA-256 before decompressing the member. It reads fixed numeric literals and never unpickles objects. The published S10 labels at the three focal windows are checked against the original R-peak timings. A new UCI ZIP layout will fail verification until its offsets and hash have been reviewed. Remove `--verify` to regenerate the replay file.

## Multi-participant release review

The three raw-signal replays and single-person threshold curve above are preserved as an explanation of the original failure. The validation workspace runs on a separate, derived file containing **64,697 updates from 15 participants**. It uses published ECG-based HR labels rounded to 0.01 BPM. Recomputing instantaneous heart rates from R-peaks may differ from the published labels in some original recordings. The beat checks above apply to the specific replay windows.

The eight activities account for 46,763 fully labelled 8-second windows in 117 contiguous segments. The remaining 17,934 mixed, transitional or unlabelled windows are excluded from release metrics. S6 has no lunch, walking or office block. Those rows include 14 people. Every other activity has 15. Windows overlap by six seconds and are not independent trials.

### Estimation and evaluation

1. V1 uses the dominant wrist optical frequency described above. V2 discounts motion frequencies using all three wrist accelerometer axes. It applies a forward path tracker to log optical power. Each jump costs the change in BPM divided by a tracking scale, capped at 5.5. Prior scores are discounted by 10%. Only observations available at the time are used. The path persists across unlabelled windows. Activity labels and ECG are excluded from online inputs.
2. Each participant is held out in turn. The scale is selected from 6, 2 and 14 BPM by minimising the equal-person mean of all-window MAE on the other 14 participants. All 15 folds selected 6 BPM. The remaining constants are fixed engineering choices. S10 informed the design, so this is exploratory internal validation. A new device and an independent cohort would be needed for external validation.
3. The report pools labelled windows, weighting each window equally. V1 MAE is 16.184 BPM and V2 MAE is 10.447 BPM. Pooled MAE across all 64,697 updates including transitions is 17.764 and 11.319 BPM. Neither metric depends on the quality threshold.
4. Both versions score concentration around their own selected frequency using the same wrist-motion formula. At cutoff 50, V1 keeps 19,125 updates and V2 keeps 17,577. Comparing conditional MAE on different subsets can mislead. Among the 17,418 windows both retain, V1 and V2 MAE are 3.04 and 3.38 BPM respectively. The quality score has no calibrated probability interpretation.

### Simulated exercise policy

Each two-second update is classified below, inside or above a configurable band, inclusive at both endpoints. The default 110–135 BPM range is a hypothetical test fixture. Applying it to non-sport activities is a stress test. The cycling-only view is better suited to a training product discussion.

* A reference episode is a maximal run of at least three consecutive same-side out-of-zone ECG updates. This definition remains fixed while the watch confirmation count varies. An episode includes its first qualifying update retrospectively.
* The simulated watch uses only its wrist estimate and quality. It emits once on the Nth accepted, same-side update, default 3. A held reading or return to the band resets the streak. A direction change starts a fresh run. Each version has separate state. Optional same-side suppression stays active through gaps until an accepted reading enters the band or crosses the opposite boundary.
* The first emitted alert on the correct side during a reference episode is a match. Additional correct-side alerts in the same episode count as repeats. Other alerts count as false. An episode with no match counts as missed, and is marked at its last update. An incorrect alert and a missed episode can coexist. Matching is retrospective, with no ECG feedback into alerts.
* The gap measure is the longest sequence of withheld updates multiplied by two seconds, including leading and trailing gaps, without bridging session boundaries. A display gap is not a sensor outage.
* The example release rule flags any rise in all-window MAE, false plus repeat alerts, or misses, as well as coverage below 80%, gaps longer than 30 seconds, no reference episodes or zero kept windows. These are illustrative engineering checks. They do not establish clinical readiness or customer outcomes.
* Additional flags call attention to activities with a single participant or fewer than two reference events, zero matches despite reference events, and a participant whose error increased within a multi-person activity. A participant row is only checked for event count, not the number of participants. Teams can set a maximum all-window MAE and a minimum event hit percentage for V2. No absolute target is assumed when these controls are empty. Empty reference sets remain unevaluable. Invalid values block the report and downloads until corrected or reset.
* The all-activity report gives two rows per activity in CSV. A single-activity report adds two rows per participant. The largest V2 absolute error is selected across the active scope. Participant comparisons sort by signed change in MAE, with the largest increases first. Charts paginate in groups of eight. A printed single-activity chart shows at most 16 participants and labels this limit when needed. The full individual table is in the filtered CSV.

At the default settings, 15-person cycling MAE falls from 28.70 to 17.56 BPM, but 54 reference episodes produce 25 versus 27 misses and 19 versus 21 false alerts. Turning on V2 suppression changes false alerts from 21 to 7 and repeats from 46 to 0, with 30 misses. This is a measurable reason to investigate the policy before deployment.

### Reproduce the cohort

Use the [official UCI ZIP](https://archive.ics.uci.edu/static/public/495/ppg+dalia.zip) locally. The extraction script verifies the inner archive digest and each member CRC before using its numeric arrays. It never executes the pickle content. Python 3.12 with NumPy 2.3.5 was used during development. Run from the project root.

```sh
python3 research/subjects.py /path/to/ppg+dalia.zip /path/to/records
python3 research/arena.py /path/to/records --verify
node tools/policy-test.cjs
node tools/import-test.cjs
```

The first command creates per-participant arrays outside the release package. The second compares a new build to the distributed cohort byte for byte. Omit `--verify` only when intentionally regenerating the file.
