# Personal review

Open **Health review**, then switch between 7 and 28 calendar days. Each button in the metric strip shows the change in the mean on paired dates. The chart shows all available daily values for that metric. Solid teal is the latest period and dashed grey is the prior period. Point, tap or use the arrow keys to inspect a date pair. Select a different metric to compare its dates.

## Dates and gaps

The most recent dated record in the archive anchors both windows, even if it came from a historical file. A 7-day review ending 14 December compares 8–14 December with 1–7 December, pairing the same weekdays. A 28-day review uses the same logic with a four-week offset. Dates advance by whole ISO calendar days, independent of local daylight-saving changes. The display updates whenever the review is opened. No background job runs while the app is closed.

The date counter at the top includes any day with at least one measurement. Each metric has a separate count of observed and paired days. If either date lacks that metric, it contributes no pair. Gaps break the plotted line. A recorded zero remains a valid measurement.

## Change calculation

For a metric present on both dates in at least half the window (4 of 7 or 14 of 28), the two headline averages are calculated over exactly the same set of pairs. The change subtracts the previous average from the current one. The largest change is the pair with the largest absolute difference. The half-window minimum is a display rule chosen for this prototype. It has no clinical interpretation. Below that minimum, only the mean over available current days is shown. Values are rounded independently at display time.

Sleep is shown in hours, exercise in minutes and SpO₂ changes in percentage points. Heart rate uses the archive's daily sample mean, resting heart rate is a separate metric and the HRV field expects SDNN in milliseconds. See [the import guide](health-import.md) for accepted fields and aggregation details.

This is a retrospective description of wearable records. A change can reflect a device switch, schedule, wear duration or missing measurements. The review does not diagnose conditions, assess fitness, or classify readings as healthy or unhealthy.

## Privacy and rewards

Comparisons use daily values indexed locally. This module makes no network request and reads no event notes, profile nickname or credentials. The reward button calls the local check-in handler only when explicitly pressed. The report sends the handler no health measurements. An empty archive has no claim button.

Run `node tools/insights-test.cjs` from the project root for checks of missing data, unequal coverage, observed zeros, leap dates and both period lengths.
