# Birthday Patro calendar data

`src/lib/data/bsCalendar.ts` is the standalone app dataset: one row per BS year with Gregorian Baisakh 1 and twelve month lengths. The conversion code is original TypeScript; it has no runtime dependency on another converter or service.

## Evidence

- BS 1975–1999: first day of each month selected in the [Hamro Patro date converter](https://www.hamropatro.com/date-converter).
- BS 2000–2100 plus Baisakh 1 2101: first day of each month from Hamro Patro's public monthly calendars (`https://www.hamropatro.com/en/calendar/{year}/{month}`), individual date pages, and the interactive converter for missing pages.
- 1,513 month starts define 46,022 consecutive dates (1918-04-14 through 2044-04-13).
- BS 1975–2083: 39,812 dates through 2027-04-13. Every historical month is 29–32 days and historical years are 365–366 days. Agreement with Hamro Patro's displayed dates is not independent verification against official physical calendars.
- BS 2084–2100: 6,210 future dates derived exclusively from Hamro Patro's currently displayed month starts, replacing the previous nepali-datetime projection. These dates are provisional; Hamro Patro shows 367 days for 2087 and 364 for 2096. Preserve the source values now and review each future year when official dates are published. The previous nepali-datetime attribution/license is retained as provenance of the earlier revision, not as a source of current date data.

`tests/hamro-month-anchors.json` preserves the collected source dates. Regression tests enforce all month starts and ends, check the entire supported range round-trips in both directions, and test actual reminder calculations.

Run `npm run test:calendar` after changing the dataset. When updating, verify all 12 month starts and the following Baisakh 1, preserve earlier verified dates, validate continuity, then move the verified-year cutoff as appropriate. A successful round trip is not independent evidence of historical accuracy.
