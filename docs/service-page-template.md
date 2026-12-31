# Service Page Template

**Help visitors choose the right service and complete the next step.**
Use [Credential Evaluation](../app/%5Blocale%5D/evaluation/page.tsx) for an
application, [Certified Translation](../app/%5Blocale%5D/certified-translation/page.tsx)
for a quote and [Contact](../app/%5Blocale%5D/contact/page.tsx) for an office
lookup. Choose the closest task before choosing a layout.

Start with [core design](design/README.md) and [website patterns](design/website.md).
The measurements below describe the Evaluation layout. Adapt them to the
content and verify the result. [Status](status.md) records completed checks.
The [migration checklist](migration-checklist.md) owns route and launch scope.

[Conversion goals](#conversion-goals-by-page) · [Page structure](#page-composition) ·
[Hero and image](#hero-and-right-hand-image) ·
[Links](#links-without-underlines) · [Index](#page-index-and-section-rhythm) ·
[Glass and pricing](#content-glass-and-pricing) · [Examples](#applying-the-pattern-to-another-page) ·
[Components](#reusable-implementation) · [Mobile](#mobile-requirements) ·
[Measurement](#measuring-conversion) · [Review checklist](#verification-and-delivery)

## Conversion goals by page

Give each decision one primary action. A visitor who already knows what to
order should be able to start immediately. A visitor who needs help should
find the answer beside that action, without searching another page.

| Page and visitor intent | Shortest useful path | What to count |
| --- | --- | --- |
| [Homepage](../app/%5Blocale%5D/page.tsx) · “Which service do I need?” | Send ready applicants straight to evaluation. Link each service row to the relevant report or page. Keep translation inquiries separate from applications. | Track service selection as an intermediate step. Assess completed applications and received quote requests separately. |
| Credential Evaluation · “Which report will meet my goal?” | Show outcome, starting fee and turnaround. Offer Apply Now, a goal-based report comparison and a quieter pre-evaluation link for uncertain visitors. | Count successfully saved formal applications. Report pre-evaluations separately. |
| Certified Translation · “What will this document cost?” | Header and hero lead to the three steps at `#apply`. At `#areas`, select an office and email a scan or photo for a quote. Keep a call option visible. | Count distinct quote requests received by an office when attribution is available. An opened email draft only indicates intent. |
| Contact · “Who can help me?” | Start with brief instructions and `#offices`. Show the selected office’s hours and contact channels immediately. | Use confirmed inquiries or connected calls where available. Report phone clicks separately. |
| [Standalone Payment](../app/%5Blocale%5D/payment/page.tsx) · “How do I pay my quote?” | Take visitors to the payment form. Keep the payee, amount, applicable fees and total visible at the decision. | Use reconciled payments. A provider redirect or return page alone cannot confirm payment. |

## Before editing a page

1. Write down the visitor's goal, the obstacle, one proposed change, the
   **working destination** and how to tell whether the change helped.
   Record the baseline and one outcome that should not get worse.
2. Capture the existing desktop and mobile page. List its headings, anchors,
   links, prices and repeated claims. Keep, combine, move or remove each block
   according to the decision it helps the visitor make.
3. Change one section at a time. Reuse the existing component and compare
   the same language, viewport and scroll position before and after.
   When two pages need the same behavior, put it in their shared component.
   Keep content, business rules and genuinely different layouts local.

For example, a translation visitor who has picked Boston should be able to
email that office directly. Test whether showing the recipient and quote
action together increases received requests. Watch for inquiries sent to
the wrong office. Keep the actual email visible for people without a mail app.

## Source and content authority

- Read each locale's legacy content and wrapper before implementation. Preserve
  source prose, qualifications, samples, and real differences between locales.
- Use [the pricing catalog](../lib/pricing.ts) for rates, turnaround and shipping,
  [contact records](../lib/contact.ts) for offices and `messages/*.json` for
  translated interface text. Keep stale prices out of content JSON.
  Record replaced values in provenance notes.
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
Repeat a primary action after a section resolves a real objection, such as
the cost FAQ or the last application step. Remove adjacent duplicate prompts.
If two paragraphs answer the same question, merge them. Move specialist
articles and external resources below the decision they support.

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

Use a section only when it helps visitors make a choice or finish a task.

- **“I know which report I need.”** Link each homepage service row directly
  to its destination. Document and course reports go to `#document-by-document`
  and `#course-by-course` on Evaluation. Expert Opinion Letters opens its own
  localized page. Remove the generic “Learn More” link beneath these choices.
- **“Can you handle my document?”** Show a representative deliverable. The
  translation hero pairs a fictional birth certificate with its translation.
  Put sample PDFs beside rates. Certified Translation prioritizes languages
  from South Asia, the Philippines, South America and Africa. Group remaining
  options by region so visitors can still find their language.
- **“Can I trust this service?”** Choose evidence that answers that concern.
  Use a single row of institution logos for the homepage, linked credentials
  for Certified Translation and reviews about the selected service. Avoid
  repeating the same claim in the hero, a benefits row and a second trust panel.
  A logo alone cannot establish acceptance by a particular recipient.
- **“What do I send?”** List what is needed, where it goes and what happens
  next. For email quotes, explain the scan, approval and delivery steps.
  Offer an upload action only when the service actually accepts online files.
  Never send a translation or interpretation inquiry to the evaluation form.
- **“Which office?”** Put the selector where the visitor needs it. Show
  the phone, email and hours as text. Keep essential contacts and visit
  restrictions visible. Reserve disclosures for secondary offices, shipping
  details, uncommon options and FAQs.

## Reusable implementation

**Check the route before copying the layout.** Evaluation and Certified
Translation use the tracked section index. Contact shares the guide styles
with an empty `nav` and `actions`, a screen-reader H1 and a visible office
selector. It needs no second hero illustration or quote button. Other
`ServicePage` routes do not automatically opt in to tracked navigation.
Check the route selector, supplied props and destination together.

| Module | Usage |
| --- | --- |
| [ServicePage and ServiceCopy](../components/service/service-page.tsx) | Shared navigation, breadcrumb, footer and reviewed HTML. Supply `heroDescription`, `actions`, `afterActions`, `heroImage`, `afterHero` and `nav` as needed. |
| [Service styles](../components/service/service-page.module.css) and [PageIndexList](../components/page-index.tsx) | Reuse the grid, anchor offsets and link states. Use `trackSection` for the current location and `mobileChips` for compact navigation. |
| [HomeAction and ApplyNowLink](../components/ui/home-action.tsx) | Set `glass: true` on the primary hero action. Reuse its label and destination with `ApplyNowLink` elsewhere. Use [publicApplicationHref](../lib/public-application.ts) for the correct locale and evaluation type. Certified Translation supplies a quote label and `#apply` instead. |
| [ContactUsLink and ContactButton](../components/ui/contact-us-link.tsx) | Set `contact: true` for a secondary contact action. For a direct call, give it a localized call label and the office’s native `tel:` link. |
| [GlassButton](../components/liquid-glass/glass-button.tsx) | Use `asChild` with one real anchor for full pricing or samples. Reuse the [shared controls and fallbacks](../components/ui/README.md). |
| [BenefitCard](../components/benefit-card.tsx) and [CardRail](../components/card-rail.tsx) | Use `variant="liquid"` on compact peer cards. Set `showControls={false}` on the rail for short, unordered options. |
| [PricingTable](../components/pricing/pricing-table.tsx) and [FaqAccordion](../components/faq-accordion.tsx) | Follow [EvaluationFees](../components/pricing/evaluation-fees.tsx) for flat rate summaries. Keep unique IDs, localized answers and legacy anchors. Use `defaultOpen` when all answers should start expanded. |
| [ProcessStory](../components/scroll-stories.tsx) | Use the default homepage layout at `#process` and `variant="embedded"` at `#steps` on Evaluation. Keep the Online and Email tabs stable as text wraps. Email retains the PDF, acceptance reminder and selected recipient. |
| [InstitutionCarousel](../components/institution-carousel.tsx) and [TrustBar](../components/trust-bar.tsx) | Choose `variant="logos"` for the homepage logo row or `variant="credentials"` for the ATA, BBB and Google links below the translation hero. |
| [TestimonialCarousel](../components/testimonial-carousel.tsx) and [getTestimonials](../lib/testimonials.ts) | Choose `mixed`, `evaluation` or `translation` for the relevant audience. Preserve attribution, excerpts and language labels. Match the embedded section ID to the index destination. |
| [ShippingOptions](../components/pricing/shipping-options.tsx) | Share the disclosure and shipping data. Keep delivery choices visible beside the relevant service or fee. |

Keep locale content in `content/<service>/{en,zh,es}.json` with a provenance README.
Prefer optional components over a large configuration engine. Extract only when
actual pages share behavior. Keep business workflows service-specific.
When a legacy locale does not exist, use a visibly labeled source-language
fallback and exclude that route from indexing until translated.

### Office selection

Use [OfficeMap](../components/offices/office-map.tsx) with
[shared contact records](../lib/contact.ts). Choose the smallest version
that completes the task. See [map layout and interactions](design/website.md#contact-office-map).

| Variant | Use it for | Preserve |
| --- | --- | --- |
| `full` | Contact | Five city tabs, one selected office, full details and one Google map. Group Beijing and Taiyuan under Other Offices. Direct links reveal the requested details. |
| `compact` | Homepage offices, About and Certified Translation quotes, plus Email application steps | Supply a unique `idPrefix` and localized `action` per instance. Update the hours, phone, email and draft recipient together. Link the office name to Contact. Keep the section URL and omit the Google embed. |
| `single` | Individual office pages | Show the complete contact details without another selector. Pair them with a Google map for U.S. offices only. |

The homepage has two independent selectors. A quote from Our Offices and an
application from the Email tab need different subjects. Pass
`service: "evaluation"` on the application action so Boston uses its
evaluation line. Changing either selector must leave the other one intact.
For [standalone payments](../content/payment/README.md), keep
[`PaymentOfficeSelection`](../components/payment/office-selection.tsx) in
charge of the payee and Zelle instructions. A marketing map cannot determine
which office may collect a payment.

## Mobile requirements

At 760px and below, use `CardRail` for multiple peer cards. Show about 88%
of the available width per card, with a 16px gap and a hint of the next card.
Keep native touch and keyboard scrolling. A single card stays full width.

- **Options and benefits** use swipeable cards without arrows or counters.
- **Online steps in ProcessStory** retain their sequence numbers, 44px previous/next controls
  and a counter. Keep the last action reachable. The Evaluation guide retains
  01–04 and uses four centered dots on desktop with only the current one bright.
  Keep the numbered caption below the fully rounded screenshot and the glass
  step card alongside it.
  Short desktop windows and reduced motion show the image beside each step.
- **Translation quotes** show the three short steps in order, stacked on
  phones. Keep all three visible before the office selector.
- **Sample downloads** stack at equal width. Long translated labels wrap.

For the [localized application screenshots](../components/application-screenshots.ts),
keep static imports, lazy loading and `sizes="auto, …"` with separate fallback
widths for the homepage and the narrower service column. Keep `data-glass-skip`
on the image wrapper to avoid fetching the largest image for a glass effect.
Check that each step displays a decoded image in the selected language.

Keep explanations, document requirements and Email instructions in reading
order on phones. Price and shipping tables retain their responsive treatment.
Comparison tables scroll within their container. FAQs use a vertical glass accordion
with native disclosures before the controls load and without JavaScript.
No page-wide horizontal overflow. Desktop layouts remain independent of rails.

## Measuring conversion

Choose one primary outcome for each change. For example, to assess formal
applications from Evaluation, divide **sessions with a successful formal
submission after viewing Evaluation** by **sessions that viewed Evaluation**.
Count each session once on each side. Keep the same eligibility rules and
time window. Report both counts alongside the percentage.

Use the [analytics definitions](development.md#analytics) to decide what
the available evidence can support.

| Evidence | What it establishes | Limit |
| --- | --- | --- |
| `evaluation_submitted` or `pre_evaluation_submitted` | A successful form save for that service | Keep the two outcomes separate. A save does not establish payment. |
| `phone_click` | A dial link was selected. Inspect `office` and `placement` to find the source. | Confirm answered calls separately. Count a Blog telephone click once. |
| `contact_us` | An authored Blog button led toward Contact | This event covers those buttons only. For emailed quotes use confirmed, attributable inquiries. |
| `purchase` | A supported live Stripe application payment reached its first verified paid state | Delivery is best effort. Reconcile against payment records. Standalone payments and manual transfers fall outside this event. |

If the office cannot attribute a received inquiry to a page, report the
available click rate as an **intent signal** and mark the inquiry rate unknown.
Keep personal details, document data, query strings and application IDs out
of event payloads. Local and Preview checks verify behavior. Verify event
receipt separately on Production before drawing conclusions.

Compare the same page, language, device and traffic source over comparable
periods. Check for changes in campaigns, pricing or tracking. Use a controlled
test when feasible. A before-and-after comparison alone cannot establish
cause. If clicks rise while completed requests fall, check the destination,
form errors and office routing before adding more buttons.

## Verification and delivery

Copy these checks into the working checklist for each page. Record what was
actually verified. Reuse the owner's server on port 3021 and the in-app browser.

- [ ] **Goal.** Record the obstacle, proposed change, primary outcome,
  denominator, baseline and one risk to monitor. Flag any measurement gap.
- [ ] **Content.** Compare English, Chinese and Spanish with their sources.
  Verify qualifications, claims, pricing units, times and any approved exceptions.
- [ ] **Hero.** See the offer and main action before the mobile image.
  Check image edges, alt text, loading, translated labels and button heights.
- [ ] **Actions.** Follow the header, hero, in-page and closing links. Verify
  the destination, language, selected service, calls, files and legacy redirects.
- [ ] **Office routing.** Switch offices by map and keyboard. Match the
  displayed details to the phone link, email recipient, subject and map
  where applicable. Test multiple selectors independently and reopen deep links.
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
  Check every localized step on a high-density display for missing or duplicate downloads.
- [ ] **Shared changes.** Recheck the homepage and Evaluation when affected.
  Run `pnpm typecheck`, `pnpm check:i18n` and `git diff --check` for implementation
  changes. Skip local production builds. Update status, checklist and provenance
  with evidence. Commit or push only when asked.
- [ ] **After release.** Check event receipt and duplicates. Compare the
  outcome and risk against the baseline. Record whether to keep, revise or
  retest the change, or whether the evidence is still insufficient.
