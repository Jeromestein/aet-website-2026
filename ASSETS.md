# Asset and content provenance

## 2026 changelog

`public/changelog/2026/` contains the web edition of AET's 2026 review.
The 27 WebP files are English interface captures from the archived and
updated AET website, AET App, and email templates. Applicant and transaction
examples use demo data. The payment comparisons show the local interface
before and after changes at `b77fe48` and `18b458b`. The diagrams are
rendered locally by `illustrations.js`.

The interactive Ava chapters reuse the wordmark from `components/ava.tsx`.
The conversation, contact details and usage metrics are fictional. The
fee example uses the standard course-by-course rate in `lib/pricing.ts`.

Keep the offline presentation, meeting notes, source exports and sharing
archive in the ignored `AET-2026-IT汇报/` directory, outside `public/`.
The web edition does not require any of those files at build or run time.

## Evaluation hero

`public/images/evaluation-diplomas.webp` is a 1402 × 1122 transparent
illustration generated with imagegen for the Evaluation page and encoded
as WebP at quality 89. The diplomas and transcripts are fictional and
contain no customer records.

## Certified Translation hero

`public/images/certified-translation-documents.webp` is a 1402 × 1122
transparent illustration generated for AET with the built-in ImageGen tool.
The Spanish birth certificate and English translation are fictional samples.
No customer material or third-party reference image was used. The original
PNG was encoded with `cwebp -q 89 -alpha_q 100 -m 6`.

<details>
<summary>Generation prompt</summary>

> Use case: product-mockup. Asset type: one standalone photorealistic, high-end editorial cutout for the right column of an education and certified translation company's website hero. Transparent background with real alpha. Landscape canvas aspect ratio 5:4.
>
> A pair of clearly fictional illustrative SAMPLE documents showing a Spanish-language birth certificate and its matching certified English translation. View from above, subtle three-quarter perspective and tactile real paper edges, attractively fanned on a slim dark navy presentation folder. Left sheet is ivory security-patterned stationery rotated slightly counterclockwise with a restrained ornamental muted teal border. Its clear, correctly spelled large serif title reads “Acta de Nacimiento”. Right sheet of crisp white paper overlaps only the inside edge of the left, rotated a little clockwise, with dark navy heading “CERTIFIED TRANSLATION” and subheading “Birth Certificate”. Both headings are prominent, fully visible, and distinct. Both sheets have a pale diagonal SAMPLE watermark and abstract fine linework suggesting corresponding fields and small typeset paragraphs, no personal data. One subtle embossed generic gold medallion of a simple abstract sunburst with a small blue ribbon near the bottom of the English translation as a focal point. Premium subtle paper texture, navy, powder blue, teal and warm white. Realistic directional window light from upper left, soft contact shadows between the papers, crisp silhouette. Scale the arrangement to fill the frame with a narrow even safety margin so all edges are visible.
>
> Only this single grouped object. No surrounding scene, hands, table, pens, flags, UI, captions, extra words outside the documents or marketing graphics. No real official seals, recognizable emblems, government names, serials, barcodes, signatures or identities. No external backdrop or checkerboard, no strong cast shadow outside the object.

</details>

## Zelle recipient QR code

`public/payment/zelle-info.png` is an unchanged copy of
`aet-app/public/info-aet21-com-zelle-qr-code.png` from the previous AET
Status page. The decoded recipient matches the public Miami and California
Zelle email. Only display it for that matching recipient. Omit it in tests
using simulated recipients and for Boston and New York.

## CSLB institution logo — October 10, 2026

