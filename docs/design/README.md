# AET Design Guide

Shared design rules for AET 2026. Read this guide first, then only the relevant
page pattern below. These are requirements, not proof of implementation;
[status](../status.md) and the [checklist](../migration-checklist.md) own progress.

| Work area | Detailed reference |
| --- | --- |
| Homepage, navigation, Blog, institutions and motion | [Website patterns](website.md) |
| Ask Ava chat, controls, transitions and office contact | [Interface and motion](ava.md) · [Logo study](ava-logo.md) |
| Application forms, customer Status, pre-evaluation and CRM | [Business UI patterns](business-ui.md) |
| Business email | [Email design](../email-templates.md#visual-design) |
| Key page conversion and service redesigns | [Conversion goals](../service-page-template.md#conversion-goals-by-page), [component selection](../service-page-template.md#reusable-implementation) and [review checklist](../service-page-template.md#verification-and-delivery) |
| Article writing | [Blog requirements](../blog-requirements.md) |
| Source assets / configuration | [Asset provenance](../../ASSETS.md) / [Development](../development.md) |

## Content and identity

- Be professional, clear, reliable and approachable: readable service information,
  generous space and obvious application/contact actions.
- Avoid unnecessary secondary labels and descriptions. Let the layout do the explaining.
- Preserve approved wording, service names, testimonials and attribution. Do not
  invent metrics or change fees, turnaround, memberships, ratings or acceptance
  claims during visual work. Distinguish preliminary assessment from formal evaluation.
- Use the official ATA company profile for verification; never publish AET's ATA
  membership ID in copy, metadata or image alt text.
- Follow the [approved service scope](../development.md#service-scope). Keep
  Editing/Proofreading and China Consular Authentication out of navigation,
  service cards and footer links; their historical price records do not change scope.
- Read prices from `lib/pricing.ts`, office facts from `lib/contact.ts` and
  localized interface copy from `messages/*.json`. Preserve source qualifications.
  Homepage wording and hierarchy are specified in [website patterns](website.md).

## Logo

Assets live in `public/brand/`; sources and licenses belong in [ASSETS.md](../../ASSETS.md).

| Placement | Asset | Display rule |
| --- | --- | --- |
| Light header | `aet-logo-header.svg` | 300px desktop; 202–220px phones |
| Navy footer | `aet-logo-footer.svg` | Up to 280px, contained by its column |
| Large emblem | `aet-emblem.png` | Preserve proportions and clear space |
| Browser/application icons | `aet-icon-16/32/48/192/512.png` | From `aet-browser-icon-source.png` |

Header/footer lockups use a raster emblem and outlined Poppins Semibold lettering
at 520:120. Preserve both lines — “American Education and” and
“Translation Services,CORP (AET)” — including CORP and (AET) in image alt text.
Transparent PNG exports also remain available.

Do not recolor, stretch, rotate, shadow or blend logos. Keep clear space of at
least one quarter of the emblem height and retain source masters. Header/footer
artwork and full-map/red-A/road browser icons have transparent backgrounds; the
separate 180px Apple touch icon keeps its white canvas. Favicon frames are 16/32/48px.

## Flat Content and Liquid Glass

**Keep content on the page. Use depth to show where people can act.**
Apply this pattern to lists, forms and reviews. The
[CRM list and drawer](business-ui.md#list-and-drawer) show how it works
when a screen contains many records and controls.

- **Start with one continuous background.** Align headings, labels and values
  to shared edges. Group related content with spacing and type weight. Add a
  thin divider where people need to follow a row or find the next record.
  Keep loading placeholders on the same background as the finished content.
  Use the single pale, static gradient backdrop in `SiteDocument` across layouts.
  Keep page wrappers transparent and use `--section-tint` for subtle bands.
  Preserve solid surfaces for controls, tables and dark sections. Hide the gradient
  backdrop for printing and forced colors.
- **Give each boundary a purpose.** Try removing the fill, outline, radius and
  shadow together. If the grouping is still clear, leave the frame out.
  Keep distinct surfaces for independent tasks such as a sign-in dialog or
  for repeated groups that would otherwise run together, such as separate
  qualifications. Keep editable fields and keyboard focus easy to identify.
- **Use Liquid Glass selectively.** A floating toolbar, an open menu or a
  moving selection can sit above the reading surface. Give related controls
  one shared backdrop. Use a subtle highlight or shadow to convey depth and
  keep text legible over the content beneath. Reuse the
  [shared Liquid Glass controls](../../components/ui/README.md).
- **Let motion explain the action.** Move the selection between tabs and
  expand search from its trigger. Keep surrounding content steady. The active
  choice and available actions must remain clear without blur or animation.

## Color

Use shared tokens from `app/globals.css`. Pale blue and cool white dominate;
navy supplies contrast and orange identifies application actions. Blue tints may
support gradients. Logo red/gold remain in artwork; rating stars may stay gold.

| Token | Value | Role |
| --- | --- | --- |
| `--paper` | `#F8FBFE` | Page background |
| `--blue` | `#EAF4FC` | Pale-blue surfaces |
| `--surface` | `#FFFFFF` | Cards / light text |
| `--ink` | `#18334E` | Primary text / navy surfaces / blue-button hover |
| `--muted` | `#5B6D7E` | Secondary text |
| `--action-blue` | `#284F75` | Standard buttons / outlined actions / metrics |
| `--accent` | `#507FA6` | Supporting graphics |
| `--line` | `#D9E5EF` | Borders and dividers |
| `--footer` | `#142E45` | Footer |
| `--orange` | `#C7471D` | Application action / restrained emphasis |
| `--orange-hover` | `#A93816` | Application-action hover |

White on the orange token has approximately 4.83:1 contrast. Keep semantic status
colors distinct: green saved/success, amber attention, red errors/destructive actions.
The general application's green forward/black Back buttons are an explicit
[form-specific rule](business-ui.md#general-application), not a global button change.

Group notes and instructions with heading weight, alignment and spacing. Give
notices and summaries a subtle background tint and padding. Keep cards and notices
free of decorative vertical accent borders. When action is required, name the
status and give the next step a clear label.

## Typography and spacing

### English heading capitalization

Use Title Case for authored English page, section, dialog and card titles on
the public website, in application and Status flows, in CRM and in branded
emails. Capitalize the first and last word and major words, including verbs
and pronouns. Lowercase articles, coordinating conjunctions, infinitive “to”
and short prepositions such as “at”, “by”, “for”, “in”, “of” and “on” in
the middle of a title. Examples include “Check Your Evaluation Status”,
“Documents and Payment” and “What’s Next?”.

Write the capitalization in the English copy source. Use sentence case for
complete reader questions in FAQs and articles, instructions, body copy and
status messages. Buttons, navigation, field labels and badges keep their
established UI wording. Preserve proper names, acronyms, approved service
names, customer-entered values, quotations and imported editorial titles.
Chinese and Spanish follow their own language conventions.

### Type scale

Host fonts locally with `font-display: swap` and retain licenses. Values below
are CSS-pixel targets at a 16px root; use fluid rem limits without shrinking the
root. Poppins uses Arial/sans-serif fallback; decorative display roles are defined
in [website patterns](website.md#display-typography).

| Role | Weight | Desktop | Mobile |
| --- | --- | --- | --- |
| Body / service descriptions | Poppins 400 | 16–19px; line height 1.7–1.8 | 16px |
| Navigation / buttons | Poppins 600 | 15–16px | 14–16px |
| Hero | Poppins 600 | 61–102px | 44–64px |
| Section headings | Poppins 600 | 34–72px | 32–48px |
| Short labels | Poppins 600 | 12–14px | 12px |

Heading line height is about 1.0–1.15 with restrained -0.035em to -0.045em
tracking. Keep paragraphs around 45–65 characters wide; reserve uppercase for
short labels. Chinese needs appropriate fallbacks and natural line heights;
longer Spanish copy must wrap. CRM uses its own denser, heavier type scale.

| Layout | Desktop | Mobile |
| --- | --- | --- |
| Content | Maximum 1280px; about 56px gutters | 20px gutters; 16px at narrow widths |
| Section spacing | 96–120px | 56–72px |
| Header | 86px | 76px |
| Card gaps / padding | 24–28px / 32–48px | 16–20px / 24–32px |
| Card / large-panel radius | 24–30px / 30–40px | 22–26px / 24–30px |

Leave 24–32px from headings to supporting copy and 48–72px before main section
content. Allow taller sections and cards instead of shrinking or truncating copy.
Use soft shadows and keep decorative shapes outside the reading path. Compact
business cards and forms use the [business UI dimensions](business-ui.md).

## Interaction, accessibility and language

- **Never display diagonal outbound-link arrows anywhere in the AET interface.**
  This includes `↗`, `ArrowUpRight`, `ExternalLink` (the arrow leaving a square),
  and equivalent SVG/CSS icons. The rule applies to public pages, staff navigation,
  tools, cards, buttons, tables and customer flows, including hover/focus states
  and links that open in a new tab. Keep the destination label and, where useful,
  a meaningful leading icon such as a calculator, document or globe. Indicate
  new-tab behavior with localized accessible text when needed, not an arrow.
  Dropdown/disclosure chevrons, sidebar toggles and functional Back/Next arrows
  remain governed by their existing interaction rules.
- Closed single-select dropdowns use the shared custom 16px chevron in
  `app/globals.css`: **14px from the right edge and 44px right text padding**, on
  desktop and mobile. Preserve native `<select>` behavior; do not add a second
  SVG arrow or override these values in individual pages. Composite shells have
  no trailing padding so the select's right edge aligns with the visible shell.
  Multiple-selection/listbox controls retain native styling; forced-colors mode
  restores the native arrow for visibility.
- Text fields, textareas and dropdowns use the shared focus tokens: a 1px
  `#507FA6` blue edge and 4px `#C4E0FC` outer halo with no outline gap, following
  the control radius. Keep the ring while focused after mouse or keyboard use;
  remove it on blur. Do not force blur on selection. Composite field shells use
  `data-focus-ring` so icons, text and chevrons share one ring without an inner
  outline. Forced-colors mode retains a 2px system-color outline.
- Global CSS supplies these defaults, and this guide is the requirement for new
  components. Reuse the global tokens and shell attribute instead of duplicating
  local arrow/focus definitions. These field rules do not change navigation
  disclosures or the separate focus treatment for links, buttons and choices.
- Provide real destinations, at least 44px touch targets, visible focus/hover/active
  states and keyboard access. Do not represent an unavailable action as a saved result.
- Group related action buttons in a wrapping flex or grid container. Use the
  container’s gap for spacing between buttons (typically 12px) and leave space
  above the group when it follows body copy (typically 24px). Align button heights
  within each row. On narrow screens, stack receipt buttons at equal width in reading
  order. A lone action starts at the group’s leading edge.
- Use native disclosures and scrolling where appropriate. Keep text and actions
  available without animation; reduced motion stops continuous movement, pinned
  fact changes and smooth scrolling. Hide decorative/duplicate content from
  assistive tools. Page content must remain readable without enhancement.
- Only designated rails and tables may scroll horizontally. Preserve wrapping,
  normal vertical reading flow and usability at 200% zoom; avoid page-wide overflow.
- Customer pages share localized navigation/footer and EN `/`, ZH `/zh`, ES `/es`
  structure. Staff `/admin/*` pages stay English-only without locale prefixes.
- An explicit locale wins, then saved preference, browser language and English.
  Switching preserves page, query and fragment. Retired customer access pages
  discard obsolete token fragments without exchanging them. Never change the customer's language
  through staff navigation. Missing translations use English and are flagged.
- Preserve institution names, full company wordmarks and application screenshots.
  Mark translated testimonials as translations; imported Blog bodies and legal
  pages retain their approved English-only behavior. Do not invent missing translations.

## Acceptance and maintenance

- Reject diagonal outbound-link arrows during design review, including on
  desktop/mobile and hover/focus states; do not reintroduce them from UI templates.
- Verify branding, approved copy, shared prices, destinations, samples and images.
- Check 320/390/760/850/1440px and 200% zoom for wrapping, clipping, controls and
  local scrolling; exercise affected desktop/mobile states in the in-app browser.
- Check keyboard/focus, contrast, meaningful alt text, native disclosures, reduced
  motion and fallback reading order. Target WCAG 2.2 AA without claiming certification.
- Follow [AGENTS.md](../../AGENTS.md) for checks and server ownership; no local production build.
- Update the existing rule in its owning guide. Keep progress, deployment state
  and test transcripts in status/checklist/dated evidence, not this design guide.
