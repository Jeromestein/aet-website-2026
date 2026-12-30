# Certified Translation content provenance

Imported September 29, 2026 from the local legacy website at
`server-54.213.58.23/americantranslationservice.com/`:

- `en.json`: `e-notarized-content.html` and `e-notarized.php` metadata.
- `zh.json`: `e-notarized-content-zh.html` and `e-notarized-zh.php` metadata.
- `es.json`: `e-notarized-content-es.html` and `e-notarized-es.php` metadata.

## Service guide

The page index matches the “What Is Certified Translation?” heading. All
locales keep the four original definition items and summarize PDF and signed
hardcopy delivery in one sentence. The header and introductory quote buttons
lead to the three steps at `#apply`. In `#areas`, the shared office map shows
hours, phone and email for the selected [U.S. office](../../lib/contact.ts).
Its quote button opens a message to that office with a localized subject.
Visitors email scans and agree on the price and delivery date before payment.

The shared carousel uses twelve undated [translation reviews](../../components/testimonials.json)
with the original Google profile images. The page retains its localized heading.

The [BBB profile](https://www.bbb.org/us/ca/irvine/profile/translators/american-education-and-translation-services-corp-1126-1000124199)
reported 17 years in business on December 30, 2026. Review that figure at the
August anniversary. The [ATA certificate](../../public/images/certified-ata.jpg)
records membership since 2009. The USCIS answer summarizes the
[USCIS Policy Manual](https://www.uscis.gov/node/89011) and leaves acceptance
to the receiving agency.

The ten featured languages prioritize South Asia, the Philippines, South
America and Africa. The regional disclosure lists the remaining examples.
English is omitted. The order reflects the owner's service priorities.

## Shared catalog exceptions

Pricing and shipping use `PricingTable` and `lib/pricing.ts`, matching the new
Pricing page. No AET amounts or turnaround values are duplicated in this content.
The older degree $75, transcript $100, birth $90 and marriage $90 estimates are
replaced by shared starting rates $70, $80, $80 and $80. The shared catalog also
includes the PDF copy row. Source quote qualifications, extra-copy mailing-fee
exclusion, general-translation link and shipping policy are retained outside tables.

## Static markup and assets

Allowed markup: paragraphs, links, bold/emphasis, line breaks, h3, lists and images.
Removed Bootstrap/layout wrappers, inline styles, event attributes, scripts and
comments. Link targets use localized internal routes, external references or local downloads. Blank-target
links use noopener/noreferrer; images have dimensions, alternative text and lazy
loading. This renderer must never accept user-submitted HTML.

The pricing section links to three unchanged sample PDFs in `public/down/`:
`BachelorDegreeCertificate.pdf`, `MarriageCertificate.pdf`, `BirthCertificate.pdf`.
The interactive map replaces the static `public/images/USAMAP.png` on this page.
The original asset is retained alongside the legacy `images/ata.jpg` copy at
`public/images/certified-ata.jpg` used on the homepage. All five files were
checked against the originals byte-for-byte.
