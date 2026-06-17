---
name: Workmate
description: Enterprise HR management platform — attendance, leave, onboarding, and AI assistant for Philippine companies.
colors:
  primary: "#116BF8"
  primary-deep: "#05269B"
  primary-darkest: "#031B6E"
  primary-tint: "#E0EFFF"
  primary-lightest: "#F0F7FF"
  secondary: "#21BCEE"
  surface-lowest: "#FFFFFF"
  surface: "#F8FAFC"
  surface-low: "#F1F5F9"
  surface-variant: "#DCE3EB"
  on-surface: "#000000"
  on-surface-variant: "#878EA0"
  outline: "#878EA0"
  outline-variant: "#DCE3EB"
  error: "#EF4444"
  error-container: "#FEE2E2"
  on-error-container: "#7F1D1D"
typography:
  display:
    fontFamily: "Poppins, Open Sans, system-ui, sans-serif"
    fontSize: "20px"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "Poppins, Open Sans, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "normal"
  body:
    fontFamily: "Open Sans, system-ui, -apple-system, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "normal"
  label:
    fontFamily: "Open Sans, system-ui, -apple-system, sans-serif"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "normal"
  caption:
    fontFamily: "Open Sans, system-ui, -apple-system, sans-serif"
    fontSize: "10px"
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: "0.06em"
rounded:
  sm: "8px"
  md: "12px"
  lg: "16px"
  modal: "32px"
  full: "9999px"
spacing:
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.surface-lowest}"
    rounded: "{rounded.md}"
    padding: "10px 20px"
  button-primary-hover:
    backgroundColor: "{colors.primary-deep}"
    textColor: "{colors.surface-lowest}"
    rounded: "{rounded.md}"
    padding: "10px 20px"
  card:
    backgroundColor: "{colors.surface-lowest}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: "{spacing.md}"
  card-hover:
    backgroundColor: "{colors.surface-lowest}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: "{spacing.md}"
  chip-approved:
    backgroundColor: "#dcfce7"
    textColor: "#16a34a"
    rounded: "{rounded.full}"
    padding: "2px 10px"
  chip-pending:
    backgroundColor: "#fef9c3"
    textColor: "#b45309"
    rounded: "{rounded.full}"
    padding: "2px 10px"
  chip-rejected:
    backgroundColor: "{colors.error-container}"
    textColor: "{colors.error}"
    rounded: "{rounded.full}"
    padding: "2px 10px"
---

# Design System: Workmate

## 1. Overview

**Creative North Star: "The Efficient Professional"**

Workmate is built for people with work to do. HR admins process dozens of leave approvals, attendance records, and employee updates in a single session. Employees clock in, check balances, and file requests in seconds between other tasks. Every design decision is measured against one question: does this help the user complete their task faster, or does it get in the way?

The visual language is confident and modern without being loud. A clean white card surface, a precise cobalt blue for primary actions, a soft frosted sidebar — these aren't decorative choices. They establish hierarchy and make the data scannable. Chrome (borders, shadows, blur) exists to separate surfaces, not to impress. Decoration that doesn't serve a navigational or informational purpose is cut.

This system explicitly rejects the three aesthetics it was designed not to be: the dense, overwhelming interface of legacy enterprise HR (Workday, SAP SuccessFactors); the casual gray startup palette (Notion, Linear) that reads as unserious for sensitive HR data; and the playful consumer energy (Slack, Duolingo) that's wrong for a required workplace tool. Workmate is professional, precise, and fast.

**Key Characteristics:**
- White card surfaces on a soft blue-tinted page background — depth through tonal layering, not heavy shadows
- Cobalt primary blue reserved for actions and key data; secondary cyan for AI and secondary accents
- Frosted glass sidebar and login panel — the only surface with visible blur; used sparingly
- Poppins for headings (confident, geometric), Open Sans for data (legible at small sizes)
- Material Symbols Outlined icons throughout — consistent stroke weight, familiar to enterprise users
- Status chips use a 10% opacity tint of the status color — readable without screaming

## 2. Colors: The Cobalt Command Palette

One saturated blue does the structural work. Everything else is neutral or supportive.

