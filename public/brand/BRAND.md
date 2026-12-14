# StudyHub brand

- **Name:** StudyHub (check app stores and domains before public launch; it is a common name)
- **Tagline:** Shari'ah Standards, made clear
- **Logo:** eight-pointed star (khātam) around an open book

## Colours

| Role | Light mode | Dark mode |
| --- | --- | --- |
| Background | Ivory `#F6F1E7` | Deep green-black `#12241E` |
| Main accent | Emerald `#0F6E56` | Light emerald `#5DCAA5` |
| Highlight | Gold `#C9962E` | Light gold `#E8B04A` |
| Heading text | Deep green `#0F3D30` | Ivory `#F6F1E7` |
| Muted text | `#5E6B64` | `#B3C2BA` |
| Border | `#D9CFBC` | (choose a matching dark border) |

## Themes and the look (2026 redesign)

StudyHub has four base themes: **Ivory** (the brand's light theme), **White**,
**Dark** (deep green-black) and **Night** (warm brown-black with cream text and
a bronze glow, inspired by calm, premium audio apps; our own colours, never
another app's assets).

| Role | Night |
| --- | --- |
| Background | Warm brown-black `oklch(0.19 0.012 60)` (≈ `#18130E`) |
| Cards / raised | `oklch(0.225 0.014 62)` / `oklch(0.255 0.017 64)` |
| Text / headings | Cream `oklch(0.92 0.025 85)` / `oklch(0.96 0.035 88)` |
| Main accent | Light emerald (as Dark) |
| Highlight | Light gold |
| Filled pill button | Cream with dark text |
| Glow | Bronze `oklch(0.6 0.11 62)` |

Look tokens in every theme: `--surface-raised` (hero cards), `--hairline`
(1px borders), `--pill` / `--pill-foreground` (the filled pill button: the
accent in Ivory, White and Dark; cream in Night), `--glow`, `--glow-strength`
and `--glow-top` (the soft glow behind Home and the main tab pages; never on
lesson, quiz or exam pages).

### Shapes and components

- Cards: 24px corners, a hairline border with a faint highlight on the top
  edge, soft shadow. The one hero card of a screen is a little lighter, 28px.
- Buttons are pills. The main action is filled (accent; cream in Night), the
  second action is glass (see-through with a blur, solid where blur isn't
  supported). The big call to action is 56px tall. Icon buttons are round.
- Fields are 48px tall with soft round corners.
- Page titles: a small tracked capital eyebrow, then a large, light Fraunces
  title.
- Segmented controls: a rounded track with the chosen option raised.
- Home opens with the weekday and the Hijri date in small capitals, a large
  light greeting, then one hero card with a filled "Continue" pill. Progress
  is shown as thin rings (accent, gold, heading colour) with the numbers
  always written beside them.
- First launch: the logo in a raised rounded tile, a large light headline,
  and a soft arc of the theme's glow rising from the bottom. Each step has a
  round back button, "n / N" and gold progress segments.
- Explanations sit inside their card, as a softly tinted first row, never
  floating above it. Learn's pathway modules are square tiles with a large
  serif number.
- Lesson, quiz and exam pages get only the new buttons, cards and colours:
  never a glow behind reading or questions.
- The main menu floats: a glass pill above the bottom edge on phones and
  tablets (the current section in a filled circle, small labels under the
  icons), and a glass pill in the header on laptops.
- List rows: 44px icon tiles with rounded corners, rows at least 64px tall.

### Accents

The default accent is StudyHub's emerald and gold. Students may choose
**Daily** (one accent per weekday) or one accent always. An accent changes
only the main accent colour and the glow; the base theme and the callout
colours never change.

| Day | Accent | Hue |
| --- | --- | --- |
| Monday | Dawn | soft rose (12) |
| Tuesday | Sea | teal (205) |
| Wednesday | Olive | olive (120) |
| Thursday | Sky | blue (250) |
| Friday | Jumu'ah | deep gold (72) |
| Saturday | Date palm | warm brown (50) |
| Sunday | Mint | mint (158) |
| Special days | Ramadan (indigo, 285) through Ramadan; Eid (plum, 335) on 1 Shawwal and 10 Dhul Hijjah | |

Every text pair passes WCAG AA in every theme and accent:
`node scripts/check-contrast.mjs`. Brand gold on Ivory is decorative only
(bars, borders); gold text uses `--gold-strong`.

## Files

- `public/icons/icon-192.png`, `icon-512.png`: app icons (purpose "any")
- `public/icons/icon-maskable-512.png`: maskable icon with safe padding (purpose "maskable")
- `public/icons/apple-touch-icon.png`: 180x180 for iPhone home screen
- `public/brand/logo-light.svg/.png`, `logo-dark.svg/.png`: logo with name and tagline
- `public/brand/icon.svg`: the icon as a vector
- `app/favicon.ico`: browser tab icon
