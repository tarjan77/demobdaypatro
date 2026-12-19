# Birthday Patro calendar data

`src/lib/data/bsCalendar.ts` is the standalone app dataset: one row per BS year with Gregorian Baisakh 1 and twelve month lengths. The conversion code is original TypeScript; there is no dependency on a live converter.

## Evidence

- BS 1975–1999: first day of each month manually selected in [Hamro Patro date converter](https://www.hamropatro.com/date-converter).
- BS 2000–2083 plus Baisakh 1 2084: first day of each month from Hamro Patro's public monthly calendars (`https://www.hamropatro.com/en/calendar/{year}/{month}`), individual date pages, and converter for missing pages.
- 1,309 historical month starts define 39,812 consecutive dates (1918-04-14 through 2027-04-13). Every historical month is 29–32 days and historical years are 365–366 days. This establishes agreement with Hamro Patro's displayed dates, not independent verification against physical government calendars.
- BS 2084–2100: provisional month lengths from nepali-datetime 1.0.8.5, continuing from the Hamro Patro verified Baisakh 1 2084. Future Hamro Patro pages were sampled but sometimes conflict with this projection. No future years are certified; replace forecasts with published month starts as they become available. The provisional source even includes some 364/367-day years.
- The Python package metadata says MIT, while its upstream repository includes an Apache 2.0 license. The repository license is reproduced in `public/licenses/nepali-datetime.txt` with copyright 2026 Amit Garu. Source: https://github.com/amitgaru/nepali-datetime and https://pypi.org/project/nepali-datetime/1.0.8.5/. Only factual month lengths were used; their format was changed for this application.

`tests/hamro-month-anchors.json` preserves collected source dates, including incomplete future observations for future audits. Regression tests enforce all historical anchors, check the entire supported range round-trips in both directions, and test actual reminder calculations.

Run `npm run test:calendar` after changing the dataset. When updating, verify all 12 month starts and the following Baisakh 1, preserve earlier verified dates, validate continuity, then move the verified-year cutoff. Do not treat a successful round trip as independent evidence of historical accuracy.
