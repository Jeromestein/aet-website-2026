# Service Page Template

Use [Credential Evaluation](../app/%5Blocale%5D/evaluation/page.tsx) as the
reference for new and existing AET service pages. **Put the service, outcome
and next action first. Keep reading areas open. Use glass to distinguish
actions, the current selection and groups people need to compare.**

Start with [core design](design/README.md) and [website patterns](design/website.md).
The measurements below describe the Evaluation layout. Adapt them to the
content and verify the result. [Status](status.md) records completed checks.
The [migration checklist](migration-checklist.md) owns route and launch scope.

[Page structure](#page-composition) · [Hero and image](#hero-and-right-hand-image) ·
[Links](#links-without-underlines) · [Index](#page-index-and-section-rhythm) ·
[Glass and pricing](#content-glass-and-pricing) · [Examples](#applying-the-pattern-to-another-page) ·
[Components](#reusable-implementation) · [Mobile](#mobile-requirements) ·
[Review checklist](#verification-and-delivery)

## Before editing a page

1. Name the visitor's goal, the primary action and its **working destination**.
   Decide what a visitor who is unsure should do instead.
2. Capture the existing desktop and mobile page. List its headings, anchors,
   links, prices and repeated claims. Keep, combine, move or remove each block
   according to the decision it helps the visitor make.
3. Change one section at a time. Reuse the existing component and compare
   the same language, viewport and scroll position before and after.
   When two pages need the same behavior, put it in their shared component.
   Keep content, business rules and genuinely different layouts local.

## Source and content authority

- Read each locale's legacy content and wrapper before implementation. Preserve
  source prose, qualifications, samples, and real differences between locales.
- Use [the pricing catalog](../lib/pricing.ts) for rates, turnaround and shipping,
  [contact records](../lib/contact.ts) for offices and `messages/*.json` for
  translated interface text. Do not
  copy stale prices into content JSON. Record replaced values in provenance notes.
- Apply owner-approved revisions ahead of legacy copy and audit suggestions.
  Preserve the original request alongside revised items in the CRO checklist.
  For example, the approved guide retains the four application screenshots.
- Verify claims about response times, ratings, memberships and acceptance.
  Keep unverified historical claims in the source notes.
- Remove legacy scripts, inline styles, layout markup and commented-out workflows.
- Static HTML must be reviewed and restricted to allowed semantic markup. Never
  insert user-submitted HTML through the legacy-copy renderer.

## Page composition

Keep localized metadata, one H1, the shared header and footer, breadcrumbs,
an introduction and a relevant action. Preserve useful legacy anchors.
Choose the remaining sections by the questions visitors need answered.

| Visitor question | Treatment | Evaluation example |
| --- | --- | --- |
| What will I get? | Name the service and uses, then state the outcome, price and time. | The H1 names jobs, immigration and schools. The next line explains U.S. degree equivalency. |
| Is this for me? | Give a short definition and relevant internal links. Offer the next action where a reader can make a decision. | Bold the two terms, remove the Wikipedia links and end the definition with Apply Now. |
| How do I start? | Show the real steps, documents and contact options. Preserve step numbers. | The homepage and Evaluation share four illustrated instructions, Online and Email tabs and the application link. |
| Which option fits? | Describe the options in equal cards. Follow with a comparison only if it helps make the choice. | Report types and the goal-based comparison share one index entry. |
| What will I pay? | Show standard terms first. Expand rates, add-ons, deadlines and exceptions in context. | The full pricing action follows the rates. A California-specific guide sits below it. |
| Can I trust the result? | Use relevant samples, verified reviews, institutions and qualifications. | Keep sample PDFs easy to open. Put optional AI links after the article list, away from the main action. |

## Hero and right-hand image

**Reading order** — breadcrumb, optional short label, H1, one outcome sentence,
price and turnaround, applicable rush option, actions, optional help link.
Keep the image after this sequence in the document. Let the first screen
answer the main question even if the image has not loaded.

- **Copy.** Reuse the homepage's `hero-description`, bold `hero-price` and
  separate `hero-reply` line. Use “From” for a starting rate. Keep the
  unit and business-day qualifier. For quote-only work, explain how to get
  an estimate. Use the same base fee in the hero and fee summary. Explain processing charges
  in expanded details and at checkout. Evaluation uses $19 for pre-evaluation.
- **Actions.** On the continuous page background, place an orange tinted
  Liquid Glass application link beside a blue contact action when both are
  useful. Give a quote-led service its own primary quote action. Use the
  existing message or phone icon where applicable. Match button heights
  (54px in the Evaluation hero), leave a 12px gap and allow localized labels
  to wrap. One short help link may sit immediately below, such as a lower-cost
  pre-evaluation. Keep the heading, copy and image outside glass panels.
- **Desktop.** Align copy and artwork vertically in a `1.35fr 1fr` grid
  (about 57% and 43% of the space after the gap). Use a 24–48px gap and
  a balanced 36–60px H1. Preserve generous text space and natural wrapping.
  Let the page gradient continue through the hero without a bottom rule.
- **Artwork.** Show the deliverable, ideally as a single cutout with a
  transparent background, natural edges and a soft drop shadow. Preserve
  the whole subject, proportions and legibility. Keep prices, headings,
  action labels and captions in HTML. Use fictional or sanitized documents.
  Record the source, rights and processing in [ASSETS.md](../ASSETS.md).
- **Sizing.** The [diploma stack](../ASSETS.md#evaluation-hero) is a transparent
  1402 × 1122 WebP, roughly 5:4, displayed up to about 530px wide. Use this as
  a reference for similar artwork. Supply actual image dimensions, responsive
  `sizes` and localized alt text describing the subject. Load the main
  above-the-fold illustration eagerly. Use an empty alt for
  purely decorative images. Avoid stretching thumbnails or forcing a crop.
- **At 760px and below.** Stack text and actions first. Center the image
  below the help link at `min(76%, 350px)` with automatic height. Let the
  section grow. When the text column is narrow, wrap or stack the buttons.
  The homepage portrait remains a separate background-photo pattern.

## Links without underlines

Give links a visible cue before hover, including on touchscreens. Keep native
anchors, visible keyboard outlines and the original tracking and destinations.

| Context | Resting appearance | Interaction |
| --- | --- | --- |
| A term inside a sentence | Semibold blue `#075fa6`, pale blue background `#1676c414`, 4px radius. Repeat the background on wrapped lines. | Deep orange text and a warm tint on hover or focus. Keep neighboring words in place. |
| Standalone next step | Blue text followed by one horizontal →. Leave arrows out of dense prose. | On supported links, shift only the arrow 4px. Respect reduced motion. |
| Related article | Remove bullets. Make the whole row a link, at least 44px high, with a fixed-size right arrow. | Highlight the row with a pale blue fill and dark text. Keep the arrow aligned when titles wrap. |
| Application, quote, full pricing or file | Use a labeled glass action. For example, replace a lone “Pricing” link with “View Full Pricing”. | Use the shared control's focus and pressed states. Give each PDF a distinct label and a document icon. |
| Reveal more on this page | Use a summary with a chevron at the trailing edge. | Rotate it with the open state. Preserve keyboard operation and native disclosure behavior. |

Use the same cues for links in footnotes, expanded fees and sample text.
Keep ordinary bold terms visually distinct from links. Avoid diagonal arrows,
simulated underlines, duplicate icons and global resets that remove focus.

## Page index and section rhythm

- Group destinations by task. On Evaluation, “Report types & selection”
  points to `#service` and covers `#report-guide` until the next indexed
  section. Keep both IDs available to direct links. A deep link to one
  report may outline the target card within that group.
- Use the [shared page index](../components/page-index.tsx) in document order.
  Above 1000px, keep a sticky left column with two-digit section numbers.
  The wide reference uses 218px for the index, a 64px gap and a 110px top
  offset. Narrow the column and gap before crowding the content.
- Track the current section on scroll, resize and content expansion.
  Mark just one link with `aria-current="location"` and a light blue
  glass highlight behind its label. Omit row rules in this mode. Maintain
  a separate inset focus outline. Test the hash on direct load and after
  navigation. Account for the sticky header once, including root scroll padding.
- At 1000px and below, use wrapping chips above the content. Hide numbers
  and child links there. Keep the main destinations and current state visible.
- Keep one H2 per topic, H3s for subtopics and a common left edge. Start
  with 24px below a section heading, 64px between major sections and 44px
  on small phones. Aim to show a coherent decision in one screen where
  practical. Allow longer sections for real content, language and zoom.
  Remove decorative numbers, redundant headings, repeated sales claims
  and isolated contact rows. Keep navigation and procedure numbers.

## Content, glass and pricing

| Content | Use | Avoid |
| --- | --- | --- |
| Definitions, requirements, notes and lists | Transparent surface over the site gradient, readable line length and spacing | Large white backgrounds, stacked panels, rules above and below every block |
| Service types and benefits | Equal-width liquid cards with aligned icons, headings and copy. For four short items, use four columns, 14px gaps and 18px corners. | Giving the longest item the widest column or cutting off copy to force a fixed height |
| Comparisons | A semantic table with a subtle translucent background, row tints and fine lines where they aid scanning | A grid of nested cards that makes prices and times difficult to compare |
| Rate details | Flat, independently expandable rows showing service, base price and time or format while closed. Show options side by side when space permits and vertically on phones. | Hiding the starting price, repeating the summary when open or collapsing the separate full Pricing page |
| Secondary actions | A blue full-pricing button, clear glass sample links and a simple shipping disclosure | Repeating a large orange action for every resource |

For a choice table, start with **goal → recommended service → price → standard
time**. Use the same catalog records in the hero, cards, comparison and fee
details. Keep applicable conditions next to the decision, including any
recipient requirements, rush cutoff, shipping terms and processing fees.

## Applying the pattern to another page

| Page | Right-side visual | Action and content to adapt |
| --- | --- | --- |
| Certified Translation | A fictional birth certificate next to its matching English translation | Lead with a working quote or contact route. Show the approved pricing unit, formats, samples and actual ordering steps. Use a direct upload action only when available. |
| Contact | A map of verified office locations | Lead to office selection or a working contact method. Keep city, phone, email and hours available as accessible text independently of the map. |

These are design directions. Confirm each destination and claim before use.
The existing Certified Translation office, email and payment instructions
remain authoritative until the quote workflow changes. Never route translation
or interpretation visitors to a credential evaluation application.

## Reusable implementation

**Check what is enabled on the target route.** `ServicePage` already supports
the image, description, buttons and help link. Section tracking is currently
enabled for `/evaluation` only. Several styles, including the transparent
hero, link treatment and table tints, also use Evaluation-specific selectors.
When adopting these on another page, share the relevant option or style
and check both routes. Keep other service pages unchanged until reviewed.

| Module | Usage |
| --- | --- |
| [ServicePage and ServiceCopy](../components/service/service-page.tsx) | Shared navigation, breadcrumb, footer and reviewed HTML. Supply `heroDescription`, `actions`, `afterActions`, `heroImage` and `nav` as needed. |
| [Service styles](../components/service/service-page.module.css) and [PageIndexList](../components/page-index.tsx) | Reuse the grid, anchor offsets and link states. Use `trackSection` for the current location and `mobileChips` for compact navigation. |
| [HomeAction and ApplyNowLink](../components/ui/home-action.tsx) | Use `glass: true` in the service action for a custom application label. Use `ApplyNowLink` for the header wording. Use [publicApplicationHref](../lib/public-application.ts) for the correct locale and evaluation type. |
| [ContactUsLink and ContactButton](../components/ui/contact-us-link.tsx) | Use `contact: true` for the shared contact action. Supply the correct label and URL for a quote. Preserve the native `tel:` link for calls. |
| [GlassButton](../components/liquid-glass/glass-button.tsx) | Use `asChild` with one real anchor for full pricing or samples. Reuse the [shared controls and fallbacks](../components/ui/README.md). |
| [BenefitCard](../components/benefit-card.tsx) and [CardRail](../components/card-rail.tsx) | Use `variant="liquid"` on compact peer cards. Set `showControls={false}` on the rail for short, unordered options. |
| [PricingTable](../components/pricing/pricing-table.tsx) and [FaqAccordion](../components/faq-accordion.tsx) | Follow [EvaluationFees](../components/pricing/evaluation-fees.tsx) for flat rate summaries. Keep unique IDs, localized answers and legacy anchors. Use `defaultOpen` when all answers should start expanded. |
| [ProcessStory](../components/scroll-stories.tsx) | Shared by the homepage and Evaluation for the same application. Reuse its interaction patterns only where the workflow matches. |
| [InstitutionCarousel](../components/institution-carousel.tsx) and [TestimonialCarousel](../components/testimonial-carousel.tsx) | Use approved, relevant institutions and reviews. For embedded testimonials, match the section ID to the index destination. |

Keep locale content in `content/<service>/{en,zh,es}.json` with a provenance README.
Prefer optional components over a large configuration engine. Extract only when
actual pages share behavior. Keep business workflows service-specific.
When a legacy locale does not exist, use a visibly labeled source-language
fallback and exclude that route from indexing until translated; do not invent
legacy-localized prose.

## Mobile requirements

At 760px and below, use `CardRail` for multiple peer cards. Show about 88%
of the available width per card, with a 16px gap and a hint of the next card.
Keep native touch and keyboard scrolling. A single card stays full width.

- **Options and benefits** use swipeable cards without arrows or counters.
- **Ordered steps** retain their sequence numbers, 44px previous/next controls
  and a counter. Keep the last action reachable. The Evaluation guide retains
  01–04 and uses four centered dots on desktop with only the current one bright.
  Keep the numbered caption
  below the fully rounded screenshot and the glass step card alongside it.
  Short desktop windows and reduced motion show the image beside each step.
- **Sample downloads** stack at equal width. Long translated labels wrap.

Continuous explanations, document requirements and Email instructions stay
vertical. Price and shipping tables retain their responsive treatment.
Comparison tables scroll within their container. FAQs use a vertical glass accordion
with native disclosures before the controls load and without JavaScript.
No page-wide horizontal overflow. Desktop layouts remain independent of rails.

## Verification and delivery

Copy these checks into the working checklist for each page. Record what was
actually verified. Reuse the owner's server on port 3021 and the in-app browser.

- [ ] **Content.** Compare English, Chinese and Spanish with their sources.
  Verify qualifications, claims, pricing units, times and any approved exceptions.
- [ ] **Hero.** See the offer and main action before the mobile image.
  Check image edges, alt text, loading, translated labels and button heights.
- [ ] **Actions.** Follow the header, hero, in-page and closing links. Verify
  the destination, language, selected service, calls, files and legacy redirects.
- [ ] **Index.** Click a link, open its hash directly, scroll both ways, then
  expand fees. Check the active item, sticky header clearance and keyboard focus.
- [ ] **Links and surfaces.** Recognize links before hover. Test Tab and Enter,
  wrapped inline links, whole article rows, expanded notes and glass fallbacks.
  Check the continuous background and remove redundant borders and white boxes.
- [ ] **Cards and pricing.** Compare aligned columns and the first, next and last
  mobile cards. Check end controls, tabs, fee summaries, open tiers, shipping
  and FAQs. Ensure the floating call control leaves the final action clear.
- [ ] **Responsive behavior.** Check wide desktop, 1000px index and 760px hero
  transitions, 390px and 320px phones, 200% zoom and reduced motion.
  Verify language switching, no page-wide overflow and usable content without WebGL.
- [ ] **Shared changes.** Recheck the homepage and Evaluation when affected.
  Run `pnpm typecheck`, `pnpm check:i18n` and `git diff --check` for implementation
  changes. Skip local production builds. Update status, checklist and provenance
  with evidence. Commit or push only when asked.
