# Ask Ava interface and motion

**Design brief for the AET service assistant** · [Composition](#composition) ·
[State map](#state-map) · [Controls](#controls) · [Motion](#motion) ·
[Small screens](#small-screens) · [Review cases](#review-cases)

A visitor can ask which service fits, read a short answer, then call or email
the right office. Keep the conversation at the bottom center on both desktop
and mobile. **The glass changes shape, the words stay steady, and the next
available action stays visible.**

This guide defines the intended experience. Dimensions and timings start from
the Ava branch. **Proposed** marks refinements to that baseline. The
[logo study](ava-logo.md) is one part of this system. See the
[local review](../archive/ask-ava-2026-12-31.md) for what has been tested.

## Composition

| Region | Welcome | Conversation | Office contact |
| --- | --- | --- | --- |
| Header | Ava, localized AI identity, plain close icon | Same position and hierarchy | Same controls |
| Tool switcher | Chat, fees, comparison and checklist | Keep all four choices available | Tools still work after the last reply |
| Reading area | One greeting and three topic buttons | Question, then Ava’s reply. Older turns stay above. | Last reply or a clear failure message, with earlier turns still readable |
| Contact row | Phone and email links | Both links stay available, including during a request | One short invitation if needed |
| Bottom action | Text field and round send button | Send merges into the field during a request | Two full buttons share the field’s former space |
| Below the action | No permanent caption | No permanent caption | Office number and email, selectable and allowed to wrap |

Keep the bottom edge fixed as the conversation grows upward. Allow the
reading area to scroll once it reaches its limit. Preserve the page and its
scroll position behind the modal. The visitor can always dismiss it.

### Material and hierarchy

| Element | Treatment |
| --- | --- |
| Launcher | Center one white [Ava wordmark](ava-logo.md) inside a tinted `GlassButton` on action blue `#284F75`. Match the adjacent phone’s height. |
| Screen behind Ava | A light navy veil, `#18334E` at about 8%. Keep the originating page recognizable and inert. Hide the floating pair while the dialog is present. |
| Conversation surface | One `GlassCard` with a 28 px radius, cool white tint `#EFF7FF` at 90%, 18 px blur and a soft upper-right reflection. Keep a single outer shadow. Isolate the glass from controls behind it. |
| Header and welcome | Navy `#18334E` wordmark at 50 px wide. Secondary identity in `#5B6D7E` at about 13 px. Greeting 22 px on desktop, 20 px on phones. Keep the close target clear of the text. |
| Transcript | Flat, selectable text. Question aligned to the end at about 14 px, max 88% width. Answer aligned to the start at about 15 px with 1.6 line height. Use 7 px within a turn and 16 px between turns. Keep message boundaries free of cards and dividers. |
| Composer | Pair the shared [FormInput](../../components/ui/form-input.tsx) with a round, tinted [GlassButton](../../components/liquid-glass/glass-button.tsx). Keep a 12 px gap when Send is visible. Use 16 px navy input text, a muted placeholder and a white 22 px up arrow. Each control draws its own glass. |
| Activity | A rounded 76 × 5 px strip at the start of the next answer. Move a blue and cyan highlight over pale blue. Keep it clear of the text and the input. |
| Office actions | Two equal-width pills, at least 48 px high with a 10 px gap. Use the blue [ContactButton](../../components/ui/contact-us-link.tsx) for calls and a clear `GlassButton` for email. Keep the original phone and email links with localized verbs. |

Reuse the [AET palette and type scale](README.md#color) and
[shared glass controls](../../components/ui/README.md). Use orange for
application actions, inline link highlights and keyboard focus. Reserve depth
for controls. Keep the transcript and identity quiet.

Transfer the same wordmark from the launcher to the header as the sheet
opens. Show the name once. Keep the field clear and the official AET logo
unchanged.

## State map

The shell can open or close while the conversation is changing. Focus,
draft text, keyboard visibility and scroll position vary independently.
Closing takes priority over a late reply or an unfinished animation.

```mermaid
flowchart TD
    Dock[Ask Ava beside phone] -->|Activate| Opening[Travel and expand]
    Opening --> Welcome[Greeting and topics]
    Welcome -->|Choose topic| Wait[Waiting for first text]
    Welcome -->|Type| Draft[Draft]
    Draft -->|Send once| Wait
    Wait -->|First visible text| Stream[Streaming]
    Stream -->|Complete turn 1 or 2| Ready[Ready for follow-up]
    Ready -->|Type| Draft
    Stream -->|Complete turn 3| Office[Promote phone and email]
    Wait -->|Request failed| Failure[Unavailable]
    Stream -->|Interrupted| Failure
    Failure --> Office
    Office -->|Dismiss| Closing
    Any[Dismiss from any panel state] --> Closing[Abort and close]
    Opening -->|Dismiss early| Closing
    Closing -->|Clear and restore focus| Dock
```

### Entry and exit

| State or trigger | What the visitor sees | Interaction and next state |
| --- | --- | --- |
| Disabled or ineligible page | No empty slot or unavailable chat button | Keep the existing phone behavior. When [enabled](../../lib/ava-config.ts), show Ava on [information pages and the three customer forms](../../lib/public-pages.ts). Exclude result pages, private links and staff flows. Keep advertising eligibility separate. |
| Resting | Blue capsule on the left of the phone, 10 px apart | No automatic opening, fake unread count, bouncing or repeating glow. Each action has its own target. |
| Collision or other overlay | Move the floating controls clear of nearby actions. On narrow customer forms, keep Ava in the sticky header. | Preserve a focused control. Hide the controls while a menu or dialog covers the page and restore them when it closes, even if it stays mounted. Measure the actual launcher position for motion. |
| Opening | One capsule moves to bottom center and grows into the panel | Open a single named modal. Lock background scroll. Ignore duplicate opens. Honor Escape immediately. |
| Welcome | One question with Evaluation, Translation and Turnaround shortcuts | A shortcut submits its localized full question once. The first accepted question replaces the greeting and topics. A fine pointer can start typing immediately. On touch, wait for a field tap before raising the keyboard. |
| Close, Escape or outside click | The sheet returns to the launcher | Abort the request immediately, ignore late chunks and repeated closes, then clear all turns and drafts. Restore page scroll and focus to Ask Ava without moving the page. Reopen at Welcome. |
| Route change or unmount | Panel and veil disappear | Cancel work and release the scroll lock. If the launcher has left the page, let the new page manage focus. |

### Evaluation tools

Use one [GlassTabs](../../components/liquid-glass/glass-tabs.tsx) track
below the header. Keep labels visible and hide the icons first on narrow
screens. Let the reading area grow within an 84% panel height limit, using
the available height on short screens. Keep the input and contacts reachable.

| Interaction | Behavior |
| --- | --- |
| Open a tool directly | Start at the controls. Preserve the draft and conversation. Local changes cost no turns. |
| Receive a suggested tool | After validation, show the related answer above the controls. Keep a manual selection made during streaming. Chat holds the complete history. |
| Compare reports | Align the two standard prices, times, coverage and typical uses under the report choices. Carry the selected report into the calculator. |
| Estimate a fee | Use the application rates. Show the qualification count, processing time, arithmetic and excluded costs. Preserve an equivalent speed when available. |
| Prepare documents | Use the country of study and report type. Keep translation conditions next to the item and show progress in text. Reset checks when the country changes. |
| Close | Drop the session, including options and checks. Keep the checklist out of chat requests and application links. |

### Writing and reading

| State or trigger | Feedback | Available actions and exit |
| --- | --- | --- |
| Empty or whitespace | Show the placeholder when empty. Send is disabled. | Enter does nothing. Topics and office links remain available on Welcome. |
| Focus or draft | Use the shared field ring around the full capsule. Show the caret and preserve the draft across blur. | A nonblank question enables Send. Clear the draft to disable it again. |
| Accepted question | Show the question once, clear its field and merge Send | Start the request immediately. Both Enter and a button activation use the same one-request guard. |
| Waiting | One moving strip occupies the answer’s future position. Announce the localized waiting state once. | Keep Close and both office links usable. Never queue another question or show a percentage. |
| First readable text | Replace the strip in place with the beginning of the reply | Render immediately, including on an unusually fast response. Keep Send merged. |
| Streaming | Append chunks to the same paragraph, preserving line breaks | Keep reading and text selection available. Avoid replaying the entry animation on each chunk. Ignore repeat sends. |
| Human help, a quote or an individual case | Direct the visitor to the existing phone and email actions immediately, even on turn 1. | Skip follow-up questions and contact collection. Keep the ordinary layout until the third reply or a failure. |
| Complete, turns 1 and 2 | The answer settles. Send separates from the field. | Enable according to the current draft. Keep the history. A reply is complete only after nonempty text and the stream completion signal. |
| Complete, turn 3 | Keep the final answer. Replace the composer with the invitation and office actions. | Focus the first contact action without scrolling. No fourth question. Keep the transcript and Close available. |
| Application recommended | Show one orange [Apply Now link](../../components/ui/home-action.tsx) below the latest completed reply. Match the language of the interface. | Open the approved formal or pre-evaluation form with the service preselected. Keep the office links visible. Clear the previous application action as soon as a new turn starts. |
| Office location or visit | Show the [Contact map](../../components/offices/office-map.tsx) inside the latest reply with the five US offices only. Stack the map, city tabs and details on narrow screens. | Select a named office or keep the current choice. Show the linked address, hours and any appointment requirement. Update phone and email together. Switching cities must leave the page URL untouched. Hide the map on the next request and reset the choice on close. |
| Office link activated | The device opens the corresponding call or email handler when available | Keep the conversation available on return. Never claim a call connected or an email was sent. |

### Recovery

| Situation | Required result |
| --- | --- |
| Empty, invalid or overlong input | Keep input local until valid. Respect the [500 UTF-16 code unit limit](../../lib/ava.ts) shared by the field and API. **Proposed** — give a localized, accessible limit hint on overflow or a clipped paste. Keep the field editable. |
| Shared quota exhausted | Explain the limit in the interface language. Display the US office directory and contact actions. Keep local tools available. |
| Network failure, timeout, unavailable service or rejected request | Stop all waiting feedback. Keep earlier turns and the submitted question. Show the localized unavailable message and the same office actions. Never show raw provider errors or automatically resubmit. |
| Partial answer, malformed stream or missing completion | Replace the incomplete answer with the failure message. Keep earlier complete turns. Exclude unconfirmed text from future context. |
| Dismissal during a request | Abort silently and close. Suppress the failure message, contact transition and any stale focus change. |
| Office lookup delayed or unavailable | Keep the default Irvine contacts usable. If Boston is selected, update the call destination, label, email and visible details together. |

**Proposed refinements for composing**

| Scenario | Current branch | Design target |
| --- | --- | --- |
| First draft | A topic can replace typed text. | Hide topics while the draft is nonblank. Restore them when the visitor clears it. |
| Next draft | The field stays editable during all three requests. | Preserve typing during requests 1 and 2. Make the field read-only after the third submission so no fourth draft is lost. |
| Failure while drafting | The composer disappears. | Leave any unsent draft selectable above the office actions until dismissal. |

## Controls

Use native buttons, inputs and links with visible keyboard focus. Keep each
touch target at least 44 × 44 px, including the plain close icon. Hover is
optional. Every action must work with touch and keyboard alone.

| Control | Hover and focus | Press, release and disabled behavior |
| --- | --- | --- |
| Ava launcher | Keep the focus outline. Sweep light across the entire capsule once over 850 ms on hover or keyboard focus. On devices without hover, play a 950 ms sweep 400 ms after arrival. | Compress to 97% on press. Release inside to open. A cancelled press restores the resting shape. |
| Close | Use the [shared plain close button](../../components/liquid-glass/glass-button.tsx) with a visible focus outline. Keep the X directly on the glass. | Change icon opacity from 80% to 100% on hover and 60% on press. Keep the background, border and shadow clear. |
| Topic | Use clear `GlassButton` controls with a navy label on hover and a visible keyboard focus ring. | Use the shared press feedback with drag disabled. Show the submitted question in full. |
| Text field | Outline the field once with the shared blue border and halo. Preserve a visible caret and selection. | Tap to edit. Keep the field aligned when the arrow moves. Enter confirms an active input-method composition before it can send. |
| Send | Deepen enabled blue to navy. Keep the arrow upright. | Use the shared disabled opacity when empty. While merged, remove Send from hit testing and tab order. |
| Office links | Follow the [service page link guidance](../service-page-template.md#links-without-underlines). Highlight the icon and text in dark orange on a pale orange tint on hover, keyboard focus or press. Omit underlines and retain the focus outline. | Keep the highlight close to the label within a 44 px target. Activate the matching native link. |
| Final contact buttons | Keep the shared glass feedback and each action’s icon and label. | Keep dimensions steady. Allow each action independently. |

## Motion

**One moving surface at a time.** Use position to connect the launcher to
the sheet, shape to indicate whether Send is available and light to signal
pending work. Keep the page, glyphs and typed text free of stretch. The
only repeating effect belongs to a request awaiting its first visible text.

### Open and close

The [opening sequence](../../components/ava-motion.ts) runs for **480 ms**.
Measure the center and bottom of the live launcher after collision avoidance.
Align it with the panel’s bottom center. Animate a decorative copy hidden
from assistive technology. Keep one usable dialog and one visible silhouette.

| Elapsed time | Glass and position | Label and sheet |
| --- | --- | --- |
| 0 ms | Match the launcher size, tint and location. Begin travel. | Keep the label sharp. Start fading in the veil. |
| 110 ms · 23% | Stretch 12 px wider and 2 px shorter along the path. | Maintain natural text proportions. |
| 144–250 ms · 30–52% | Reach bottom center and recover the original capsule dimensions. | Fade the Ava wordmark to zero. Keep the panel content hidden. |
| 250–346 ms · 52–72% | Expand horizontally to 94% of sheet width and 54 px high. Shift blue to ice white `#F4FAFF`. | Start revealing the lower edge of the sheet at 68%. |
| 346–461 ms · 72–96% | Grow upward to full size by 94%. Keep a 28 px corner radius. | Reveal live content from the bottom and settle it upward by 8 px. |
| 461–480 ms | Fade out the temporary capsule. | Leave the real sheet in place. The send control can now separate. |

Travel uses `cubic-bezier(.35,0,.16,1)`. Expansion uses
`cubic-bezier(.22,1,.36,1)`. A single 380 ms reflection and a 250 ms veil
fade run within the opening sequence. Do not add their durations to the move.

From a fully open panel, close in **355 ms** along the reverse path. During
opening, reverse from the current frame. Never finish opening just to close.
**Proposed** — if a resize or orientation change invalidates the measured
destination, settle at the new legal position without replaying the trip.

### Inside the sheet

| Trigger | Timing and shape | Interruption rule |
| --- | --- | --- |
| Office link highlight | Transition the icon, label and background together over 150 ms. | Clear the highlight on exit unless keyboard focus remains. |
| New turn | 200 ms ease-out, fade in from 4 px below | Once per turn. Keep the question and its eventual answer in the same group. |
| Reading area changes height | 210 ms using the expansion curve | Retarget the height from its current value. Keep the bottom actions fixed. |
| Send accepted | Field extends over 280 ms. The droplet moves inward 60% of its width, shrinks to 55% and fades over 180 ms within a 310 ms merge. | Start the request on acceptance. If it finishes early, transition directly from the current geometry. |
| Awaiting text | 950 ms per alternating sweep, ease-in-out. Use `#CDE4F8`, `#4778A1`, `#68A9BA`, then `#CDE4F8`. | End on first visible text, error or close. Skip a flash if text arrives in the same frame. |
| Reply complete | Field contracts over 280 ms. The button separates over 310 ms with `cubic-bezier(.24,.86,.27,1.22)`. | Only after a confirmed first or second reply. On a final reply or failure go directly to contact actions. |
| Office handoff | Contact details appear over 220 ms. The two glass buttons move apart by 5 px each over 340 ms as they fade in. | Reveal the real phone and email actions in place. Never flash a restored input between states. |

The waiting strip belongs at the next line of the transcript. A visitor
should be looking at exactly the place where the answer will appear.
Keep the header wordmark still during the waiting sweep.

## Small screens

Use the visible viewport, including changes from browser chrome, rotation
and a software keyboard. The launcher and sheet use different breakpoints.

| Measurement | Desktop | Narrow layout |
| --- | --- | --- |
| Floating pair | 56 px high, 24 px inset | At 850 px and below, 48 px high, 16 px inset |
| Payment, Application and Status | Stack 44 px controls in the side margin above 1200 px through 1600 px. Use the regular pair on wider screens. Keep the application summary and status guide clear. | At 1200 px and below, reserve 72 × 44 px for Ava beside the menu. Keep the call link clear of form controls. |
| Panel width | Up to 600 px, 24 px side clearance | At 760 px and below, up to 600 px with 12 px on each side. At 390 px the panel is 366 px wide. |
| Panel bottom gap | 24 px | 12 px. Below 460 px of visible height, use 6 px on any device. |
| Normal height limit | 55% of visible height | 65% at 760 px and below |
| Inner side padding | 18 px | 13 px, then 10 px at 380 px and below |
| Composer and Send | 48 px high | 48 px high |
| Topic spacing | 8 px, wrap when necessary | 5 px, reduce horizontal padding first, then wrap text or controls |

- **Keyboard visible.** Position the bottom edge above the larger of the
  keyboard overlap and safe inset. Avoid counting the inset twice. Follow
  visual viewport changes without re-opening. Respect pinch zoom.
- **Short viewport.** The percentage caps have a 300 px lower bound on the
  *cap*, never a forced sheet height. Available safe space wins. Below
  460 px keep at least 64 px for reading. Below 300 px let the whole sheet
  scroll so Close and contact actions remain reachable.
- **Reading earlier turns.** Follow the newest text only while the visitor is at
  the bottom. Pause on upward scroll or text selection. Resume on return to
  the bottom or on a new submission. Never pull the page behind the panel.
- **Long labels and zoom.** Wrap topic buttons, office details and long
  words. Allow final actions to stack at equal width if the labels cannot
  fit. At 200% zoom preserve tap areas, the close target and reading order.

## Language, access and trust

- Use the localized [English](../../messages/en.json), [Chinese](../../messages/zh.json)
  and [Spanish](../../messages/es.json) `ava` strings. Keep **Ask Ava** as the
  accessible launcher name. Let each message choose its text direction and answer in the
  visitor’s language, with the interface locale as fallback.
- Keep the assistant identity explicit. Use plain text and short answers,
  with at most one clarifying question when needed. The last reply invites
  office contact. For quotes or individual cases, refer to the real controls.
  Never promise acceptance, read an account or request personal records.
- Ground recommendations in the [service guide](../../lib/ava-knowledge.ts).
  The server maps the model's choice to the site's public application link.
  Show no application action for office-only services, uncertain needs,
  interrupted streams or a closed destination. Never put chat text in a URL.
- Keep phone and email as direct actions. If visitors offer their contact
  details, point them to the buttons without repeating those details or
  offering a callback. Do not prefill the transcript in an email.
  **Proposed** — avoid a second invitation when the reply already asks
  the visitor to call or email. Keep both actions visible.
- Show the 90-day notice and privacy link only while protection is active.
  Hide both during testing. Keep the composer free of a persistent
  caption. Mask the dialog in session replay. Keep chat text out of tracking
  events and contact URLs. Closing clears the on-screen session. Document
  [server retention and masking](../ava-customer-service-data.md) separately.
- Keep Tab and Shift+Tab within the named modal. Announce waiting once and
  deliver the completed answer once through the busy conversation log.
  Avoid announcing every fragment. Keep errors and the final invitation
  available as text. Ensure the handoff focus change does not hide the reply.
- **Reduced motion.** Switch between the same layouts immediately. Suppress
  travel, shine, rotation, press scaling, sweeps, smooth scrolling and
  droplet movement. Keep a static waiting cue and its status text.
- **No glass renderer.** Use opaque cool white behind the sheet, the same
  blue controls and a solid field with a clear gap while Send is separate.
  Preserve layout, disabled states and keyboard focus without blur.
- **Forced colors and print.** Use system colors for the panel, outlines,
  text and activity cue. Hide the chat and floating actions in print.

## Review cases

These are acceptance checks for the design. Use simulated requests for
timing and failure cases. Inspect contact targets without calling or sending.

| Exercise | Look for |
| --- | --- |
| Public page, disabled configuration, excluded route, collision near a CTA | Correct availability, usable phone and a single moving pair without blocked page controls |
| Enter, tap, repeated open, Escape halfway, outside click, close while streaming, reopen | One dialog, continuous reversal, no late answer or error, restored focus, clear history and draft |
| Empty, spaces, composition input, 500-unit paste, shortcut with a draft, double Enter | Predictable disabled state, no lost text or duplicate question |
| Instant reply, slow first text, interrupted reply, scroll up during streaming | No delayed words or flashing spinner. Stop the sweep on first text. Preserve reading position. |
| Turn 2, turn 3, network loss, timeout, 429, unavailable service | Correct input or handoff, no fourth prompt, no false success, matching office links |
| EN, ZH, ES, mixed-direction text, 320 and 390 px, 760 and 850 px boundaries, desktop | No clipped labels or horizontal page scroll. Test the real phone keyboard, rotation and 200% zoom separately. |
| Tab loop, screen reader, reduced motion, forced colors, glass unavailable | Same tasks remain possible. No invisible interactive duplicates or repeated fragment announcements. |

Judge the experience by whether visitors find the right service and reach
the office or start an appropriate application. Track first questions,
office clicks and [confirmed outcomes](../service-page-template.md#conversion-goals-by-page)
separately when attribution is available. Check that direct contact and
application actions remain easy to find.

## Design references

| Reference | Decision for Ava |
| --- | --- |
| [Google in the AI Era](https://design.google/library/google-ai-era-visual-identity) | Give intelligence a visible cue only while it helps. Keep one dominant blue and let the reply take visual priority. |
| [Illustrating the Gemini App](https://design.google/library/gemini-ai-visual-design) | Use a defined edge and soft trail to lead the eye. Give each motion a destination. |
| [Liquid Glass UI for AI agents](https://liquidglass.onemorethink.dev/docs/ai) and [Action Button](https://liquidglass.onemorethink.dev/docs/action-button) | Reuse the existing glass renderer. Show the relationship between Send and the field through separation and fusion. |

Implementation references include the [dock](../../components/floating-call.tsx),
[dock spacing](../../components/site-footer.module.css), [dialog](../../components/ava.tsx),
[style rules](../../components/ava.module.css), [animation](../../components/ava-motion.ts),
[response handling](../../app/api/ava/route.ts) and [request tests](../../tests/ava.test.ts).