### Primary
- **Command Blue** (`#116BF8`): The primary action color. Used on buttons, active nav items, primary icons, links, and focused states. Appears on ≤15% of any given screen — its scarcity signals importance.
- **Deep Navy** (`#05269B`): Button hover state, pressed state, strong emphasis text on light backgrounds.
- **Midnight Navy** (`#031B6E`): Reserved for darkest-state use (active pressed on primary) and the brand gradient endpoint.
- **Sky Tint** (`#E0EFFF`): Subtle primary-tinted background for selected chips, active table rows, and primary-keyed containers.
- **Ice Wash** (`#F0F7FF`): Page background gradient start. Just barely blue. Not cream.

### Secondary
- **Horizon Cyan** (`#21BCEE`): Secondary accent for AI-related UI (the AI Assistant, chat bubbles), secondary icons, and the gradient endpoint on the brand logo mark. Not an action color.

### Neutral
- **Pure Canvas** (`#FFFFFF`): Card backgrounds, input backgrounds, the sidebar glass base.
- **Cloud Surface** (`#F8FAFC`): Default surface. The page background on non-gradient surfaces.
- **Mist Low** (`#F1F5F9`): Lower surface variant. Used in page background gradient and table row alternates.
- **Fog Variant** (`#DCE3EB`): Dividers, card borders (`outline-variant`), skeleton loading placeholders.
- **Slate Muted** (`#878EA0`): Secondary text, placeholder text, inactive nav labels, muted icons. Must pass 4.5:1 contrast on `#FFFFFF` — use `#6B7280` or darker if contrast fails on tinted surfaces.
- **Ink** (`#000000`): Primary body text. Full black against white/near-white surfaces.

### Status
- **Error Red** (`#EF4444`): Error states, rejected status chips.
- **Error Container** (`#FEE2E2`): Error message backgrounds.
- **Error Text** (`#7F1D1D`): Error body text on error containers.

### Named Rules

**The One Blue Rule.** Command Blue (`#116BF8`) is the single action color. It does not share its role with orange, purple, teal, or any other saturated hue. Secondary accents exist (cyan for AI), but they are informational, never interactive. New interactive patterns default to blue — period.

**The No Cream Rule.** The page background is `from-primary-50 via-white to-surface-low` — a cold, blue-tinted neutral. Not warm. Not sand. Not paper. The warmth in this system is carried by the bold cobalt and white cards, not by a beige body background.

## 3. Typography

**Display / Heading Font:** Poppins (600–700 weight), fallback: Open Sans, system-ui, sans-serif
**Body / Data Font:** Open Sans (400–600 weight), fallback: system-ui, -apple-system, sans-serif
**Icon Font:** Material Symbols Outlined (variable: FILL 0, wght 400, GRAD 0, opsz 24)

**Character:** Poppins brings geometric confidence to headings — short, bold, scannable. Open Sans is the workhorse underneath: legible at 12px in dense data tables, comfortable at 14px in body text. The pairing is contrast-on-weight, not contrast-on-style: both are humanist sans-serif, but Poppins' geometric construction at bold weight reads distinctly different from Open Sans' open apertures at regular weight.

### Hierarchy
- **Display** (Poppins 700, 20px / 1.3, −0.01em tracking): Page titles (h1). One per view. Typically `text-xl font-bold` in code.
- **Headline** (Poppins 600, 16px / 1.4): Section titles within content areas. Card group headers.
- **Title** (Open Sans 600, 14px / 1.5): Card titles, list item primary labels, table column headers.
- **Body** (Open Sans 400, 14px / 1.6): General description text, paragraph content, form help text. Max line length 65–75ch.
- **Label** (Open Sans 500, 12px / 1.4): Data table cells, badge labels, form field labels, metric card labels.
- **Caption** (Open Sans 700, 10px / 1.4, 0.06em tracking, uppercase): Section category labels inside nav (e.g. "MENU"). Used sparingly — one per navigational group maximum.

### Named Rules

**The Small-Screen Data Rule.** The smallest text in regular use is 12px (label). Nothing below 11px on status chips. HR data tables are dense; legibility at small sizes is a hard requirement, not a courtesy.

**The Poppins Ceiling Rule.** Poppins is for headings only. It does not appear in body text, form fields, data tables, or error messages. Open Sans carries all data.

## 4. Elevation

This system uses a **hybrid strategy**: tonal layering is the primary depth mechanism, with subtle directional shadows reserved for elevated surfaces (glass sidebar, login modal) and interaction feedback (hover states on clickable cards).

Most surfaces sit flat at rest. Cards at elevation 0 use only a `1px solid #DCE3EB` border — no shadow. Shadows appear as a response to state or as a structural cue for floating surfaces.

