# Liquid Glass in AET

Start here when adding a control or updating Liquid Glass. See the
[business UI guide](../../docs/design/business-ui.md) for layout and interaction rules.

## Registry baseline

AET vendors the components it uses from [Liquid Glass 4.0.7](https://liquidglass.onemorethink.dev/changelog#v4.0.7).
The [shared document](../site-document.tsx) sets `GlassSurfaceProvider` to
`liquid` to preserve the existing appearance. Upstream defaults to `hybrid`.
Use a local `surface` override to preview `hybrid` or `frosted`. Keep the
provider and engine shared. Set `material="tinted"` explicitly for button groups
whose background color comes from a CSS module.

- Use `GlassTabs` for inline segmented controls, including the CRM drawer.
  Use [GlassTabBar](../liquid-glass/glass-tab-bar.tsx) for floating icon-and-label
  tabs as in the [CRM list](../crm/workspace.tsx). Pass only `value` to UI SDK
  when controlled. Reserve `defaultValue` for uncontrolled use.
- For an existing ARIA tablist with linked panels, reuse the
  [GlassLens](../liquid-glass/glass-lens.tsx) used by `GlassTabs`, as in
  [ProcessStory](../scroll-stories.tsx). Keep the original tab IDs, focus
  management and panel associations. Keep a static `data-glass-highlight`
  on the selected tab for reduced motion and browsers without WebGL.
- Search and groups in `GlassSelect` are opt-in. Supply localized `search` and
  `empty` strings, and keep each group's options together. Preserve trigger IDs,
  validation attributes and immediate scrolling for long lists. The popup
  observes the options' natural height and the available list height. Keep
  the `data-glass-options` wrapper directly inside `SelectList` so grouping,
  wrapping and filtering can change whether the options animate individually.
- Import `Checkbox` and `Radio` from [form-choice.tsx](form-choice.tsx). This
  adapter owns the native input, focus and pointer callbacks. Both controls
  use [the same glass check](../liquid-glass/controls/Checkbox.tsx), including
  the CSS fallback. Forced colors show the native input.
- Keep submission, retry and receipt handling in the application. Update Sweep,
  Gather, the wave renderer and the wave model as a set. Check the
  [upgrade record](../../docs/archive/liquid-glass-2026-12-29.md) for verification scope.

## Choose an existing component

| Need | Use | Keep in the feature |
| --- | --- | --- |
| Contact and quote buttons | [ContactUsLink and ContactButton](contact-us-link.tsx) | Use `<ContactUsLink />` for the localized label and destination. Pass custom text or an office URL when needed. Wrap a tracked link or a phone link in `ContactButton` to preserve its behavior. Keep inline links as text. |
| Floating phone link | [FloatingCall](../floating-call.tsx) | Use the circular `ContactButton` on customer pages. Keep office routing, the accessible name and collision handling in FloatingCall. |
| Public and campaign headers | [NavigationHeader](../navigation-panel.tsx) | Keep the glass behind the controls. `data-glass-skip` excludes the header from backdrop snapshots. Preserve the engine's `data-glass-isolate` boundary so buttons behind the header cannot blend into it. |
| Service and language menus | [NavigationPanel](../navigation-panel.tsx) | Keep native details, summary and links. The shared GlassCard sits behind the scrollable list. Use the tinted variant inside the mobile menu. |
| Apply Now | [ApplyNowLink](home-action.tsx) | Pass the application URL. Public headers, the shared application guide and the homepage FAQ use the same localized orange glass link. |
| Other homepage action links | [HomeAction](home-action.tsx) | Pass the localized URL, label, icons and existing layout classes. It renders a tinted GlassButton on a native anchor. |
| Application fields | [ApplicationInput and ApplicationSelect](../application/form-fields.tsx) | Labels, validation, office eligibility and draft state |
| Application ID lookup | [ApplicationIdField and LookupButton](application-lookup.tsx) | Keep validation, request state and any extra verification fields with each form. |
| Other customer text fields | [FormInput](form-input.tsx) | Width overrides, field layout and error text |
| Controlled single selection | [FormSelect](form-select.tsx) | Supply real options and an optional placeholder. The wrapper adds the empty option and reports empty values as an empty string. |
| Blog, institution directory and compact Calendar search | [SearchField and SearchEmptyState](search.tsx) | Supply localized labels, result counts and filter defaults. Blog and the directory use [all-keyword matching](../../lib/search.ts). Calendar uses only the compact field and keeps its own event filters. |
| Glass search, embedded fields or filters with null defaults | [GlassInput](../liquid-glass/glass-input.tsx) or [GlassSelect](../liquid-glass/glass-select.tsx) | Search behavior, clear buttons and filter defaults |
| Small actions and links | [CompactAction](compact-action.tsx) | A small button with an optional leading icon and no drag. Pass `asChild` with one link for phone numbers, PDFs and CRM shortcuts. |
| Other buttons and icon actions | [GlassButton and GlassIconButton](../liquid-glass/glass-button.tsx) | Choose the size and interaction. Give icon-only actions an accessible name. |
| Mobile summary or guide | [DockedPopover](docked-popover.tsx) | Supply localized labels, content and CSS classes. The shared component handles safe-area placement, header, close button and scrolling. Keep visibility, width and height in the feature. |
| Checkboxes and radio buttons | [Checkbox and Radio](form-choice.tsx) | Use Radio for one choice and Checkbox for independent choices. Both draw a white check. `shape` changes only the outline. |
| Dates | [ApplicationDatePicker](../application/application-date-picker.tsx) for customer dates, [GlassDateReel](../liquid-glass/glass-date-reel.tsx) for custom editors | Date limits, time zones and confirmation rules |
| Application review and Status | [ApplicationReviewTemplate](../application/review-template.tsx) | Pass `onEdit` only in the application form. Status stays read-only. |
| CRM detail tabs and status menus | [CaseDetailTabs](../crm/case-navigation.tsx) and [StatusMenu](../crm/application-status.tsx) | Tab contents, permissions and available actions |
| CRM write confirmation | [ConfirmationDialog](../crm/confirmation-dialog.tsx) | Pass the owning dialog, labels, comparison, notes and handlers. Use [StatusComparison](../crm/application-status.tsx) for two status pills. |

## Add a field

Import [glass-utilities.css](glass-utilities.css) once at the feature entry point.
Use the existing scope on the nearest container (`data-application-glass`,
`data-status-glass` or `data-crm-glass-ui`). The stylesheet also covers portalled
popups and dialogs. Keep page layout in the feature's CSS module.

For example, within the existing application form, the local adapters keep the
focus ring and select styles. The form already imports the scoped utilities.

```tsx
import { ApplicationInput, ApplicationSelect } from '@/components/application/form-fields';

// Inside a client component with localized labels and controlled state
<>
  <label htmlFor="name">{labels.name}</label>
  <ApplicationInput id="name" name="name" value={name} onValueChange={setName} />
  <ApplicationSelect name="office" label={labels.office} value={office}
    placeholder={labels.choose} options={offices} onChange={setOffice} />
</>
```

- [glass-presets.ts](glass-presets.ts) owns the choice size and color, input
  shadow, sidebar tint and CRM confirmation surface. Changing a preset affects all its consumers.
- [useCompactLayout](use-compact-layout.ts) follows the 850px breakpoint for
  the application summary and Status guide. Keep CSS media queries in sync.
- Reuse the closest existing control first. Extract shared behavior when a second
  feature needs it. Keep one-off effects such as the [submit Sweep](../application/submit-transition.ts)
  with their feature.

## Confirm a CRM change

Application status, payment status, due amount and payment date use the same
alert dialog. Mount it only while a change is pending. The caller owns access
checks, stale-record handling, request locking, saving and focus restoration.

- Use `confirmState="enabled"` for Back and an available action, `"disabled"` for
  Close and a visible but unavailable action, or `"hidden"` for Close alone.
- Pass `busy` during a write to disable both buttons. Keep the confirmation open
  until the caller handles the result. Use `destructive` for the red action style.
- Check the preview and conflict states separately. A stale payment status keeps
  its action disabled. A stale amount or payment date hides the action.

## Update Liquid Glass

1. Compare the [upstream changelog](https://liquidglass.onemorethink.dev/changelog)
   and registry files with [the checked-in source](../liquid-glass/). Preserve
   the [license](../liquid-glass/LICENSE) and local changes, including accessibility
   props, embedded search, date selection and popup behavior.
2. Update related files together. Check rendering changes across the engine,
   snapshots and layers. Check menu changes with popups and Sweep changes with
   the wave model and renderer. Keep AET defaults in this directory.
3. Run `pnpm exec tsc --noEmit --incremental false`, `pnpm exec vitest run`
   and `pnpm run check:i18n`. Compare desktop and phone views before and after.
4. Check keyboard focus, disabled and invalid states, the 850/851px boundary,
   and reduced motion. Use mock data for CRM writes and submission tests.
   Verify success, failure and retry when changing Sweep.
