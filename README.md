# Adds Up

**Can this insurer's report be true?**

[Open the live page](https://rbbtz.github.io/adds-up/)

![329 reports drawn as marks. Nearly half are zeros, because they print the typical wait as zero](docs/screenshot.png)

## The problem

Before some care, a doctor has to ask the insurer. Since March 2026 many health insurers must [publish how often they say no and how long they take](https://www.cms.gov/initiatives/burden-reduction/overview/interoperability/policies-regulations/cms-interoperability-prior-authorization-final-rule-cms-0057-f).

Several sites already rank insurers on those numbers. I looked at a step before that: do the numbers hold together?

## What I found

I read the 2025 reports for 167 plans from six payers. That makes 329 reports, one for each plan and kind of request.

- **162 print the typical wait as zero.** The federal template now says a wait under a day must be given in hours.
- **One average is impossible.** UnitedHealthcare plan H0543 gives a middle wait of 2.4 days and an average of 0 days. If half the waits are 2.4 days or more, the average is at least 1.2.
- **One report has more appeals than denials.** Georgia Medicaid lists 16,276 denials and 598,537 appeals.

| Payer | Reports | Middle wait of zero |
|---|---|---|
| UnitedHealthcare | 124 | 2 |
| Humana | 82 | 62 |
| Aetna | 82 | 81 |
| Centene | 38 | 15 |
| Cigna | 2 | 2 |
| Georgia Medicaid | 1 | 0 |

The template is dated July 2026, after these reports were posted, and using it is optional. So a zero is a poor number and not a broken rule.

## Who it is for

**Primary user:** the person at a health plan who has to post the next report by March 31, 2027.

**Job to be done:** catch what a careful reader would catch, before it is public.

## How it works

- [`scripts/read_filings.py`](scripts/read_filings.py) reads the insurers' own PDFs into [`data/filings.csv`](data/filings.csv). Every row links to its source.
- [`src/checks.js`](src/checks.js) holds ten checks. Each is arithmetic or a line in the template.
- [`sql/summary.sql`](sql/summary.sql) makes the table. A test makes sure SQL and JavaScript count the same.

Rounding is allowed for. A test runs 4,000 random lists of waits through the average check, to be sure a true report is never called impossible.

## What it cannot tell you

- Whether a report is honest. Numbers can add up and still be wrong.
- Which insurer is best. They cover different people and count differently.
- Anything about the payers I did not read. I chose these six because their files could be read.

## Design

A zero is drawn as a zero, so the finding is visible before you read a word. The colors come from one set in _A Dictionary of Color Combinations_, which Sanzo Wada began in the 1930s. Every project of mine uses the same set. The typeface is Google Sans Flex, under the SIL Open Font License.

## Run it

```
python3 -m http.server
npm test
python3 scripts/summary.py     # run the SQL again
```

MIT license. The reports belong to the insurers that posted them.
