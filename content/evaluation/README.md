# Evaluation content provenance

Imported September 29, 2026 from the local legacy website:

- `en.json`: `americantranslationservice.com/e-evaluation-content.html`
- `zh.json`: `americantranslationservice.com/e-evaluation-content-zh.html`
- `es.json`: `americantranslationservice.com/e-evaluation-content-es.html`

Descriptions come from the corresponding PHP wrappers. Whitespace and markup
were normalized; prose, headings, report descriptions
and locale-specific claims were retained
as requested. Application instructions use the homepage’s shared `ProcessStory`
module with Online and Email tabs. Online contains the current four-step flow;
Email uses the three localized steps in `content/application-methods.json`.
The shared office map replaces the inline office list. The PDF link opens
the original application form, and the email action fills in the recipient
and subject for the applicant.
Acceptance reminders appear within the selected method. Required documents and
pre-evaluation notes remain in `applicationNotesHtml`. Chinese and Spanish retain
the source WES/ECE comparison, and shipping-policy wording differs. These are
preserved source claims, not newly verified facts or translations of the current
English page. On October 1, 2026, the owner requested replacing the NACES
affiliation wording in the Chinese and Spanish AET promise with a general
description of experienced credential evaluation professionals, consistent with
the existing English wording.

HTML fields contain only reviewed static paragraphs, links, emphasis, lists,
line breaks, and subordinate headings. Bootstrap classes, inline styles,
layout containers, icons, scripts, and event attributes were removed. Do not
place untrusted runtime or user-submitted HTML in these fields.

Evaluation and shipping tables use `PricingTable` and `lib/pricing.ts`; their
amounts are not duplicated here. Online pre-evaluation uses the same fixed
service price as the application, replacing the legacy USD 40–60 range.
Extra paper copies retain their range. `{{documentPrice}}`, `{{extraCopyPrice}}`,
`{{standardDays}}`, and `{{cutoff}}` interpolate shared facts into legacy copy.
Price labels and formatting follow the new Pricing module. Competitor figures
in localized comparison text are not AET catalog rates.

Retained internal links use current local routes and the active interface locale.
The four introductory links and six related articles point directly to the
English Blog. Expert Opinion Letters uses the same reading list. Labels follow
the available guides, including the 2026 ten-agency comparison. See the
[Blog source notes](../blog/README.md). Original external AI-summary links remain supplied.
The original application form, doctoral sample and FCE client image retain
their legacy paths. Evaluation and the formal application share the
[report links](../../lib/evaluation-samples.ts). The two owner-supplied
course-by-course samples are labeled by country in all three languages.
See [sample provenance](../../ASSETS.md#course-by-course-evaluation-samples).
The client montage is retained only as a
source asset; the owner marked it outdated and requested the homepage
institution selection and shared carousel instead. This import does not reconcile historical
claims or establish that external legacy pages will survive the domain migration.

The evaluation page uses twelve [evaluation reviews](../../components/testimonials.json)
with localized copy and the [recorded Google rating](../../ASSETS.md#client-testimonial-carousel--september-28-2026).

## English Google Ads page

Use [https://www.americantranslationservice.com/fce-google/](https://www.americantranslationservice.com/fce-google/)
as the Google Ads final URL. The former `/ads/credential-evaluation` path and
`/fce-google` redirect to it with campaign parameters intact.

The separate [campaign page](../../app/fce-google/page.tsx) follows
the owner-supplied *AET Credential Evaluation Landing Page.pdf*. The header and
in-page call links use Irvine. The floating call link follows the
[shared footer rules](../../docs/design/website.md#header-and-footer).
Both office addresses stay visible.
The shared fee catalog and online pre-evaluation total replace the PDF's old
pre-evaluation rate and clarify processing fees.

The campaign header displays the AET logo without a link, the Irvine phone
number and Apply Now on all screen sizes. Apply Now and the formal application
buttons open the same form directly. Get a pre-evaluation opens the
pre-evaluation form. Both follow the [public link setting](../../docs/development.md#application-domains-and-staff-urls).
The page uses the standard site footer.

Three historical homepage testimonials are quoted
in part. The Google score and review link follow the [homepage source](../../ASSETS.md#client-testimonial-carousel--september-28-2026).
The score is a recorded value. The page omits the placeholder review count.
