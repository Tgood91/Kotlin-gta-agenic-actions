# Calgary GTA design system

How the game's interface looks and behaves, and the spec for the mobile layout.

![Mobile driving layout](images/mobile-hud.webp)

## What the audit found

| Finding | Before | Now |
| --- | --- | --- |
| Steering | Two arrows, always full lock | Analog stick |
| Gas and brake | Two buttons, always full | Analog stick; sideways drifts |
| Aiming on foot | Turn with the walking stick | Its own stick |
| Speed, Exit, Phone | Bottom row, covered by in-app browser bars | Top of the screen |
| Messages | Partly hidden behind the map | Own row under the top panels |
| Small targets | Map zoom about 16px, N2O and Drift 40px | 44px or more |
| Colours | No shared names; the same few colours typed in as hex | Named tokens; one-off shades remain in the garage, map and shop |

## Tokens

Defined in `src/index.css`. Use the class name, not the hex code.

| Token | Value | Use |
| --- | --- | --- |
| `brand` | `#e89b3c` | Main actions, Silver, pressed controls |
| `gold` | `#f2b24a` | Scores, stars, mission titles |
| `info` | `#5ec8f2` | Your own car, op messages |
| `ok` | `#4ea876` | Health above 35% |
| `danger` / `danger-deep` | `#f0695a` / dark red, 85% | Fire, low health, warnings / Fire at rest |
| `text`, `soft`, `muted` | `#f6f3ed`, `#c7d3dc`, `#9cb0be` | Main, secondary and small text |
| `ink` | `#11171c` | Text on brand, gold and info |
| `panel`, `raised` | `#131a20`, `#1c262e` | Windows, and surfaces on top of them |
| `hud` | `#0d1217`, 80% | Panels over the 3D view |
| `--stick` | 34% of the width, 112–136px (104–124px sideways) | Stick size |
| `--thumb-gap` | 44px (24px on phones under 620px tall, 20px sideways) | Space under the sticks |

- **Type:** Outfit for titles, Plus Jakarta Sans for text, JetBrains Mono for numbers that change.
- **Corners:** panels `rounded-xl`, thumb controls and prompts fully round.
- **Motion:** a released stick returns in 100ms, ease-out. Nothing else in the HUD animates while playing.
- **Layout switch:** `short:` is for screens 480px tall or less, which means a phone held sideways.

## Mobile layout

Top edge is for looking and menus. The bottom belongs to the thumbs. The middle stays clear for the road.

| Place | Upright | Sideways |
| --- | --- | --- |
| Top left | Speed (or ammo and weapon), health, Silver, stars, mission | Same |
| Top right | Camera, Get out, ☰, with the map below | ☰, Camera, Get out in a column, map beside them |
| Messages | Under the map | Top centre |
| Prompts, such as Open garage | Centred above the controls | Centred between the controls |
| Bottom left | Steer or walk | Same |
| Bottom right | Buttons above the drive or aim stick | Buttons beside the stick |

Phones held upright also get a 28% wider follow camera, so the car fills less of the screen, and it looks slightly down, so the car sits above the controls.
On foot there is no Get in button; a prompt appears next to a car.

The PC layout (`Hud.tsx`) is separate. `MiniMap` and `PhoneMenu` are shared; change them once for both.

## Stick

`src/components/Stick.tsx`. For anything a thumb should control by degrees.

| Prop | Type | Default | Meaning |
| --- | --- | --- | --- |
| `label` | text | required | Read by screen readers |
| `axis` | `both` or `x` | `both` | `x` is left and right only |
| `onMove` | `(x, y)` | required | -1 to 1; right and up are positive; `0, 0` on release |
| `hints` | up, down, left, right | none | Short text on the rim |

| State | Look | Behaviour |
| --- | --- | --- |
| Rest | Grey rim, cap centred | Sends nothing |
| Held | Brand rim and cap edge | Follows the thumb, even outside the ring |
| First 10% of travel | Cap moves | Ignored, so a resting thumb does nothing |
| Released, or touch interrupted | Cap returns | Sends `0, 0` |

| Use | Rule |
| --- | --- |
| Steer | Push raised to the power 1.4: half push is about a third of full lock |
| Drive | Up is gas, down is brake then reverse. Over 55% sideways turns drift on; diagonal still gives full gas |
| Walk | Sidesteps while the aim stick is held; otherwise left and right turn the player |
| Aim | Turns the player. In first person it also tilts the view. From above, the player faces where it points |

## Hold button

In `MobileControls.tsx`. On while a thumb is on it.

| Kind | Size | Use |
| --- | --- | --- |
| Plain | 52px | Drift, N2O, Run, Roll, Reload |
| Danger | 52px, 64px on foot | Fire |

Pressed buttons fill with colour. `fill` shows what is left, as on N2O. Disabled buttons drop to 40%.
N2O also gives gas when the drive stick is not held, so moving the thumb over to it does not slow the car.

## Edge cases

- **Getting in or out while holding a control:** everything is let go, so the car never keeps driving.
- **Browser bars sliding in or out:** the 3D view and the layout resize with the visible page.
- **Notches and home bars:** safe-area insets are added on every side.
- **Long street, weapon or mission names:** cut off with an ellipsis; objectives wrap.
- **No street nearby:** the map says "Off street".
- **Map credit:** "© OpenStreetMap contributors" must stay visible.

## Accessibility

- Every control has a spoken name; the health bar reports its value and messages are announced.
- Touch targets are at least 44px. The bottom controls are at least 52px.
- Colour is never the only signal: Fire has a crosshair and health has a length.
- Every touch action also has a key. The full list is in the in-game Controls guide.

## Rules for new screens

- Do use tokens, and add one before typing a hex code twice.
- Do put anything a player must reach at the top or in the thumb area, never on the very bottom edge.
- Don't show keyboard hints such as `[E]` on touch screens.
- Don't add a HUD panel for something that is not needed while moving. Put it in the ☰ menu.
