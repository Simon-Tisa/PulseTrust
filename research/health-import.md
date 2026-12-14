# Personal file import

Open the personal archive and choose a file exported from your device. Parsing runs locally, needs no vendor account or API, and returns only the supported fields. The importer does not store or upload the original file. Keep your originals for future use. Source names can contain your name or a device identifier. Review them before sharing any export.

## Direct inputs

| File | What is read | Limits |
| --- | --- | --- |
| [Apple Health export](https://support.apple.com/zh-cn/guide/iphone/-iph5ede58c3d/ios) | The HealthData XML itself or the ZIP containing it. Common filenames include export.xml and 导出.xml. Steps, heart rate, resting heart rate, HRV (SDNN), oxygen saturation, asleep stages and workout duration. | UTF-8 XML, ≤2 GiB archive and ≤2 GiB selected member. Other files, clinical CDA, routes, ECG and unsupported fields are ignored. |
| [Garmin Connect activities](https://support.garmin.com/en-GB/?faq=W1TvTPW8JZ6LfJSfK512Q8&identifier=1555457&tab=topics) | UTF-8 summary CSV including Activity Type, Date and Time, or 活动类型、日期、时间, in English or Chinese. Activity minutes and optional average HR metadata. | ≤32 MiB. Prefer YYYY-MM-DD HH:MM:SS. Ambiguous dates and unsupported formats are skipped. HR averages never become individual pulse readings. |
| [Garmin FIT activity](https://developer.garmin.com/fit/file-types/activity/) | One original .fit or ZIP with one .fit. Session timer minutes (elapsed duration as fallback), optional average HR metadata, and timestamped heart rate records. | ≤32 MiB for the selected activity. Uses activity-level local offset if present, otherwise UTC. No chained files, GPS tracks, proprietary fields or all-day monitoring imports. |
| [WHOOP band](https://support.whoop.com/s/article/How-to-Export-Your-Data) | Standard ZIP or an individual `physiological_cycles.csv`, `sleeps.csv` or `workouts.csv`. Resting heart rate, blood oxygen, actual sleep minutes and workout minutes when present. | English headers. Journal entries, GPS, strain, recovery and proprietary scores are ignored. |
| [Oura Ring](https://support.ouraring.com/hc/en-us/articles/360025441594-Export-Share-Your-Oura-Data) | Membership Hub ZIP or one `sleepmodel.csv`, `dailyactivity.csv` or `dailyspo2.csv`. Sleep duration, steps and average blood oxygen when present. | English schema. Daily scores, billing, personal details and nested pulse series are ignored. Some older Trends tables are also readable. |
| Long CSV | One observation per row. Convert other manufacturers’ exports to this format first. | ≤32 MiB UTF-8, comma, tab or semicolon separated. No direct vendor integration for Huawei or Xiaomi. |

## Bands and rings

**WHOOP.** In More, open Data Export (on iOS, look under App Settings). Request the export, then download it from the email. The [official export guide](https://support.whoop.com/s/article/How-to-Export-Your-Data) describes the available tables. Choose the ZIP or one CSV. Sleep is attributed to the day of waking. In one ZIP, a valid main sleep in the sessions file takes precedence over the cycle summary for that day. Additional naps still count. A cycle without a valid wake timestamp contributes no readings. Workout average heart rate is saved as session metadata only. Fixed UTC offsets are preserved when supplied. A zone name alone leaves timestamps as local wall times.

**Oura.** Sign in to the [Membership Hub](https://membership.ouraring.com/) and select **Export data → Request your data**. Return there to download the ZIP when notified. Oura's [download instructions](https://support.ouraring.com/hc/en-us/articles/360025441594-Export-Share-Your-Oura-Data) specify seconds for durations. PulseTrust converts `total_sleep_duration` to minutes. It accepts timed sleep and nap records and skips periods marked as rest or deleted. A legacy Trends CSV can supply `date`, `Total Sleep Duration`, `Average Resting Heart Rate` and `Steps`. [Oura retired its old web dashboard](https://support.ouraring.com/hc/en-us/articles/4409086524819-Oura-Membership) in October 2026. A sleep-period mean or minimum pulse is never treated as a resting measurement. Conflicting daily step totals in one file are rejected. If separate exports contain different Oura totals for the same day, the daily chart takes the larger value so a second import does not double-count steps.

**Check before saving.** Fields vary across export versions. The parser matches headers and checks filenames as well inside ZIPs. The [Oura data models](https://cloud.ouraring.com/v2/docs) and published [Oura export layout](https://peakappsstudio.com/oura-export-viewer/export-oura-data/) inform the table mappings. An unsupported layout can be converted to the template below. Use the original ZIP or the individual CSVs for a period, avoiding multiple exports of the same period from different services. PulseTrust does not merge [WHOOP's RMSSD](https://support.whoop.com/s/article/Heart-Rate-Variability-HRV-Insights-WHOOP-Metrics?language=en_US) or Oura's average HRV into the SDNN field. Do not convert them to `hrv` manually.

The Apple adapter reads recorded intervals, not a device's complete sleep model. It excludes Awake and InBed. To assign a wake date, it groups adjacent asleep intervals from the same source with gaps of at most 30 minutes and a combined span of at most 18 hours. It does not add minutes for gaps. This grouping is a heuristic. Other metrics use the local start date. A Garmin CSV clock duration is interpreted as HH:MM:SS or MM:SS.s. Check daily totals if a device records overlapping data or paused workouts.

## Duration totals

The archive adds non-overlapping sessions on the same date and counts any shared time once. When a FIT session contains pauses but no pause positions, the displayed total is a conservative lower bound consistent with the recorded active minutes and start/end times. For a CSV with no end timestamp, the active duration is treated as uninterrupted from the start. An undated time of day, such as a sleep total with only a calendar date, contributes a daily lower bound instead of being added twice.

## CSV specification

```csv
date,metric,value,source,start,end
2026-05-08,rest,61,Example watch,2026-05-08T07:02:00+08:00,
2026-05-08,sleep,430,Example watch,2026-05-07T23:30:00+08:00,2026-05-08T06:40:00+08:00
2026-05-08,steps,8740,Example watch,,
```

Only date, metric and value are required. The optional avg_hr column preserves workout average heart rate in bpm when present. This figure is kept separate from individual HR samples. Use YYYY-MM-DD dates, numeric values with a decimal point and no unit text. Optional start and end take ISO timestamps. Include an offset when known. For sleep, date is the wake day, which may be the day after a stage ends. For steps, the optional `step_kind` column takes `total` (one reported cumulative value for that day) or `interval` (each row adds steps and needs a start or end). Untimed rows are daily totals. If multiple distinct times from the same source and day lack a type, select one in preview. For cumulative exports take care to check file order before choosing the last value. Conflicting values always require a choice.

Offsets and UTC timestamps referring to the same instant share a duplicate key. A source label, metric, time interval and, for measurements other than steps, the value identify a reading. A missing workout average heart rate can be filled by a later copy. Revised readings with a different value can remain distinct. For steps the same interval with a changed count is a conflict. Matching does not infer a common device identity from different source names. Overlapping step intervals with different boundaries can still overcount. For each date, the displayed count takes the largest of the source totals and sums of that source's increments.

When an import has no UTC offset, check the device time zone shown in preview or select a fixed offset. The browser's local option applies the offset for each recorded date. Nonexistent local times are skipped. For older profiles you must confirm a zone before updating potentially overlapping unzoned rows. The app checks nearby dates for the same metric and source. If the source crossed zones, split imports by day and verify against the source file before committing.

A fractional SpO₂ reading such as 0.98 needs confirmation. Conversion multiplies the fraction by 100. Values at or below 0.01 are excluded even when converting. Sessions longer than their start/end window by more than one minute are excluded. Check the number and reasons for skipped rows before saving.

| metric | Unit |
| --- | --- |
| hr, rest | beats per minute, sampled and resting respectively |
| steps | whole steps |
| sleep, workout | minutes |
| hrv | SDNN in milliseconds. Do not mix in RMSSD. |
| spo2 | percent on a 0–100 scale, e.g. 98 |

## Export and transfer

- **Individual CSV** uses UTF-8 with a BOM. Each part has a header, at most 250,000 records and at most 32 MiB. Import the parts into the same profile. The CSV carries the supported readings, sources, explicit step types and available workout average heart rate. It omits events and rewards. The unchanged sample template and flagged demo files are for preview only.
- **Daily JSON** is a summary with units and synthetic status. Event text is opt-in. Do not use it as an input file or a backup.
- **Encrypted .ptvault** restores all dates, readings, events and Pip progress using the original password and a new nickname. The nickname and envelope metadata remain visible. A profile is limited to 600,000 readings, 10,000 events and a payload small enough to fit the 220,000,000-byte restore limit. Save before moving to a different browser or origin. Stale browser tabs must unlock the latest revision before downloading files.
- No vendor sign-in, live device pairing or manufacturer write-back is implemented. The synthetic fixtures exercise only the documented layouts. Schema changes and additional languages require a fresh check.

## Implementation and tests

`await HealthImport.parse(file, 'en', progress, {from: '2026-01-01', to: '2026-12-31'})` returns format, records, skipped and filtered. Locale, progress callback (0–1) and inclusive date range are optional. Skipped counts unsupported or invalid data rows, filtered counts valid rows outside the selected period. Records carry date, metric, value, source, start and end, with optional avgHr for workouts. The parser limits each result to 250,000 records. For larger archives, filter by date and repeat in batches. A separate limit of 250,000 raw sleep intervals and 500,000 FIT samples/sessions applies before date filtering.

The browser streams XML through a bounded tokenizer. It does not resolve external XML references or expand custom entities. ZIP decoding selects one XML or FIT, or up to three named CSVs from one supported wearable brand. Every selected member has length and CRC checks. Each CSV must be UTF-8 and at most 32 MiB uncompressed. Supported ZIP methods are Store and Deflate. Encrypted and ZIP64 archives are unsupported. If raw Deflate is unavailable in the browser, extract the XML, FIT or CSV manually. FIT parsing checks file and nonzero header checksums according to the [Garmin protocol](https://developer.garmin.com/fit/protocol/). Format and numeric checks do not determine the accuracy of any health measurement.

For preview, call `HealthImport.parse` with `{preview:true}`. Then use `PulseTransfer.prepare` to confirm units and timestamps, `PulseTransfer.align` to resolve older timestamps, and `ArchiveStore.merge` on a copy for deduplication. Resolve any blocked or unresolved state before saving. `node tools/transfer-test.cjs` checks all 14 synthetic inputs, a 250,001-row split, a multibyte CSV byte limit and time-zone handling.

Run `node tools/health-import-test.cjs --examples` with a recent Node 22+ to verify the adapters and write 14 synthetic files into a new system temporary directory. Omit the flag to run without writing files. The WHOOP ZIP yields eight records over two days, including one main sleep and one nap on the first day. The Oura ZIP yields six records over two days, including a zero step total. Tests cover mixed-language filenames and headers, UTF-8 BOM, quoted fields, sleep across midnight, duplicate sleep summaries, nested Oura fields, split XML chunks, FIT offsets and compressed time, round trips, malformed inputs and checksums. These tests use no personal exports and do not establish compatibility with every firmware or export version.
