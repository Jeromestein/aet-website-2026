# Liquid Glass 4.0.7 — local verification

The [registry](https://liquidglass.onemorethink.dev/changelog#v4.0.7) was
reviewed against [upstream 64e81488](https://github.com/bilalgursen/liquid-glass/commit/64e81488d06060c6e5d3a4625a25d8fcf31afc0b).
The scope is the AET component set, including dependencies and local adaptations.
See the [reuse guide](../../components/ui/README.md) for defaults.

| Batch | Scope | Local evidence |
| --- | --- | --- |
| 1 | Engine, DOM snapshot, layers, lens, surface selection and adaptation | Compared application contact fields at 390 and 1280 CSS pixels. Kept reduced-motion reflection handling. |
| 2 | Checkbox and radio rendering, buttons, groups, input, select and date reel | Checked required fields, navigation to step two, three birth date wheels and two education month wheels at 390, 850, 851 and 1280 pixels. No horizontal page overflow at these widths. |
| 3 | Popup, menu, dialog, popover, accordion, card and tabs | Compared the open office picker. Checked Escape and selection. Exercised the CRM detail tabs, expired status menu and grouped search in a local fixture at both widths. |
| 4 | Sweep, Gather, wave renderer and floating tab bar | Compared the application button with simulated promises. Checked pending, success, receipt, failure followed by retry and reduced motion. The wave model matched upstream. Switched tabs on all three preview surfaces. |
| 5 | Cross-page checks and documentation | Compared the PayPal selection on Payment. Opened the Status lookup. With WebGL disabled, checked the fallback mark, office selection and mock receipt. Confirmed forced colors restored native input visibility. |

The in-app browser verified the desktop and mobile application menu. Playwright
captured the before and after states under `output/playwright/liquid-4-0-7/`
(local only). Animation frames are illustrative and are not timing benchmarks.
The CRM route required sign-in. No authenticated CRM writes, live submissions,
payments or deployments were performed.
