# Design system

The interface is built from a small set of values and parts. Everything lives in three places: values and styles in `src/app/globals.css`, shared parts in `src/components/ui.tsx`, and the frame (sidebar, top bar, menus) in `src/components/frame.tsx` and `nav.tsx`. A new page should need no colors, sizes or shadows of its own. `tests/unit/design.test.ts` fails if it brings any, or if a color pair becomes hard to read.

The layout ideas (dark sidebar, light canvas, white cards, one warm color for the main action) follow a dashboard template that the owner chose as a reference. Shapes, texts, sign, colors and pictures are our own.

## The idea

The exam has 797 official topics, and the app shows them as a **patch panel**: one port for each topic, which lights up as the topic is learned. The sign of the app, the panel on the dashboard, the picture on the sign-in page and the empty states all use this one idea. Everything around it stays quiet.

## Color

| Role | Name | Rule |
|---|---|---|
| Canvas, cards, quiet areas inside cards | `paper`, `sheet`, `raise` | Three steps, not more |
| Text | `ink`, `soft` | `soft` is still at least 4.5 to 1 on every surface |
| Frame and patch panel | `night`, `night-*` | Dark in both themes |
| Links, choices, focus | `link`, `wash` | Indigo |
| Main action | `act` | Orange, for **the one thing to do next**, and for ports that need attention. The text on it is dark, because white on orange is hard to read. Other actions are `.btn-tint` or plain `.btn` |
| Right, wrong, attention | `right`, `wrong`, `amber` | Only with this meaning, and never without a word or a sign next to them |
| Mastery | `m1` to `m5` | One hue from pale to deep |
| Domains 1 to 5 | `d1` to `d5` | A fixed tint for each domain, on every page |

Light and dark are chosen separately and not calculated from each other. The device decides, until the learner picks one in the account menu or in the settings. The dark values stand twice in the file (once for the device, once for the choice), and a test keeps them equal.

## Type

**Atkinson Hyperlegible Next** for the interface and **Atkinson Hyperlegible Mono** for logs and code: they were drawn so that I, l, 1, O and 0 cannot be mixed up, which matters for ports, addresses and hashes. **Literata** for lessons, scenarios and flashcards, because these are read and not scanned. Sentence case everywhere. Numbers in tables have equal widths (`.num`). The text size of the settings scales everything, because sizes are in `rem`.

## Parts

| Part | Use |
|---|---|
| `PageHead` | Top of every page: name, one sentence, at most one or two actions |
| `.panel` | A card. A panel inside a panel becomes a quiet area |
| `.list` with `.row` | A card with divided rows. The first link of a row can cover the whole row |
| `.fold` | A row or card that opens |
| `.table-card` with `.grid-table` | Tables. With `.stack`, rows become blocks on a phone |
| `Tabs`, `.tabs` with `.tab` | Parts of a tool, and filters by domain |
| `.chip` | Several choices next to each other, as real checkboxes and radio buttons |
| `Choice`, `.choice` | An answer in the trainers |
| `Objective`, `.tag` | The number of an objective in the color of its domain, and short states |
| `Bar`, `State`, `Port` | Shares and mastery |
| `Empty` | Nothing here yet, and what to do about it |
| `.btn`, `.icon-btn`, `.tool`, `.field` | Controls, at least 36 px high, 44 px where a finger is likely |

## Layout

- **From 1024 px:** sidebar with names. It folds to icons with the button at the top or the key `[`, and the choice is kept in a cookie, so the page arrives in the right width. Folded icons show their names on hover and focus.
- **From 768 px:** icons only. The button opens the whole menu as a drawer.
- **Below:** four destinations and "Menu" at the bottom, within reach of the thumb.
- `beside:` (in `globals.css`) places the outline next to a lesson only where the text still has room. In labs, the evidence moves beside the tasks by the width of the content and not of the window.
- Tables and logs scroll inside their card. A page never scrolls sideways, and a test checks this on a phone and on a tablet.

## Motion

Motion explains what happened: the sidebar folds, the drawer comes from the side, menus open below their button, bars grow to their value, the lamps of the patch panel come on, a flashcard is dealt from the pile. Nothing moves only for decoration, nothing waits for an animation, and all of it is off when the device asks for reduced motion.

## Rules for new pages

1. Start with `PageHead`, then cards. The most important thing comes first.
2. One orange button in view.
3. Every control works. A filter always says how many matches it has or what to do when there are none.
4. Every number comes from saved data. No sample values.
5. Say what is missing and how to go on, in plain words.
6. Look at the page at 1440, 820 and 390 px, in light and dark, with the keyboard alone, and at 150% text size.