### Shadow Vocabulary
- **Flat / Level 0** (no shadow): Standard cards, list items, table rows. Border alone creates the separation.
- **Hover Lift** (`box-shadow: 0 1px 3px rgba(0,0,0,0.08)`): Applied on `hover` to clickable cards. Provides interaction feedback without changing layout.
- **Ambient Low** (`box-shadow: 0 4px 24px rgba(0,0,0,0.06)`): Persistent shadow on the glass sidebar. Gentle directional cue that the sidebar "floats" above the content layer.
- **Panel Medium** (`box-shadow: 0 4px 16px rgba(0,0,0,0.08)`): Dropdowns, popovers, and elevated panels.
- **Modal High** (`box-shadow: 0 25px 50px rgba(0,0,0,0.25)`): Login card and modal dialogs. The most elevated surface in the system.

### Named Rules

**The Flat-by-Default Rule.** Cards start flat (border only). Shadows respond to state or structural role — not to decoration. Adding a shadow to a static non-interactive card is prohibited.

**The Glass Perimeter Rule.** Backdrop blur is used on exactly two surfaces: the sidebar (`backdrop-blur-md`, `bg-white/70`) and the login panel (`backdrop-blur-lg`, `bg-white/80`). Applying blur to cards, modals, or any other interior surface is prohibited — it loses its meaning and adds GPU cost.

## 5. Components

### Buttons
Clean shape, confident weight. No gradient fills in production buttons.

- **Shape:** Gently rounded (12px / `rounded-xl`)
- **Primary:** Command Blue background (`#116BF8`), white text, `font-weight: 600`, padding `10px 20px`
- **Hover:** Deep Navy (`#05269B`), `box-shadow: 0 2px 8px rgba(17,107,248,0.30)`. Transition: `background 150ms ease-out, box-shadow 150ms ease-out`
- **Focus Visible:** `outline: 2px solid #116BF8; outline-offset: 2px`
- **Ghost / Text:** No background, primary-colored text, `hover:bg-primary-50` (ice wash). Used for secondary actions in forms and dialogs.
- **Destructive:** Error Red background (`#EF4444`) — only for irreversible destructive actions. Not for "cancel".

### Cards / Containers
The workhorse surface. Flat by default; hover adds a micro-lift.

- **Corner Style:** Uniformly rounded (12px radius / `rounded-xl`)
- **Background:** Pure Canvas (`#FFFFFF`)
- **Border:** `1px solid #DCE3EB` (Fog Variant). On hover: `border-color: rgba(17,107,248,0.40)` — a primary-tinted border hint
- **Shadow:** None at rest. `0 1px 3px rgba(0,0,0,0.08)` on hover for clickable cards
- **Internal Padding:** 16px (`p-4`) standard. 12px (`p-3`) for compact table row cards.

### Status Chips
Tinted semantic signals. Color + label — never color alone.

- **Construction:** 10% opacity background of status color, 20% opacity border, full-weight status color text. Pill shape (`rounded-full`), `padding: 2px 10px`, `font-size: 11px`, `font-weight: 600`
- **Approved:** Green tint — `bg-green-100/text-green-700/border-green-200`
- **Pending:** Amber tint — `bg-yellow-100/text-amber-700/border-yellow-200`
- **Rejected:** Red tint — `bg-red-100/text-red-600/border-red-200`
- **On Leave / Primary-keyed:** `bg-primary/10 text-primary border-primary/20`
- **Late:** Warning amber. **Absent:** Error red. **Present:** Success green.

### Inputs / Fields
- **Style:** `bg-white border border-outline-variant (DCE3EB) rounded-xl` — flat, no inner shadow
- **Focus:** `border-primary ring-2 ring-primary/20` — a soft primary glow distinguishes focus from default
- **Error:** `border-error ring-2 ring-error/20` with error message below in Error Red
- **Disabled:** `bg-surface-low opacity-50 cursor-not-allowed`
- **Label:** Open Sans 500 12px above the field; not placeholder-only labels

### Navigation — Sidebar
Glass sidebar with a frosted panel, 240px wide on desktop.

