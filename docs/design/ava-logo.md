# Ava wordmark

**Logo study** · Part of the [Ask Ava interface and motion guide](ava.md)

Use one **Ava** wordmark in the launcher, opening animation and chat header.
The capital A carries the rising road from the [AET emblem](../../public/brand/aet-emblem.png)
and a small speech cutout. The lowercase v and a complete the name. Render
the [same SVG](../../components/ava.tsx) in all three places without an
extra initial or visible label.

The mark should feel at home beside AET’s phone button. A visitor wondering
which evaluation to order should recognize a place to ask a question and
still be able to call the office directly.

## Draw the mark at 20 px first

1. **Start with the A.** Give it two sturdy legs, a gently rounded summit
   and a slightly wider stance than AET’s tall red letter. Keep the space
   between its feet open.
2. **Draw the road as the crossbar.** Sweep one broad curve from low on
   the left leg to slightly higher on the right. Taper it gently toward
   the right and stop inside the outline. Omit the map, lane markings
   and arrowheads.
3. **Carve out a reply.** Round the inner triangle above the curve. Pull
   its lower-left corner into a short speech tail that follows the curve.
   The background shows through this opening. Keep enough of the left leg
   intact that the A still reads at a glance.
4. **Complete the name.** Match the v to the angle of the A. Round the
   valley of the v and use a single-storey a with a circular counter.
   Keep the three letters together in a 55 × 24 viewBox.
5. **Test it in one color.** At 20 px aim for strokes near 3 px and at
   least 2 px of open space at the narrowest useful gap. If the tail
   fills in, widen the opening before adding color or detail.

This is a separate assistant mark. Keep the official AET logo, browser
icons and wordmark intact under the [AET identity rules](README.md#logo).

## Color and material

| Placement | First treatment |
| --- | --- |
| Blue launcher | Center a white wordmark on AET action blue `#284F75`. Use about 65 px width on desktop and 56 px on mobile. Leave 20 px on each side. |
| Light conversation header | Use a 50 px wide navy `#18334E` wordmark followed by the localized AI assistant identity. |
| Larger artwork, 48 px and up | Try a shift from action blue to sky blue `#5B9BC5` along the curve. Test a single short gold `#C9A448` glint at the bend. |
| Monochrome or forced colors | Render the same cutout in the surrounding text color. Remove gradients, reflections and shadows. |

Navy and action blue come from the [site palette](README.md#color).
Sky blue and gold are sketch targets from the [original emblem brief](../../public/brand/GENERATION.md).
Keep orange available for the website’s application action.

**Put the glass on the control.** Reuse the [shared glass components](../../components/ui/README.md)
for the capsule and open panel. Keep the letter crisp, with no second glass
disc, bevel or private shadow. A bright reflection on the capsule must leave
the speech cutout legible over both the pale page and the navy footer.

## Motion in context

Follow the [interaction states](ava.md#controls) and [motion sequence](ava.md#motion).
Sweep a broad diagonal reflection across the full capsule on hover or
keyboard focus. Use a white leading edge and a soft cyan trail. On touch
screens without hover, play it once on arrival. Keep all three letters
upright while the capsule changes shape and still inside the conversation.
With reduced motion, keep only the stationary highlights. Hide the SVG from
assistive technology and give the launcher the accessible name **Ask Ava**.

## How the references inform Ava

- [Google in the AI Era](https://design.google/library/google-ai-era-visual-identity)
  pairs a recognizable silhouette with one dominant hue and responsive light.
  Ava borrows that restraint. AET’s rising road shapes the first letter.
- [Illustrating the Gemini App](https://design.google/library/gemini-ai-visual-design)
  gives gradients direction through a defined leading edge and a soft trail.
  For Ava, carry the light across the full name from left to right.
  Leave the Gemini sparkle and Google’s four-color sequence out of the artwork.
- [Liquid Glass UI for AI agents](https://liquidglass.onemorethink.dev/docs/ai)
  covers component reuse. Its [Action Button](https://liquidglass.onemorethink.dev/docs/action-button)
  shows how a separate droplet can merge into a control. Reserve that motion
  for the send action so the letter stays recognizable.

## Review

- Check 16, 20 and 32 px at actual size, then try the larger color treatment.
  Check that **Ava** reads clearly at rest and at peak brightness.
- Show the launcher beside the phone and the open panel on desktop and a
  320 px phone. Check English, Chinese and Spanish, 200% zoom, reduced motion
  and the solid fallback. Keep each touch target at least 44 px.
- Ask first-time visitors what they expect when they tap the button and how
  they would reach a person. Watch for confusion with Home or Apply.
- For a later controlled test, change only the mark. Compare first questions
  per exposed visit and track [confirmed inquiries or applications](../service-page-template.md#conversion-goals-by-page)
  where attribution is available. Report chat opens, phone taps and email
  clicks separately as signs of intent. A conversion lift remains unproven.
