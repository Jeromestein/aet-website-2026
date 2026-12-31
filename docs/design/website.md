# Website Design Patterns

Read the [shared design guide](README.md) first. This reference owns public-site
composition, fixed copy and responsive behavior. Use the [service template](../service-page-template.md)
for interior pages and [Blog requirements](../blog-requirements.md) for writing.
Application and CRM rules belong in [business UI](business-ui.md).

## Homepage composition and copy

| Order | Section | Requirement |
| --- | --- | --- |
| 1 | Hero | Fixed copy, two service-specific actions, professional photo on pale blue |
| 2 | Institutions | One scrolling row of logos linking to the localized Evaluation page |
| 3 | Services | Foreign Credential Evaluation introduction above the Credential Evaluation and Other Services panels |
| 4 | AET at a glance / Why Choose Us | Five facts: experience, language coverage, ATA membership, BBB A+ and five-star Google reviews |
| 5 | Process | Four numbered online steps, Online/Email methods and prominent orange application action |
| 6 | Pre-evaluation | Graduation image, complete preliminary-assessment explanation and action |
| 7 | Questions | [FAQ accordion](../../components/faq-accordion.tsx) with independently expandable glass tiles and native disclosure fallback. Use a blue Liquid Glass contact button without an underline below the heading. |
| 8 | Our Offices | [Office map](#contact-office-map) with a quote action independent of the Email application method |
| 9 | Client feedback | Twelve Google reviews with avatars, selected by page |
| 10 | Footer | Practical navigation and legal links; no extra closing application panel |

Keep homepage section labels and the featured evaluation card free of decorative
numbers. Retain the four application step numbers and carousel counters.

Preserve the approved English wording; localized pages use corresponding translations:

| Element | Approved copy |
| --- | --- |
| Hero heading | Professional Translation & Credential Evaluations |
| Hero description | Professional translations and credential evaluations trusted by USCIS, colleges, and government agencies nationwide. |
| Below the description | Evaluations from $100 in 7 business days (rush available). We reply to emails within 30 minutes. Use the standard document evaluation price and turnaround from the shared catalog. |
| Hero primary | Apply for Credential Evaluation — orange, opens the formal application directly |
| Hero secondary | Contact for Translation & Other services — blue glass contact button with a localized destination |
| Institution carousel accessible name | Trusted by Leading Institutions |

The primary Hero action is “学历评估申请” in Chinese. These service-specific Hero
labels supersede the earlier generic Apply Now / Contact Us pair. The header's
separate Apply Now label remains. Preserve supporting headings such as Why Choose
Us, Other Services and What Our Clients Say, and original testimonial attributions.

Place the transparent BBB A+ artwork above the Hero heading, aligned with the
copy. Keep the service cards free of a trailing rating and contact row.
Keep the title and introduction above two equal-width panels. Align their
headings, service rows and dividers. Make all six rows individual links with
arrows. Link the first two evaluations to the corresponding report cards and
Expert Opinion Letters to its own page. Omit a separate evaluation footer link.
At widths of 1000px and above, fill the viewport below the sticky header and
allow longer content to extend naturally. Keep the mobile service rail.

Use the full-resolution graduation photo without a caption or gradient in the
homepage pre-evaluation panel. Its tall crop needs the original image height.
Place one short explanation below the question. Leave the list free of
dividers and place the application button directly after it.
List turnaround, relative cost and professional guidance. Bold “Credential Evaluation”
in the cost and guidance lines. Emphasize “Not sure what your foreign degree is equivalent to in the U.S.?”
in pale blue and “We provide:” in bold. Use an orange, text-only
Start Your Pre-Evaluation action without an arrow.

## Header and footer

- Use the full logo, translucent cool-white/blue sticky header, centered desktop
  navigation, separate language selector and orange Apply Now at the far right.
  Both desktop and mobile Apply Now use the same [formal application destination](../development.md#application-domains-and-staff-urls)
  as the homepage Hero. On Certified Translation, replace Apply Now with
  Get a Free Quote in both menus and link to the same quote steps as the hero.
  Keep `#process` available for links to the homepage instructions.
- Use [Liquid Glass](../../components/ui/README.md) from first paint on every
  public header, including the campaign layout. Give each menu one glass surface.
  Match its tint, blur and edges before the first WebGL frame and when WebGL
  is unavailable. Keep page controls from blending into the sticky navigation.
- Navigation order: Home, Evaluation, Translation, Other Services, Contact, Payment,
  Blog. Translation contains Certified Translation, Technical Translation,
  Interpretation, General Translation. Other Services contains Expert Opinion
  Letters, Notarization, Visa Services, Pricing. Mirror groups on mobile.
- Mark the current section with a glass capsule matching the rounded ends
  of GlassTabs. Keep the desktop capsule 32px tall inside a 44px target.
  Check the exact service in its menu. Use desktop TabBar motion for hover and
  keyboard focus. Keep the current label blue and return the highlight on exit.
  Keep the highlight stationary on mobile and with reduced motion.
- Languages are English, 简体中文 and Español; display EN/中文/ES with a globe and
  selected-language state. Home/logo links stay on the active localized homepage.
  Use maintained destinations; see [routing](../development.md#application-domains-and-staff-urls)
  and [compatibility](../app-url-compatibility.md), not historical link assumptions.
- Use compact desktop spacing at 1201–1392px. At ≤1200px, show the proportional
  logo, compact language selector and circular two-line menu with 44px targets.
  Open a navy viewport panel below the 76px header: numbered rows, expandable
  service groups, Apply Now below navigation, languages at the bottom.
- Let long menus scroll. With JavaScript, lock background scroll/focus; close on
  selection/Escape, restore trigger focus and clear open menus across breakpoints.
  Desktop dropdowns also close on outside interaction or focus leaving them.
  Native disclosures preserve basic access without JavaScript.
- Keep the navy footer compact. On desktop put the logo and one row of LinkedIn,
  Yelp, Facebook and Google icons on the left. Align Top Service and More Services,
  Popular Links and Office in three columns on the right. Use a thin divider above
  the copyright and legal row. Omit diagonal arrows.
- On phones, center the brand and keep Evaluation, Payment and Contact visible.
  Use native disclosures for More Services, Popular Links and Office. Keep Blog,
  Terms of Use, Privacy Policy and the full “2009 - Present” copyright visible.
  Maintain 44px targets and leave room for floating controls. Footer office links
  cover Miami, Boston, Los Angeles and Beijing independently of form eligibility.
- Keep the circular glass call link at the lower right on customer pages. Respect device
  safe areas and place it above the application summary or Status guide. Move
  it clear of nearby controls and hide it while space is tight or a menu or
  dialog covers the page. Keep the accessible label and tooltip in sync with
  the office and phone number. Default to Irvine and switch to Boston for
  visitors identified in Boston or one of New York City's five boroughs.
- When chat is enabled, place Ask Ava beside the phone on public information
  pages and on Payment, Application and Status. On those three forms, use
  the [compact stack or header slot](ava.md#small-screens) when the pair
  would cover the form. Restore the controls when a menu closes. On activation, slide
  Ask Ava to the bottom center, then expand upward into a single glass panel.
  Keep the input anchored above the keyboard as the transcript grows. Merge
  the send button into the field while waiting. Respect reduced motion.
  Offer phone and email for the same office throughout. When visitors ask for
  human help, point them straight to those buttons. Never ask for contact
  details in chat or promise a callback. Replace the input with the office
  actions after three replies. Closing clears the conversation and returns
  focus to Ask Ava.

## Contact office map

Place the [U.S. service areas](../../components/offices/office-map.tsx) and
selected office directly on the page background. On desktop, pair the map
and five-city Liquid Glass tab bar with the selected office on the right.
Use an H2 for office selection and an H3 for the selected city (28px and
21px on desktop, 24px and 19px when stacked on phones). Keep city labels
readable without enclosing them in pills.
Hover and focus on the map preview a region. Selecting a region, marker or
tab updates the address, hours, visit requirements and all available contact
channels together. Show one full-width Google map below both columns and
use its built-in directions control. Group Beijing and Taiyuan in one
initially collapsed Other Offices disclosure below the map. When expanded,
show both side by side on desktop and stacked on phones. Keep the office
anchors inside the disclosure so direct links reveal the contacts.

Reuse `OfficeMap` in compact mode on Home, About and service pages. Keep the same map and
tabs, with Irvine selected by default. Pair the office name with its hours,
primary phone, email and a quote button addressed to that office. Link the
name to its Contact section. Scope office IDs to the host section and keep
its URL intact when switching cities. For the Email application method,
use the selected office's evaluation phone and an application email action.
In the homepage Our Offices section, let the map and tabs fill half the
desktop layout up to 600px. Enlarge the contact details and quote button
alongside them. Keep the compact sizes on phones and in the Email guide.
On U.S. office pages, place one Google map beside the complete contact list
and below it on phones. Beijing uses the same contact layout without a map.

## Display typography

These extend the shared Poppins body/navigation/heading scale. Use local fonts,
Georgia/serif fallback for Fraunces and cursive fallback for Gaegu.

| Role | Font / weight | Desktop | Mobile |
| --- | --- | --- | --- |
| Homepage process heading | Poppins 600 | 40–58px | 30–40px |
| Process card heading | Poppins 500 | 24–34px | 24–28px |
| At-a-glance heading | Fraunces 600 | 51–101px | 42–59px; tablet 48–77px |
| Short figures (15+, 100+) | Gaegu 700 | 144–240px | 128–192px |
| Four-digit figures (2009) | Gaegu 700 | 101–160px | 88–136px |
| Fact labels | Poppins 600 | 19–26px | About 19px |

Fraunces line height/tracking: 0.98 / -0.055em; process card headings:
1.18 / -0.025em; Gaegu: 0.68–0.8 / -0.09em. Prevent clipping, leave 24–32px
between figures/labels and keep explanations 16px. Widen cards instead of shrinking figures.

## Hero, imagery and service components

- **Service pages.** Follow the [Evaluation-based template](../service-page-template.md)
  for [hero artwork and actions](../service-page-template.md#hero-and-right-hand-image),
  [links without underlines](../service-page-template.md#links-without-underlines)
  and [content surfaces](../service-page-template.md#content-glass-and-pricing).
  Place the service illustration beside the text on desktop and below the actions
  and help link on phones. Use Liquid Glass on the actions. Let the site gradient
  show through the hero.
- **Homepage portrait.** Use three heading lines on wide desktops and natural smaller-screen wrapping.
  Chinese uses two balanced lines. Copy may span 680px, supporting text 620px,
  with the desktop paragraph around 510px to avoid the portrait. Grow the section
  instead of shrinking text.
- Keep the homepage photo behind the copy on every viewport, person toward the right and
  pale-blue gradient strongest behind text/actions. On phones, allow 24px above
  the rating and 52px below actions, 20–28px before the paragraph and 28–36px before
  buttons. No fixed mobile height or separate photo block beneath the copy.
- Give hero buttons a minimum height of 54px on desktop and 50px on mobile.
  Allow long translated text to wrap. Reuse the orange [Apply Now link](../../components/ui/home-action.tsx)
  for a primary application or quote. On Certified Translation, give it the
  localized quote label and point it to the quote steps at `#apply`. The
  office selector then opens an email addressed to the chosen office.
- Use the [shared contact button](../../components/ui/contact-us-link.tsx)
  for secondary contact and call actions. Use a blue glass pill with white text and a
  leading message icon. Use a phone icon for direct calls. Preserve each
  action's wording and destination. Keep inline and navigation links as text.
- Images: education, office and document-review scenes with natural color/subtle
  blue overlays. Keep selected graduation imagery at useful resolution, faces and
  documents in consultation crops, and unrelated school logos unobtrusive. Stock
  people are illustrative, not named staff/clients. Use explicit sizes, responsive
  sources and accurate alt text; never enlarge a thumbnail into a feature image.
- Homepage facts and Evaluation benefits share `BenefitCard`: animated story on
  homepage, compact static cards on Evaluation. Clip the homepage `GlassLayer`
  to the asymmetric card outline, keeping text and focus rings outside the
  optical layer. Put comparisons in localized tables and standalone promises
  in cards without duplicating source prose.
- Use the liquid `BenefitCard` variant for Evaluation types and Why Choose AET.
  Give each group four equal columns on desktop. Keep the short application
  descriptions and follow the types with a goal-based report guide using the Pricing
  table layout and standard rates. Keep the receiving-organization reminder
  below the table.
- Use [ProcessStory](../../components/scroll-stories.tsx) for both the homepage
  and Evaluation. Both guides use a glass surface behind the numbered
  instructions. Round all four corners of each screenshot.
  Below the pinned screenshot, center the numbered caption and four dots.
  Highlight only the current step.
  The GlassLens tabs default to Online. Online explains
  contact and service → report and processing time → purpose and submission →
  Status upload. Email keeps the three steps, form PDF and acceptance reminder.
  These four explanatory steps are distinct from the unified application's
  three form steps.
  Support keyboard selection and expose both methods without JavaScript.
- Above 760px in both layouts, give the section label its own row. Align the
  tops of the main heading and Online introduction heading. Place the method
  tabs and application button on the same row, even when text wraps. Reuse
  the header's Apply Now button and localized destination in the Online
  introduction and the fourth step. Preserve the heading size, line breaks
  and tab positions when switching methods.
  Leave 64px before the online steps. Align screenshots and descriptions
  with those two columns. Pin the screenshot and update it on scroll when
  space and motion preferences permit. In short windows and with reduced
  motion, show each image beside its step. Align Email instructions beside
  the heading and span both columns with the compact office map below.
  On mobile, stack the Email steps, map and contacts below the tabs. Keep
  the Online introduction above its horizontal step carousel.
- In the homepage FAQ, reuse the header's Apply Now button below the online
  application, pricing and USCIS answers. Align it with the left edge of the
  answer and leave 16px between the text and the button.
- Use [screenshots of the current form and Status uploader](../../ASSETS.md#online-application-screenshots--december-29-2026)
  in the page language. Keep controls fully visible at their original proportions
  on the form background. Distinguish purpose from evaluation type.

## In-page navigation

Service, Pricing and legal pages and Blog articles use the same
[page index layout](../../components/page-index-layout.tsx) and
[section list](../../components/page-index.tsx). Keep the links in document
order. Align each two-digit number with the first line of its label. Indent
child links without numbering them. Keep legal section titles in English
under a localized heading. Omit the index when there are no entries.

On desktop, pin the index to the right of the reading column, below the site
header. Reserve space at the bottom for Ava and the phone button. Let long
lists scroll independently to keep the current link visible. Use a pale blue
Liquid Glass highlight for the current section and a separate inset keyboard
focus outline. Omit row dividers.

At widths up to 1000px or heights up to 400px, place the same list in a
native disclosure above the content. Start collapsed. Keep the numbering,
child links and current-section highlight when expanded.

## Mobile and motion

The shared guide owns focus, touch targets and reduced-motion requirements.
Use about 110px anchor clearance; compact header at ≤1200px and mobile Hero at ≤760px.

- **Peer-card rails at ≤760px:** Services, facts, testimonials, Online steps, report
  types and benefits: 85–90% card width, 16px gap, next-card cue and enough end padding.
  Featured evaluation card stays full width. Native horizontal overflow, `x proximity`
  snap, start alignment, DOM order and keyboard access. Omit arrows and counters
  on Evaluation types and benefits. Keep other controls labeled. Never autoplay
  or capture vertical gestures. No truncation; focused actions scroll into view.

- **Vertical reading:** Hero, forms, document requirements, FAQs, footer and Email
  instructions stay vertical. Online process cards use the numbered manual rail with
  previous/next controls; swiping is never the sole access method.

- **Institution directory:** Four source categories/anchors, search/filter, contained
  logos, names, descriptions and native disclosures for full application/timing notes.
  Use vertical phone results, with complete catalog/links available without JavaScript.
  Inclusion does not guarantee acceptance.

- **Campaign trust bar** — Place the five homepage facts below the hero with open
  space between items and no vertical dividers. On narrow screens, pair the first
  four facts and give the Google rating its own row.
  Use the on-page reviews as the rating link when available.

- **Institution carousel** — Use the shared 16 logos from `lib/institutions.ts`.
  The homepage shows only the compact 108-second row, directly below the hero.
  Standard and embedded layouts use two rows of eight moving left to right on 72/80-second
  cycles. Keep the embedded section transparent and center the header's
  Apply Now button below the rows.
  The campaign layout pairs a short heading with one 108-second row and omits
  the introduction and footer. Keep all variants free of tiles, borders, shadows
  and visible pause buttons. Pause on hover or focus and hide duplicate groups
  from assistive tools. Reduced motion uses native horizontal scrolling.

- **Standard and embedded carousel dimensions:** Slots 232×112px desktop / 156×88px below 600px; square
  emblems max 80/64px. Contain without cropping. Section padding 72/40px; introduction
  gap 32/24px; row gap 12/8px. Mobile copy 16px/1.6; directory link on its own 44px-high
  line.

- **Client feedback:** Show two complete desktop cards and half the next card.
  At ≤760px, keep one 88%-width card and a glimpse of the next. Crop white
  image margins inside the 48px circular avatars.
  Use twelve reviews per placement, in the same order across languages.
  Home and About mix eight evaluations, three translations and one interpretation.
  Start with Gabriella TenNapel, Arijit Roy and zaldy magpayo. Use evaluation
  reviews on Evaluation and written translation reviews on translation pages.
  Lead Interpretation with all available interpretation reviews, then fill
  the remaining places with translation reviews. Prefer personal photos within
  each category. Keep original avatars, label translations and excerpts, and
  omit dates and office labels. Keep the Google reviews link
  in the rating header only. Use the shared GlassCard with zero tint and no
  background fill. Keep all cards as tall as the longest review at each viewport.
  Place the full-color Google wordmark to the left of the 5.0 rating and review
  link. Leave 24px between the heading group and cards, or 16px at ≤760px.
  Omit the arrow row. Support native horizontal scrolling and let the left and
  right keys move between cards and wrap directly at the ends when focused.
  Announce the range only to screen readers. Omit autoplay and relative timestamps.

- **Facts:** Above 850px, sticky panel below header with labeled selectors: 65vh per
  fact + one viewport (425vh total), equal intervals over actual sticky travel so the
  last fact has reading time. At 761–850px, unpinned; at ≤760px, manual rail. Reduced
  motion/no JavaScript exposes all facts without pinning.

- **Process:** Desktop sticky imagery and numbered cards, 550–700ms transitions; at
  ≤850px place each image above its description. At ≤760px apply the accessible Online-
  step rail rule.

- **Other motion:** One-time fades: 16–25px / 400–650ms. Buttons: 150–250ms. Card lift:
  ≤3px. Reduced motion removes smooth/continuous movement; content remains readable
  without effects.

## Blog

Specific uses, countries, licensing scenarios and explanatory guides belong in Blog;
core offerings with distinct delivery needs remain service pages. Link related
articles instead of making a service subpage per use case.

Credential evaluation leads the headline, introduction, featured guide and default
list. Translation/interpretation/expert opinions use a quieter secondary selector;
this does not change sitewide service scope. Sort by original publication date,
newest first in every filter, with undated entries last.

Use the [shared article layout](../../components/blog/article-layout.tsx) for the
back link, title area, reading column and [page index](#in-page-navigation).
Keep the evaluation link below the desktop index. In authored guides, place AI
links before the mobile contents. Preserve semantic sections, prose, authorship
and dates.
Publish the index, articles and blog controls in English at `/blog`.
Link directly there from every site language and hide the language switcher on blog pages. Describe images
accurately and never present historical reports/reviews as current contacts or ratings.