- **Container:** `bg-white/70 backdrop-blur-md border-r border-white/40 shadow-[4px_0_24px_rgba(0,0,0,0.02)]`
- **Brand mark:** Gradient pill (`from-primary to-secondary`), "HR" in white Poppins, 9px, bold
- **Nav items (default):** `text-on-surface-variant`, `hover:bg-white/40 hover:text-on-surface`, `rounded-xl`, `padding: 10px 12px`, icon + label
- **Nav items (active):** `bg-white shadow-sm text-primary ring-1 ring-white/50 rounded-xl` — the selected item floats above the glass surface
- **Section label:** Caption style (10px, uppercase, tracked, `text-outline-variant`) — one label per role group

### Navigation — Mobile Bottom Bar
- Four to five icons, active item uses Command Blue icon + label, inactive uses `text-on-surface-variant`
- Safe-area-inset padding for iOS/Android notch

### Glass Login Panel
The most elevated surface in the system. Used only on the login screen.

- **Shape:** `rounded-[2rem]` (32px) — distinctly larger radius than cards
- **Surface:** `bg-white/80 backdrop-blur-lg border border-white/50 shadow-2xl`
- **Light reflection:** `bg-gradient-to-b from-white/40 to-transparent` overlay on upper half — the single decorative effect allowed on this surface
- **Background animation:** Two animated blob elements (`bg-primary/20`, `bg-secondary/20`, `blur-3xl`) provide ambient depth on the login page. Blobs are `prefers-reduced-motion: none` → `opacity: 0` when motion is reduced.

### Metric Cards (HR Dashboard)
Compact data cards with icon + label + big number.

- **Icon position:** Top-right, `text-primary/60`, 20px
- **Label:** Open Sans 400 12px `text-on-surface-variant`
- **Value:** Poppins 700 24px `text-on-surface`
- **Loading state:** `animate-pulse bg-outline-variant/40 rounded` skeleton replacing the value

## 6. Do's and Don'ts

### Do:
- **Do** use Command Blue (`#116BF8`) exclusively for primary interactive elements — buttons, active states, links, focused fields. Reserve it; let its scarcity signal importance.
- **Do** keep card surfaces white (`#FFFFFF`) with a `1px solid #DCE3EB` border. The white card on the blue-tinted page background creates natural depth without shadows.
- **Do** pair every status indicator (color chip, icon) with a text label. Color is not the sole signal.
- **Do** use Poppins (600–700) only for headings and display text. Open Sans carries all data text, labels, and body.
- **Do** apply reduced-motion alternatives to all animations. The blob animation on the login background and any transition becomes `opacity: 0` or instant under `prefers-reduced-motion: reduce`.
- **Do** use Material Symbols Outlined at 24px (md) for nav and standard UI; 18px (sm) for dense contexts; 32px (lg) for feature highlights. Consistent stroke weight is required.
- **Do** target WCAG 2.1 AA. Body text (`#000000` on `#FFFFFF`) easily passes. Check `#878EA0` (Slate Muted) on any tinted surface — it may fail; substitute `#6B7280` or darker if it does.

### Don't:
- **Don't** build what Workday built: dense nested navigation, screens that require three clicks to reach primary tasks, tables that overflow their containers. Legacy enterprise HR is the anti-reference by name.
- **Don't** apply the generic SaaS palette (muted gray UI, hairline borders, Notion-style minimal layout). Workmate handles sensitive employee data — it must read as authoritative, not casual.
- **Don't** import Slack/Duolingo energy: playful illustrations, bright multi-color UI, emoji-as-data, gamification. This is a required workplace tool, not an opt-in product.
- **Don't** use gradient-filled text (`background-clip: text` with a gradient). Color emphasis uses weight or solid color.
- **Don't** add `border-left` accent stripes greater than 1px to cards, alerts, or callouts. Use a background tint or full border instead.
- **Don't** apply `backdrop-filter: blur` to any surface except the sidebar and login panel. The glass effect loses its meaning when overused.
- **Don't** show status via color alone. Every chip, badge, or indicator must pair a color with a text label or icon.
- **Don't** use the warm neutral band (`oklch L 0.84–0.97, C < 0.06, hue 40–100`) for backgrounds. The page background must stay in the cold blue-white range or pure white — not cream, sand, paper, linen, or any warm-tinted near-white.
- **Don't** place interactive dropdown menus inside `overflow: hidden` containers. Use `position: fixed` or the native popover API so they aren't clipped.
- **Don't** use arbitrary z-index values (999, 9999). The semantic scale: dropdown → sticky → modal-backdrop → modal → toast → tooltip.
