# PulseTrust · Personal archive & wearable algorithm review

Explore your health records over time in **Personal**. Switch to **Enterprise** to see how a lower mean error can still produce more missed alerts. The two workspaces keep separate datasets.

## Open the prototype

The [public demo](https://simon-tisa.github.io/PulseTrust/) starts with the two-watch test. Choose a watch, then open the signal lab. To jump straight to the release decision, [change the quality cutoff](https://simon-tisa.github.io/PulseTrust/case/). You can also [watch the short film](https://simon-tisa.github.io/PulseTrust/film/) with captions. Choose **Personal** for the separate archive.

Open `index.html` from the source folder or double-click `PulseTrust.html` from the release. The application works offline, including CSV import. The 3D model uses WebGL with a pre-rendered fallback. The interface opens in English and supports Chinese through **EN / 中**.

## Personal · Start with a wearable

**No export handy?** Select **Try a sample review** from the opening screen. Switch between 7 and 28 days and choose a metric. Claim the weekly coins, then visit Pip. The sample represents a band, a watch and a smart ring. Its records and rewards stay separate from your local profile.

**Using your own device?** Choose **Import wearable data**. Tap a device for export instructions or select a file directly. Check the dates, new records and duplicates before saving. The file is read locally. Returning users can unlock an existing profile from the file picker or preview without selecting the file again. Select **Review trends** after saving. The header keeps the archive, review and Pip visible. Timeline, coverage, events, export and playroom are in **More**.

**Before you save.** Check which device format was detected, the source, dates, units and skipped rows. Resolve any conflicting step totals or fractional SpO₂ readings first. A preview shows the resulting latest day for each supported metric. The unchanged template and marked demo exports stay outside personal profiles. To undo a save, use **Undo import** on the receipt before dismissing it, saving another change, locking, refreshing or closing the tab. Undo also reverses that import's reward. After the first import, it leaves the new profile in place.

## Personal · Your health archive

- The opening view uses **synthetic** records. Drag the rings to turn them, adjust their spacing, pick a metric, and select a bar to open the corresponding day. Each bar is a day in its calendar year. Short archives within a single calendar month use a monthly ring. The most recent three recorded years are shown initially. The sculpture caps heights at the 95th percentile for the selected metric and visible period. The timeline shows the uncapped daily value.
- **Import wearable data** accepts Apple Health XML / ZIP, Garmin activity CSV / FIT, supported WHOOP and Oura ZIP or CSV exports, and the standard long CSV template for other devices. These are manual file imports. The app never connects to your vendor account. See [supported tables, units and limits](research/health-import.md). Compatibility checks use synthetic examples. Keep your original exports, since the archive retains only supported measurements.
- The profile icon opens a local profile or creates one. When starting from the demo, create a profile to keep your own records, or unlock an existing one to append. The visible nickname is stored in plaintext. Contents are encrypted in this browser's IndexedDB with AES-GCM and a PBKDF2-derived key. While unlocked, the data is accessible in the app. Use **Lock** before sharing your screen or computer. There is no password recovery, account server, cloud sync or remote analysis.
- Back up before moving the HTML file, switching browsers, changing the local preview port or clearing site storage. Use **Export → Encrypted backup** and restore the .ptvault file under a new nickname using the same password. Browser storage can be cleared automatically. Local file storage behaviour varies across browsers. Use a normal Chrome window.
- **Timeline** opens one month at a time. **Coverage** shows recorded days in the date span, missing days, exact duplicates skipped and overlapping sources. An orange gap means no supported data was recorded. The chart does not measure device accuracy. Daily sleep uses the wake date for grouped Apple sleep stages. For each device, steps take the higher of its daily total or summed interval counts. Across devices the largest count wins. Conflicting daily totals require a choice at import. Check the source file if a legacy archive flags a conflict. Untimed summaries can undercount or overlap. Heart rate is an unweighted mean of the available samples.
- **Events** compares recorded days in two 14-day windows, excluding the event itself. Demo edits are temporary. **Export** produces plaintext daily JSON without names, sources or event notes by default, or normalized CSV with source labels. A date series can still identify a person. Protect both exports. To move devices, choose **Move entire profile · .ptvault** or the **Encrypted backup** shortcut. Both include all dates and Pip progress, regardless of date filters. Export pauses if another tab has changed the saved profile. The app requests a fresh unlock so that you do not carry over an outdated copy.
- Personal imports are separate from the simulated alert study. No diagnostic model or individual health forecast is provided.

## Personal · Pip, insights and play

**Quick tour.** Open the standalone HTML and choose **Pip → Wardrobe**. Drag the 3D character to see each accessory from the side. Try any item before spending coins. Choose **Collection** to preview Moonbeam, **Care** to feed or tuck Pip in, or the camera icon to download a portrait. The demo is synthetic and resets on reload. An unlocked profile stores the pet and wardrobe inside the encrypted archive. Back it up after changes.

**Review** compares 7 or 28 days ending on the most recent recorded date with the preceding period. Each metric is matched on comparable dates and gets its own coverage indicator. The review updates when opened. Claim a reflection reward once per local calendar week. Nothing runs in the background and no API key is required. See [review method](research/insights.md).

**Rewards.** A new local profile starts with 18 coins. Adding new records earns 12 coins once per day, a weekly review earns 18, and completing the matching game earns 6 once per day. A personal activity goal or an eight-second pause earns the same 8 daily coins. They share a limit. Feeding spends 6 coins and gives 10 XP. Growth never reverses. The three growth stages begin at 0, 30 and 75 XP. Four colourways unlock at 0, 30, 75 and 145 XP. Coins cannot be purchased with money. The six independent 3D accessories are worn one at a time. [Concept art and design notes](research/pip-design.md).

**Playroom.** Play the six-pair matching game solo or exchange a challenge code to play the same deck on another device. Two tabs of the same browser can play together in real time. The direct Wi-Fi option is experimental and unverified on separate devices. The photo wall is private to a session. Preview a draft and confirm before sending to a paired friend. No archive measurements are included. See [pairing steps, privacy and limitations](research/circle.md).

## Enterprise · Compare your own estimates

Choose **Enterprise → Import test CSV** on the opening page. **Compare** lets you inspect errors, **Alerts** replays candidate decisions and **Report** summarises the selected scope. On phones the demo and methods are in **More**. You can visit them and resume a local comparison without changing its source, thresholds, selected activity or version. The demo always uses research recordings.

## Enterprise · A 90-second walkthrough

1. **The test** shows two identical wrist estimates from S10. Guess which one is closer. The two watches represent two moments in a single recording. The designs are illustrative. **Inside** separates the display, battery, board and skin-facing optical sensor. Select any component to inspect it. See the [hardware references](research/teardown.md).
2. **Signals** opens on the cycling clip at 00:18. The wrist estimate is 61 BPM while the ECG reference is 125.27 BPM. Try a minimum score of 75, then move to 00:20. A similarly large error gets through even the stricter filter. Return to 50.
3. **Compare** opens at the matching update in the longer activity segment. Drag the plot, play at 1×, 4× or 16×, switch participants, or jump to the largest V2 error. The player shows elapsed time from the start of the segment and the matching source value `end_s`. Use the participant ID and this value to locate the input row. The main comparison includes every window in that segment, including withheld readings.
4. **Alerts** starts at a false alert if available. Use S10 / Cycling with the default settings. Click any underlined count to jump to its next occurrence. Enable same-side suppression. V2 false alerts fall from 8 to 0 while missed events rise from 0 to 1. Reset the rules.
5. **Report** screens eight activities. Toggle V1 and V2 in the dot plot to see which reference events were missed. Select a dot to inspect a decision. Switch between error, missed events, coverage or false alerts to rank the activities. Expand the details for the underlying table. Choose **Cycling** in *Review scope* for the engineering case. Each participant improved on mean absolute error, yet false alerts increased from 19 to 21 and missed episodes from 25 to 27. Select a bar to inspect that participant's largest error. The example release checks hold the candidate for review.
6. **Method** explains the source, the filter and the definitions. Its threshold plot covers all 5,321 S10 updates, including transitions. The release table excludes transitions across all 15 people.

## Test another pair of versions

From the comparison, alerts or report screen, choose **Import CSV** or **Manage CSV**. Download the cycling example, replace values with anonymised, aligned data and import a UTF-8 CSV. It stays in the current tab and clears on refresh. **View sample** switches to the built-in data without removing a loaded comparison. **Clear review** discards the in-memory comparison after confirmation. A refresh removes the input and offers a choice to re-import or view the sample. The signal and 3D pages always show the original S10 demonstration.

```
subject,end_s,activity,ecg_bpm,v1_bpm,q1,v2_bpm,q2
S10,3040,4,125.27,61,74,64,72
```

The schema accepts up to 100,000 updates and 16 MiB. Use anonymous IDs, one row per participant every two seconds, integer time, matching 8-second windows and integer quality scores from 0 to 100. BPM must be between 1 and 300. Labels are 0 transition (excluded), 1 seated reading, 2 stairs, 3 table soccer, 4 cycling, 5 driving, 6 lunch, 7 walking, 8 desk work. Each new participant or activity starts a new alert state. Use a label 0 row for a session break. Supply precomputed estimates for both versions. The browser evaluates these supplied windows. It does not derive the two estimates from a personal archive or an arbitrary raw waveform.

**Report CSV** includes the activity scope, the source reference, any optional limits, the review flags, participant regression count and the timestamp of the largest V2 error. A local reference is a short fingerprint of the parsed windows and excludes the filename. It is for comparison only. In a single-activity view it also includes per-participant rows. **Print / Save PDF** uses a one-page print layout for the bundled data. Turn off browser-generated headers and footers. For more than 16 participants the printed chart shows the 16 largest increases in MAE. The single-activity CSV includes everyone.

The kit's `PulseTrust-input-windows-S10.csv` is an import example from one cycling segment. The `PulseTrust-report-*.csv` files are results for the built-in multi-person study. Use **Manage CSV → My input windows** for a re-importable copy of a local comparison. Do not send either file to someone who should not see participant IDs.

## Reproduce

- [Signal definitions, estimator and validation design](research/README.md)
- `data/records.js` contains the S10 optical and acceleration clips, ECG timing and single-recording curve.
- `data/cohort.js` contains the two estimates, scores and published ECG-derived reference for each update.
- `health-import.js` reads files, `transfer.js` handles time zones, units and CSV parts, and `archive-store.js` handles aggregation and encrypted storage.
- `validation.js` defines matched, repeated, false and missed episodes. `import.js` validates CSV files. `workbench.js` and `work.css` render the analysis and release sheet.
- `watches.js`, `internals.js`, `charts.js`, `copy.js`, `app.js`, `index.html` and `style.css` provide the original replay, 3D interaction and navigation.
- `vendor/` includes Three.js, Inter Tight, Newsreader, IBM Plex Mono and their licenses.

From the project root, use Python 3.12 with NumPy and Node 22+ for offline checks and packaging.

```sh
python3 research/test_records.py
node tools/health-import-test.cjs
node tools/import-test.cjs
node tools/policy-test.cjs
node tools/garden-test.cjs
node tools/insights-test.cjs
node tools/transfer-test.cjs
python3 tools/package.py
```

Optional local preview with `python3 tools/preview.py` serves just the standalone file on loopback. The optional browser tests require Playwright and Google Chrome. `tools/check.cjs release/PulseTrust.html` checks the 3D pages and responsive layout. Run `node tools/live.cjs` for animation and navigation, and `node tools/review.cjs` to check the workbench, exercise CSV imports and regenerate the PDF examples. For the personal side run `node tools/vault.cjs release/PulseTrust.html`, `node tools/personal.cjs` and `node tools/wearable-flow.cjs release/PulseTrust.html`. Run `node tools/garden.cjs release/PulseTrust.html` and `node tools/circle-test.cjs` for Pip, analytics and two-tab play. Use Node 22+ for the file tests. Screenshots use the local temporary directory on macOS. After all checks run `python3 tools/kit.py` to assemble the offline kit.

The following additional browser checks use throwaway profiles, synthetic fixtures and the bundled research demo. Set `PT_EVIDENCE` to a temporary directory to keep screenshots and test exports.

```sh
node tools/first-use.cjs
node tools/import-safety.cjs
node tools/tab-safety.cjs
node tools/review-safety.cjs
node tools/field-check.cjs
```

## Data and authorship

Reiss, A., Indlekofer, I. & Schmidt, P. (2019). [PPG-DaLiA](https://doi.org/10.24432/C53890). UCI Machine Learning Repository. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Adaptations include aligned excerpts, wrist estimates, quality scores and event-level simulation. Retain attribution when redistributing the adapted data.

Product concept and design direction by Zhongguo Cai. The heart symbols reflect optical estimates, with synthesized audio cues following ECG beat annotations after reveal. There is no live monitoring. This educational prototype is not intended for medical use or device certification.
