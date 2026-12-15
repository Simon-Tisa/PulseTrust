<a href="https://simon-tisa.github.io/PulseTrust/#test"><img width="100%" src="media/cover.jpg" alt="PulseTrust. Two readings, both 61 bpm. Which would you trust?"></a>

**[Play the demo](https://simon-tisa.github.io/PulseTrust/#test)** · **[Watch the 97-second film](https://simon-tisa.github.io/PulseTrust/film/)** · **[Change the alert rule](https://simon-tisa.github.io/PulseTrust/case/)** · **[Open a sample archive](https://simon-tisa.github.io/PulseTrust/#archive)** · [Methods](research/README.md) · [User guide](GUIDE.md)

# PulseTrust

A wearable team is about to ship a new heart-rate algorithm. Its average error is down. **Will a rider miss more alerts?**

PulseTrust lets an engineer replay a wrist signal, compare two estimators and follow a missed alert back to the moment it happened. A separate personal workspace lets a wearer bring together records from different devices. Both run in the browser. You can explore everything below without an account or a personal file.

## Start with one rider

Two eight-second windows from the same person produce the same wrist estimate. In one, the participant is reading. In the other, they are cycling. Pick a watch to reveal what a chest ECG recorded.

[![Wrist optical signals and chest beat times for two eight-second windows](media/signals.png)](https://simon-tisa.github.io/PulseTrust/#lab)

I picked these clips after inspecting the signals. The optical estimate passes the default quality cutoff in both, even though one is over 60 bpm off. [Open the cycling report](https://simon-tisa.github.io/PulseTrust/?sample=cycling#report) to see how the pattern changes across people.

## Decide whether to ship

Across 3,424 overlapping cycling windows from 15 people, a motion-aware tracker cuts mean absolute error by 38.8%. It also misses two more of the 54 reference episodes. Suppressing repeated alerts creates a third trade-off.

| Cycling replay | Optical peak · V1 | Motion tracker · V2 | V2 with suppression |
|:--|--:|--:|--:|
| Mean absolute error, all windows | 28.70 bpm | 17.56 bpm | 17.56 bpm |
| Readings shown | 38.4% | 34.5% | 34.5% |
| Missed episodes | 25 | 27 | 30 |
| False alerts | 19 | 21 | 7 |
| Repeat alerts | 49 | 46 | 0 |

**My decision is to hold the release.** Under these settings, V2 shows a reading only about a third of the time. In the cycling report, change **Map: All participants** to **Map: S7**. The map shows five episodes for this rider (three matched, two missed). The report totals still cover all 15 riders. [Replay one of the two new misses](https://simon-tisa.github.io/PulseTrust/?sample=late#decide). The alert arrives two seconds after the last above-band ECG update. That single delay produces both a miss and a false alert.

[Lower the quality cutoff from 50 to 46](https://simon-tisa.github.io/PulseTrust/case/). This rescues the alert for rider S7. Across the same 15 riders, the lower cutoff reduces misses from 27 to 22 but raises false alerts from 21 to 27. I chose 46 after inspecting this example. It needs to be tested on new recordings.

[![Cycling review in the browser with lower error and two more missed episodes](media/review.jpg)](https://simon-tisa.github.io/PulseTrust/?sample=cycling#report)

The simulation uses an illustrative 110–135 bpm band, three consecutive updates and a quality cutoff of 50. The score measures spectral concentration and motion overlap. It is not a probability. The product and the alert policy are research prototypes for engineering review only.

## Trace the signal through the watch

<a href="https://simon-tisa.github.io/PulseTrust/#inside">
  <picture>
    <source media="(prefers-reduced-motion: no-preference)" srcset="media/layers.webp">
    <img width="100%" src="media/layers.jpg" alt="An exploded 3D watch with a display, battery, board, optical module and strap. Rotate the model.">
  </picture>
</a>

The [exploded view](https://simon-tisa.github.io/PulseTrust/#inside) illustrates the signal path. The recordings came from an Empatica E4 wristband. The watch face, component layout and motion are design choices. [Hardware references](research/teardown.md)

## Keep a personal record across devices

[![The personal archive, a weekly review and Pip, shown with synthetic records](media/record.jpg)](https://simon-tisa.github.io/PulseTrust/#archive)

Choose **Try a sample review** to explore synthetic history. Each bar on the rotating rings represents a day. Follow a bar into the timeline to inspect the original daily value. A weekly check-in earns accessories for Pip, a small companion. The reward is for reviewing the record, regardless of the numbers.

In the [sample archive](https://simon-tisa.github.io/PulseTrust/#archive), choose **Import wearable data → Try synthetic WHOOP sample**. The same parser used for imports reads 14 nights and 42 measurements. Compare May 13 with May 20, change the time zone, then choose **Close sample**. No records are saved and no coins are earned.

For your own files, begin with the [offline build](#run-locally). The import preview lists dates, measurements, overlaps and skipped rows **before** you save. Selected Apple Health, WHOOP, Oura and Garmin file layouts are supported. See [file formats and limits](research/health-import.md) before importing. These are manual file adapters tested with synthetic fixtures. There is no vendor login or automatic sync.

Personal records stay in the current browser. Local profiles encrypt saved contents, leave the nickname visible and have no password recovery. Keep the originals. Enterprise review uses its own dataset. Personal records never enter the cohort report.

## Run locally

Clone the repository or download the [source ZIP](https://github.com/Simon-Tisa/PulseTrust/archive/refs/heads/main.zip), unzip it and open `index.html` in a modern browser. Choose **Enterprise** for the two-watch test. For a single offline file, run the commands below. The packager uses only the Python standard library.

```sh
git clone https://github.com/Simon-Tisa/PulseTrust.git
cd PulseTrust
python3 tools/package.py
```

Open `release/PulseTrust.html`. The prototype bundles its fonts, sample data and WebGL renderer. The film is a separate online companion. Select **EN / 中** to change languages.

### Inspect the implementation

| Question | Start here |
|:--|:--|
| How were the signals aligned and the estimators compared? | [Signal processing and evaluation](research/README.md) · [Python cohort builder](research/arena.py) |
| How does an episode become a miss? | [Alert logic](validation.js) · [Unit tests](tools/policy-test.cjs) · [Check the film’s numbers](tools/timing-test.cjs) |
| What if my team already has reference labels and predictions? | [Import guide](GUIDE.md#test-another-pair-of-versions) · [CSV parser](import.js) |
| How do the watch layers and time rings work? | [3D watch](watches.js) · [Teardown notes](research/teardown.md) · [Archive](rings.js) |
| How are personal files handled? | [File parsing](health-import.js) · [Storage](archive-store.js) · [Data export](transfer.js) |

Run the core checks from the repository root with Node.js 22+ and Python 3.9+. See the [guide](GUIDE.md) for optional browser checks.

```sh
node tools/policy-test.cjs
node tools/timing-test.cjs
node tools/import-test.cjs
node tools/health-import-test.cjs
python3 research/test_records.py
```

## Scope and credits

**Zhongguo Cai** · Problem framing, evaluation & alert-policy design, failure analysis, and verification. Web UI, 3D visuals, and film assembly were built with AI-assisted coding and voice-synthesis tools under my direction and review.

The watch is an illustrative model. The replays use recorded research signals. The personal samples are synthetic. No commercial device was benchmarked and the prototype is not intended for medical decisions.

**Data** · Reiss, A., Indlekofer, I. & Schmidt, P. (2019). [PPG-DaLiA](https://doi.org/10.24432/C53890), UCI Machine Learning Repository. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). This project excerpts and aligns recordings, derives features and optical estimates, and simulates alert outcomes. [Study and limitations](research/README.md) · [Bundled software and font licenses](vendor/).