`public/images/institutions/directory/CSLB.png` is an unchanged copy of the
392 × 99 PNG used in the [CSLB website header](https://www.cslb.ca.gov/images/header_organization.png).
Its checksum is recorded in `content/institutions/assets.json`. The mark identifies
the listed agency; it does not indicate CSLB endorsement of or affiliation with AET.

## CSLB Blog illustrations — October 8, 2026

- `public/images/blog/cslb-construction-documents.png`: 1672 × 941 editorial
  illustration generated with the built-in imagegen tool. Copied unchanged from
  `/Users/plusone/.codex/generated_images/01a11ce3-305f-74d3-a218-7ee43f7a910f/exec-d4b8c1fe-39f6-4c85-bbcf-7d05f66f3c70.png`.
  It is labeled as AI-generated and represents no real office, document, or endorsement.
- `public/images/document-consultation.jpg`: reused unchanged from the licensed
  Mizuno K / Pexels asset documented below. The article presents it as an illustrative
  stock photograph, with a responsive crop that keeps the people and files visible.
  No AET employment or client relationship is asserted.

Both figures have descriptions, captions, explicit dimensions, responsive image
sources, and lazy loading through Next Image. Original source files remain intact.

Generation prompt:

> Use case: photorealistic-natural. Asset type: a wide editorial photograph-style illustration for an educational blog about using overseas academic credentials toward a California contractor license. Create one polished, natural-looking image, landscape 16:9 composition. Scene: a quiet architect or construction planner's desk beside a softly lit window. Subject: an unbranded white hard hat, neatly spread blue architectural floor plans, a plain navy document folder with cream academic-looking papers partly visible, a mechanical pencil and a small metal ruler. The academic papers should be understated and contain no legible text, seals, signatures, badges or official-looking emblems. Background: softly defocused low-rise building under construction, subtle and secondary. Calm morning daylight, realistic paper and plastic textures, restrained pale blue, white, warm neutral and navy palette to fit a professional education and translation website. Objects should be composed together naturally in the central 75 percent so the image works in responsive web layouts. All main objects fully framed, no people, no oversized props, no text overlay, no collage, no labels, no logos, no CSLB branding, no diploma ribbon, no graduation cap, no approval stamps, no watermark. This is illustrative editorial artwork, not a claimed real office or evidence of accreditation.

Institution directory additions (September 30, 2026): 17 unchanged legacy logos
are stored in `public/images/institutions/directory/`. Source paths and SHA-256
digests are listed in `content/institutions/assets.json`. The source's WCUI image
is correctly paired with Smith Chason College; West Coast University uses a text
placeholder. See [directory provenance](content/institutions/README.md).

About additions (September 30, 2026): `public/images/about/` contains 11 unchanged
legacy archival photographs and the original client-logo collection. Photo origins,
excluded out-of-scope imagery and historical-use context are documented in
[About provenance](content/about/README.md). No stock or generated photos were added.

Source: `/Users/plusone/Desktop/Code/server-54.213.58.23/americantranslationservice.com/` (existing AET website).

Evaluation additions (September 29, 2026): `public/down/applicationform.pdf`,
`public/evaluation_report.pdf` and
`public/images/FCE-Clients.jpg` are unchanged copies of the same legacy paths.
The client image retains its 948 × 810 dimensions and artwork. Source checksums
match all three files served locally. Institution references remain source claims,
not new endorsements. Text provenance is in
[content/evaluation/README.md](content/evaluation/README.md).

| New asset                   | Original asset                 |
| --------------------------- | ------------------------------ |
| public/images/aet-logo.png  | images/e_logo.png              |
| public/images/hero.webp     | images/asian_women_lgtm.webp   |
| public/images/graduates.jpg | images/Graduation-Students.jpg |
| public/images/ata.jpg       | images/ata2.jpg                |
| public/images/bbb.jpg       | images/BBB2.jpg                |

Service descriptions and FAQs are adapted from the existing homepage and its linked service descriptions. The five legacy client testimonials come from `home-content.html`; at the owner’s request, xiao h uses only the second original paragraph as an excerpt, while the other four reviews remain complete. Undated relative timestamps are omitted. Experience, language coverage, ATA membership and BBB imagery originate from the existing site; they have not been independently recertified. No new institutional endorsements or review counts are introduced.

The hero photograph is used illustratively; no identity or employment relationship is asserted. All photos remain local. Interface icons use lucide-react (ISC license).

## Licensed stock photography

- `public/images/document-consultation.jpg`: "Two Women Looking at Files in the Office" by Mizuno K, [Pexels photo 12903274](https://www.pexels.com/photo/two-women-looking-at-files-in-the-office-12903274/). Downloaded September 23, 2026 at 1600 px width under the [Pexels License](https://www.pexels.com/license/). Former process illustration, retained as an unused asset after replacement with application screenshots. The people are not identified as AET employees or clients.
- The existing `graduates.jpg` remains in use at the user's request.

## Course-by-course evaluation samples

The owner provided two English PDFs for the Evaluation page and formal
application. All three interface languages share these files.

- `public/cbcevaluation_report.pdf` keeps the existing URL and replaces
  the legacy sample with the supplied South Korea report (animal science,
  bachelor's and master's degrees, 11 pages). The file is unchanged.
- `public/cbcevaluation_report_argentina_brazil.pdf` covers forestry
  engineering in Argentina and Brazil (bachelor's, master's and doctoral
  degrees, 15 pages). The public copy replaces an applicant surname on
  page 7 and a document authentication code on page 13. Keep the original
  outside the published assets.

## Online application screenshots — December 29, 2026

The homepage and Evaluation page share four screenshots per language in
`public/images/application/{en,zh,es}/`. Playwright captured the local AET
interface at 2× resolution. The first three images show
`/application?service=evaluation` and the fourth shows the Status uploader.

- `application.png` shows the empty contact fields and selected service.
- `evaluation.png` shows report types, samples and processing time.
- `purpose.png` shows Licensure / Exam Eligibility and its instructions.
- `documents.png` shows how to choose files or return later.

The Status capture used simulated responses for a submitted application with
no files. No customer data or application ID appears in the images. No real
application was submitted and no files were uploaded.

## Retired application screenshots — September 28, 2026

Captured directly in the Codex in-app browser from
https://app.americantranslationservice.com/credential-evaluation-application.
The PNGs under `public/images/application/` are cropped screenshots, with no
recreated interface or altered form content:

- `application-purpose.png`: expanded purpose menu (labeled Service Type in the
  source app) and sample-report links. Renamed from `evaluation-type.png` to
  distinguish purpose from report type.
- `client-information.png`: application title, progress stages, and empty client form.
- `service-selection.png`: live Services-step screenshot showing Document-by-Document,
  Course-by-Course, and Expert Opinion Letter. Reached with fictional demo data;
  no application was submitted. The screenshot contains no applicant details.
- `document-upload.png`: cropped from the owner's supplied September 28 status-page
  screenshot. Includes only the file chooser, drop area, upload guidance, and Upload
  Files button; excludes the browser URL, application ID, and existing file list.
- `office-selection.png`: retained unused; office selection is not document submission.

No real personal data was entered, no files were uploaded, and no application was
submitted. Placeholder examples belong to the live form. Automated approval blocked
further reading of the individual status record, so the upload image uses the
owner-supplied screenshot instead of a new capture of that record.

## Typography

Poppins (400, 500, 600, 700), Fraunces (600, 700), and Gaegu (700) match the IRFC theme font families. Latin WOFF2 subsets are hosted in `public/fonts/`, sourced from Google Fonts on September 23, 2026. SIL Open Font License texts are included alongside the fonts. The page no longer relies on a remote CSS import to load fonts.

## Institution carousel

The 16 logos in `public/images/institutions/` are copied unchanged from the legacy homepage section in `home-content.html`, preserving its institution names and recognition copy. They are displayed in two rows of eight. This reuse does not independently verify or expand the legacy relationship claims.

| Local filename | Legacy source |
| --- | --- |
| SNU.png | `/images/SNU.png` |
| OHSBE.png | `/images/OHSBE.png` |
| NIH-logo.jpg.webp | `/images/NIH-logo.jpg.webp` |
| uoalegal.jpeg | `/images/trusted_by_institutions/uoalegal.jpeg` |
| California-state-board-of-PHARMACY.png | `/images/partner-logo/California-state-board-of-PHARMACY.png` |
| Angelo-State-University.png | `/images/partner-logo/Angelo-State-University.png` |
| GCU.png | `/images/partner-logo/GCU.png` |
| FLORIDA-LEGAL-GROUP.png | `/images/partner-logo/FLORIDA-LEGAL-GROUP.png` |
| NYC-FIRE-DEPARTMENT.png | `/images/partner-logo/NYC-FIRE-DEPARTMENT.png` |
| ISBE.png | `/images/trusted_by_institutions/ISBE.png` |
| USC.png | `/images/partner-logo/USC.png` |
| NMPED.png | `/images/trusted_by_institutions/NMPED.png` |
| ALEX-LAW.png | `/images/partner-logo/ALEX-LAW.png` |
| COLLIER-SHERIFF.png | `/images/partner-logo/COLLIER-SHERIFF.png` |
| Universal_Technical_Institute_Logo.jpg | `/images/Universal_Technical_Institute_Logo.jpg` |
| SCC-WCUI.png | `/images/SCC-WCUI.png` |

## AET logo family

Created September 23, 2026 from the owner-supplied `aet-app/public/web-app-manifest-512x512.png`. The original file is unchanged. The full emblem and compact monogram were generated with the built-in imagegen tool, then exported at web sizes. Horizontal lockups pair the emblem with outlined Poppins Semibold lettering. SVG files embed the raster emblem; they are not fully vector. PNG exports retain transparency.

Assets live in `public/brand/`. Next.js icon files are `app/favicon.ico`, `app/icon.png`, and `app/apple-icon.png`; `public/site.webmanifest` declares the 192px and 512px icons. Prompt specifications are retained in `public/brand/GENERATION.md`.

Browser and application icon update (September 23, 2026): the owner selected the full-map artwork supplied as `codex-clipboard-6c35dfb9-f79d-4d2f-98e6-5e2140b2c6fd.png`. An unchanged copy is stored as `public/brand/aet-browser-icon-source.png`. All active favicon, Apple touch, and manifest icons are proportional exports of this artwork on a square white canvas. The generated compact monogram is retained only as an unused source asset. Header and footer artwork is unchanged.

## Hero BBB artwork refinement — September 28, 2026

`public/images/bbb-hero-transparent.png` is a transparent 2172 x 724 PNG edited
from `public/images/bbb.jpg` with the built-in imagegen tool. The original remains
unchanged and is still available elsewhere on the page. The Hero derivative removes
the white tile and filled badge background, retaining the BBB torch/lettering and
“A+ Rating” in a compact navy lockup. This is an AI-edited presentation derivative,
not newly supplied official BBB artwork or an independent verification of the rating.
CSS frames the transparent margins without changing the saved pixels.

Prompt: Edit the existing BBB A+ Rating badge into a transparent horizontal trust
mark for a pale-blue Hero. Preserve the BBB torch, lettering, SM and proportions;
remove the surrounding border and white/navy backplates. Place the exact text
“A+ Rating” in navy beside a thin separator. No additional words, stars, shields,
certification claims, shadows, gradients, or mockup background.

## Certified Translation credentials — December 30, 2026

- The [ATA directory](https://www.atanet.org/member-directory/american-education-and-translation-services-llc/)
  lists AET. The [membership certificate](public/images/certified-ata.jpg)
  records corporate membership since 2009.
- The [BBB business profile](https://www.bbb.org/us/ca/irvine/profile/translators/american-education-and-translation-services-corp-1126-1000124199)
  lists AET's Irvine address and phone number and shows an A+ rating.
- The [Google business panel for AET in Florida](https://www.google.com/search?q=american+education+and+translation+services+%28aet%29+florida)
  showed 5.0 out of 5 from 211 reviews at the Palmetto Bay office. The
  credentials row uses the shared score without a review count. Ratings
  reflect the date checked and require manual verification when updated.

## Client testimonial carousel — September 28, 2026

The five original avatars in `public/images/testimonials/` are unchanged copies of the
legacy `images/testimonials/` files: `xiao_h.png`,
`North-American-Economic-Herald.png`, `Andrew-Ryan.png`, `Nicole Truong.png`
(renamed `Nicole-Truong.png`), and `Niva-E.png`. Those five original homepage reviews are
retired from the shared carousel.

Google rating checked September 28, 2026 in the owner-provided Google search:
[American Education and Translation Services (AET), Florida](https://www.google.com/search?q=american+education+and+translation+services+%28aet%29+florida).
The business panel displayed 5.0 out of 5 (209 reviews at the time of checking).
The section displays the score without a hard-coded review count and links to
that search with tracking parameters removed. This rating is a verified snapshot,
not an automatically updating feed.

## Google review excerpts and avatars — December 30, 2026

[Carousel records](components/testimonials.json) use verified five-star reviews
from [Miami](https://www.google.com/search?q=american+education+and+translation+services+%28aet%29+florida#lrd=0x88d9c41318a0b189:0xa93e92c67c06fc2f,1,,,,),
[Boston](https://www.google.com/search?q=American%20Education%20and%20Translation%20Services%20AET%20Malden%20MA#lrd=0x89e371615ee05da7:0x5c461af3e67b4779,1,,,,)
and [Irvine](https://www.google.com/search?q=American%20Education%20and%20Translation%20Services%20AET%20Irvine%20CA#lrd=0x80dcdff2dce918fb:0x25998125b0fa43b4,1,,,,).
Office IDs identify the listing. Each record retains the original language,
author, full review or verbatim excerpt, and localized versions. The blockquote
citation points to the review share URL where available or the author's public
Google Maps reviews. The only visible review link is the Florida rating header.

Local 64 × 64 PNGs in `public/images/testimonials/` are the unchanged Google
profile images, including initials where the reviewer has no photo. The
[selection rules](lib/testimonials.ts) send just the twelve localized cards
to the carousel. No dates or office labels are rendered.

The rating header uses an unchanged copy of the [Google wordmark](https://www.google.com/images/branding/googlelogo/2x/googlelogo_color_272x92dp.png)
at `public/images/testimonials/google-wordmark.png` (544 × 184). The mark belongs
to Google and identifies the source of the displayed rating.

## Footer social icons — September 28, 2026

`components/social-icon.tsx` contains the LinkedIn, Yelp, Facebook, and Google
brand outlines from the legacy site's `font-awesome-4.7.0/fonts/fontawesome-webfont.svg`
(glyphs F08C, F1E9, F082, F1A0). Font Awesome 4.7 font artwork is by Dave Gandy
and licensed under SIL OFL 1.1: https://fontawesome.com/v4/license/. The outlines
are rendered as monochrome SVGs beside the existing platform labels. Brand names
and marks remain the property of their owners.

## Transparent browser icons — September 28, 2026

`public/brand/aet-browser-icon-transparent.png` is a background-removal derivative
of the owner-selected `aet-browser-icon-source.png`, produced with built-in imagegen.
Prompt: Remove only the white background, including enclosed white gaps; preserve
the full blue United States silhouette, red A, navy/gold road, outlines, colors,
and proportions. Use genuine transparent alpha, no shadow or new content.

The original source is retained. Proportional exports with transparent square
canvases replace `app/icon.png`, the 16/32/48px frames in `app/favicon.ico`, and
`public/brand/aet-icon-{16,32,48,192,512}.png`. The separate Apple touch icon retains
its white background. This supersedes the browser/manifest white-canvas export
described above; header/footer lockups are unchanged.

## Restored legacy logo wording — September 28, 2026

Header/footer SVG wordmarks now reproduce the owner-provided legacy logo text:
“American Education and” / “Translation Services,CORP (AET)”. The original
embedded emblem, 520:120 canvas, transparent background, and light/dark colors
are retained. Poppins Semibold glyphs are exported as vector outlines from the
local licensed font; matching PNG exports remain 1560 x 360. No AI regeneration
was used for this text correction. Image alternative text includes the full name.

Logo readability follow-up: enlarged the outlined wordmark by 7.5%, moved its
start from x=158 to x=132, and proportionally reduced the embedded emblem to
120 x 88 within the unchanged 520 x 120 canvas. Full wording and colors remain
unchanged; synchronized the transparent 1560 x 360 PNG exports.

## Certified Translation additions — September 29, 2026

Unchanged files copied from the local legacy site: `down/BachelorDegreeCertificate.pdf`,
`down/MarriageCertificate.pdf`, `down/BirthCertificate.pdf`, and `images/USAMAP.png`,
under the same `public/` paths. Legacy `images/ata.jpg` is saved as
`public/images/certified-ata.jpg`; the existing homepage ATA asset is unchanged.
All five served files match their source bytes. Source map and ATA links remain.
See `content/certified-translation/README.md` for content provenance.

## Restored blog batch — September 30, 2026

The 18 restored articles add 26 unique legacy image files under
`public/images/blog/legacy/`, copied byte-for-byte. Together with the prior batch,
77 generated bodies use 83 unique source images (175 placements); the Boston
pilot retains its separate assets. Source paths, dimensions and SHA-256 digests
are recorded in `content/blog/migration-report.json`. Alt descriptions were checked
against source-image contact sheets; dated promotional/site/review captures use
historical disclosures. No new stock image or generated illustration was added.
The missing A2Z image affects two source placements and is explicitly recorded;
no substitute image or recreated branding is used.

The subsequent two standalone English articles add ten more unique legacy images
and 16 placements. Final generated collection: 79 bodies, 93 unique image files,
191 placements, plus the separate pilot. Institution/agency website screenshots
remain historical source captures; no new endorsement is asserted by migration.

The [education article](content/blog/posts/credential-evaluation-for-education.json)
retains its Unsplash credit for `fce-education.jpg`. The caption links to the
[Wallpapers.com listing](https://wallpapers.com/wallpapers/study-4k-and-school-supplies-js8w0qz7lr90apnf.html)
as an additional image reference. The original photo and its link to `/evaluation` are unchanged.

## Restored evaluation guides

The four guides add 15 image placements, reusing 11 existing images.
The importer copies `degreeevaluation.jpg`, `employment.jpg`, `h1b-people.jpg`
and `USCIS.png` from the legacy site's `images/` directory to
`public/images/blog/legacy/` with lowercase filenames. The USCIS Policy Manual
screenshot appears in a historical disclosure. See the
[migration report](content/blog/migration-report.json) for dimensions and hashes.

## Credential evaluation landing page

`public/ads/evaluation-us-map.svg` contains the state outlines, coast colors
and office markers from the owner's *AET Credential Evaluation Landing Page.pdf*.
The campaign header and shared footer use the standard AET logos. The sample report
uses HTML, CSS and the local Poppins fonts.
The source PDF and its placeholder reviews are not served.

## Contact office map

[`us-state-paths.json`](components/offices/us-state-paths.json) reuses the
projected state outlines from the owner's [campaign map](public/ads/evaluation-us-map.svg)
in its original 9750 × 6100 coordinate system. The two California paths show
an approximate north/south split. The [office map data](components/offices/office-map-data.ts)
defines the groupings and approximate city markers separately from the outlines.

## Square advertising images — November 11, 2026

`public/ads/` contains four separate 1254 x 1254 static PNG images for an
English-language multi-image creative. Upload order, exact generation prompts,
source paths, dimensions, byte sizes and SHA-256 hashes are in `manifest.json`.

| File | Source and treatment |
| --- | --- |
| `01-professional-support.png` | AI-assisted square reframing and retouching of `public/images/hero.webp`, the retained legacy website photograph. |
| `02-credential-evaluation.png` | AI-assisted square reframing and retouching of `public/images/graduates.jpg`, the retained legacy graduation photograph. |
| `03-document-consultation.png` | AI-assisted square reframing and retouching of `public/images/document-consultation.jpg`, the Mizuno K/Pexels photograph credited above. |
| `04-document-translation.png` | Original AI-generated illustrative document-review still life with a navy folder, reference books, glasses and pen. |

All four were produced with built-in image_gen. Original assets remain unchanged;
existing source provenance continues to apply to the three derivatives. People
are illustrative subjects, not identified AET employees or clients. The generated
papers are fictional, not customer records or examples of certified reports.
Images contain no promotional overlays; English title/body belong in Ads Manager.
No government seal, approval, endorsement or new business claim was added.
