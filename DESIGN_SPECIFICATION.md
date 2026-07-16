# FocusRoom — UI/UX Redesign Specification
## Engineering Workspace Design System

---

## 1. Design Philosophy & Rationale

**Core Principle:** The product should feel like a professional productivity workspace, not an AI chatbot wrapper.

> *"If Apple and GitHub designed an AI-powered study platform."*

### Rationale
The current implementation reads as a generic SaaS template: rounded cards, gradient hero text, colored icon badges, and animated pulse effects. While functional, it lacks the precision and confidence of engineering-first tools like Linear, Vercel, or Arc Browser.

This redesign replaces decorative styling with structural clarity:
- **Surfaces are defined by border contrast, not drop shadows.**
- **Information density is controlled, not sparse or cluttered.**
- **Color is functional:** amber for action, status, and attention; gray for structure; no competing accent hues.
- **Typography creates hierarchy** through weight and spacing, not size alone.
- **The blueprint grid** is texture, not decoration — it must be invisible to the user's conscious attention.

---

## 2. Visual Language System

### 2.1 Color Palette

All colors are absolute and non-negotiable. Use CSS custom properties; never hardcode hex values in components.

| Token | Value | Usage |
|---|---|---|
| **Canvas** | `#0B0F19` | Page background, blueprint grid base |
| **Surface** | `#121826` | App chrome (sidebar, navbar, modals) |
| **Card** | `#181F32` | Content containers, panels |
| **Elevated** | `#1E2844` | Hover states, active elements, dropdowns |
| **Border** | `rgba(255, 255, 255, 0.06)` | Default dividers, card borders |
| **Border Hover** | `rgba(255, 255, 255, 0.12)` | Interactive hover states |
| **Primary** | `#F59E0B` | CTAs, active states, focus rings, progress |
| **Primary Muted** | `rgba(245, 158, 11, 0.12)` | Active backgrounds, subtle highlights |
| **Success** | `#10B981` | Streaks, completed states |
| **Error** | `#EF4444` | Error states, destructive actions |
| **Text Primary** | `#F8FAFC` | Headings, body text |
| **Text Secondary** | `#CBD5E1` | Subtitles, secondary descriptions |
| **Text Muted** | `#94A3B8` | Captions, timestamps, placeholders |
| **Text Dim** | `#64748B` | Metadata, labels, disabled states |

**AI Features:** Use amber + monospace tags to denote AI. Do NOT use indigo, purple, or blue for AI indicators.

### 2.2 Typography

**Typefaces**
- **Space Grotesk:** Headings, navigation labels, button text, card titles, data metrics
- **Inter:** Body text, descriptions, input text, paragraphs
- **JetBrains Mono:** Timestamps, metadata, data values, status labels, tags, file sizes, durations

**Type Scale**

| Level | Size | Weight | Line Height | Usage |
|---|---|---|---|---|
| Display | 56px | 700 | 1.1 | Landing hero only |
| H1 | 32px | 700 | 1.2 | Page titles |
| H2 | 24px | 600 | 1.25 | Section headers |
| H3 | 18px | 600 | 1.3 | Card titles |
| H4 | 16px | 500 | 1.4 | Sub-sections, list items |
| Body | 14px | 400 | 1.5 | Default text |
| Small | 13px | 400 | 1.5 | Secondary descriptions |
| Caption | 11px | 400 | 1.5 | Timestamps, labels |
| Mono Data | 11px | 400 | 1.5 | Metadata, counts, durations |

**Spacing Rules**
- Heading to body: 24px vertical gap
- Section to section: 32px vertical gap
- Card internal padding: 20px
- List item height: 56px
- Compact spacing scale: 8px, 12px, 16px, 24px, 32px

### 2.3 Blueprint Grid Background

**Implementation:**
- Fixed `::before` on `body`, `z-index: 0`, `pointer-events: none`
- Grid size: 24px
- Color: `rgba(30, 41, 59, 0.05)` — barely perceptible (5–8% opacity)
- Major lines every 96px (4× grid): `rgba(30, 41, 59, 0.08)` — creates paper-like structure
- **No animation. No glowing. No colored grid lines.**
- The grid must never interfere with text readability.

**Rationale:** The grid provides subconscious spatial orientation, like engineering paper. It should be felt, not seen.

### 2.4 Surface Hierarchy

Surfaces are differentiated by border opacity and background shade, never by shadows or blur effects.

| Layer | Background | Border | Usage |
|---|---|---|---|
| Canvas | `#0B0F19` | none | Page background |
| Surface | `#121826` | `rgba(255,255,255,0.06)` | Sidebar, navbar, modals |
| Card | `#181F32` | `rgba(255,255,255,0.06)` | Content panels, data cards |
| Elevated | `#1E2844` | `rgba(255,255,255,0.12)` | Dropdowns, hover states, active items |

**Active/Selected State:** Border transitions to `rgba(245, 158, 11, 0.3)` with a 2px left border accent in amber.

---

## 3. Component System

### 3.1 Buttons

**Primary**
- Background: `#F59E0B`
- Text: `#0B0F19`
- Font: Space Grotesk 500, 13px
- Padding: 10px 20px
- Border-radius: 8px
- Hover: `brightness(1.1)`
- Active: `brightness(0.95)`
- Focus: 3px amber ring, 2px offset

**Secondary**
- Background: transparent
- Border: 1px solid `rgba(255,255,255,0.12)`
- Text: `#F8FAFC`
- Hover: `bg rgba(255,255,255,0.04)`, border `rgba(255,255,255,0.2)`
- Same padding and radius as primary

**Ghost / Tertiary**
- No border, no background
- Text: `#94A3B8`
- Hover: text `#F8FAFC`, bg `rgba(255,255,255,0.04)`
- Used for low-priority actions inside lists and tables

**Destructive**
- Same as secondary but text/border: `#EF4444`
- Hover: `bg rgba(239,68,68,0.1)`

### 3.2 Cards

**Standard Card**
- Background: `#181F32`
- Border: 1px solid `rgba(255,255,255,0.06)`
- Border-radius: 12px
- Padding: 20px
- No shadow, no blur, no gradient
- Hover: border `rgba(255,255,255,0.12)`, bg `#1A2338`
- Transition: 200ms ease-out

**Horizontal Card** (study subjects, room previews)
- Width: flexible (min 240px)
- Contains: icon/title row, progress bar, metadata row
- Progress bar: 2px height, amber, full width, rounded
- No colored status dots — use amber progress bars only

**List Card** (sessions, activities)
- Less rounded (8px), more engineering feel
- Dividers: 1px `rgba(255,255,255,0.04)` between items
- Hover: `bg rgba(255,255,255,0.02)`

### 3.3 Sidebar

**Dimensions**
- Width: 240px (desktop), 64px icon-only rail (tablet), drawer (mobile)
- Background: `#121826`
- Border-right: 1px solid `rgba(255,255,255,0.06)`

**Brand Block**
- Height: 56px
- Amber square icon: 28px
- "FocusRoom" in Space Grotesk 600, 14px
- Letter-spacing: -0.01em

**Navigation**
- Item height: 36px
- Padding: 0 16px
- Gap: 12px
- Font: Space Grotesk 500, 13px
- Default color: `#94A3B8`
- Hover: `bg rgba(255,255,255,0.03)`, text `#CBD5E1`
- Active: `bg rgba(245,158,11,0.08)`, text `#F59E0B`, left border 2px solid `#F59E0B`
- Transition: 150ms

**Section Labels**
- Font: JetBrains Mono 400, 10px
- Uppercase, letter-spacing 0.1em
- Color: `#64748B`
- Padding: 24px 16px 8px

**User Profile (Bottom)**
- Avatar: 28px, border 1px `rgba(255,255,255,0.1)`
- Name: Inter 500, 13px
- Email: JetBrains Mono, 11px, `#64748B`

### 3.4 Top Navbar

**Structure**
- Height: 56px
- Background: `rgba(18, 24, 38, 0.8)` + `backdrop-blur(12px)`
- Border-bottom: 1px solid `rgba(255,255,255,0.06)`
- Padding: 0 24px

**Search**
- Width: 320px
- Background: `#0B0F19`
- Border: 1px solid `rgba(255,255,255,0.08)`
- Border-radius: 8px
- Padding: 8px 12px
- Placeholder: 13px Inter, `#64748B`
- Focus: border `rgba(245,158,11,0.4)`

**Notification Bell**
- Icon button, 36px
- Indicator: 8px amber dot, top-right offset
- No badge count (too noisy)

**Profile Menu**
- Avatar: 32px
- Dropdown: Card background, 1px border, shadow `0 8px 32px rgba(0,0,0,0.4)`
- Menu items: 40px height, hover `bg rgba(255,255,255,0.03)`

### 3.5 Lists & Tables (Engineering Pattern)

**List Item**
- Height: 56px
- Border-bottom: 1px solid `rgba(255,255,255,0.04)`
- Padding: 0 16px
- Hover: `bg rgba(255,255,255,0.02)`
- Active/selected: `bg rgba(245,158,11,0.06)`
- Font: Inter 400, 14px primary; JetBrains Mono 11px secondary

**Table Header**
- Background: `#121826`
- Border-bottom: 1px solid `rgba(255,255,255,0.08)`
- Font: JetBrains Mono 400, 11px, uppercase, letter-spacing 0.06em
- Color: `#64748B`
- Padding: 12px 16px

---

## 4. Page Specifications

### 4.1 Landing Page

**Hero**
- Centered, max-width 880px
- Background: pure `#0B0F19` with blueprint grid
- Tagline (optional): 11px JetBrains Mono, amber, letter-spacing 0.1em, uppercase
  - Example: "NEXT-GEN STUDY PLATFORM"
- Headline: Space Grotesk 700, 56px, `#F8FAFC`, line-height 1.1
  - "Study Together. Think Smarter. Powered by AI."
- Subheadline: Inter 400, 18px, `#94A3B8`, max-width 520px, line-height 1.6
- CTAs: Primary amber button + secondary ghost button
  - Gap: 16px
- **No gradient text. No sparkle icons. No animated badges.**

**Illustration**
- Architectural blueprint style: line art, isometric or orthographic
- Amber strokes on dark background
- Subtle, slow float animation (translateY 4px, 4s ease-in-out infinite)
- Represents collaboration, not cartoon characters

**Features**
- 3 columns, 40px gap
- Each: amber outline icon + title + description
- Cards: `#181F32` bg, `rgba(255,255,255,0.06)` border, 12px radius, 24px padding
- No hover lift

**Stats / Social Proof**
- Horizontal row, dividers between items
- Numbers: JetBrains Mono 400, 32px, `#F8FAFC`
- Labels: JetBrains Mono 400, 11px, uppercase, `#64748B`

**Footer**
- Minimal, mono text, 11px
- Border-top: 1px `rgba(255,255,255,0.06)`

### 4.2 Dashboard — "Engineering Workspace"

Layout: `max-width: 1280px`, centered, `px-6` on mobile, `px-12` on desktop.
Grid: `lg:grid-cols-10`, left `col-span-7`, right `col-span-3`, gap `32px`.

**Header Row**
- Left: "Good evening, Aarav" (Space Grotesk 600, 24px) + date (JetBrains Mono 11px, `#64748B`)
- Right: Streak pill
  - Background: `#181F32`, border 1px `rgba(255,255,255,0.08)`, padding 6px 14px, radius 8px
  - Content: amber flame icon + "12" (mono 12px) + "day streak" (Inter 12px)
  - No glow, no animation

**Left Column — Primary Workspace**

*Today's Mission*
- 3 items in a row, gap 16px
- Each card: min-width 200px, flex-1
- Layout:
  - Top: amber outline icon (24px) on transparent
  - Middle: title (Space Grotesk 500, 14px) + description (Inter 400, 13px, `#94A3B8`)
  - Bottom-right: chevron-right, `#64748B`
- Border: 1px `rgba(255,255,255,0.06)`, hover `rgba(255,255,255,0.12)`
- No colored icon backgrounds

*Continue Learning*
- Horizontal scroll, snap points
- Cards: 240px wide, flex-shrink-0
- Top: subject name (Inter 500, 14px) + percentage (JetBrains Mono 12px, amber)
- Middle: progress bar (2px, amber, rounded-full)
- Bottom: last studied (JetBrains Mono 11px, `#64748B`)
- No colored dots. No colored icon badges.

*Upcoming Sessions*
- Vertical list, not cards
- Each row: 56px height
- Left: time (JetBrains Mono 12px, amber) + duration (11px, `#64748B`)
- Center: room name (Inter 500, 14px) + participants count (11px mono)
- Right: Join button (secondary style)
- Dividers: 1px `rgba(255,255,255,0.04)`

**Right Column — Secondary Workspace**

*AI Coach*
- Panel with left border 3px solid `#F59E0B`
- Background: `#181F32`
- Header: "AI Coach" (Space Grotesk 500, 14px) + subtle amber dot (6px)
- Body: suggestion (Inter 400, 13px, `#CBD5E1`)
- Footer: source (JetBrains Mono 10px, `#64748B`) + action link (amber, hover underline)
- No gradient. No indigo. No glow.

*Activity Timeline*
- Vertical line: 1px `rgba(255,255,255,0.06)`, 12px from left
- Dots: 6px circles on the line
  - Highlight: `#F59E0B`
  - Normal: `rgba(255,255,255,0.2)`
- Content: time (mono 11px, amber) + description (Inter 13px)
- Gap between items: 20px

*Knowledge Library* (new)
- Compact list of 3–5 recent items
- Icon + title (Inter 500, 13px) + edited time (mono 11px)
- Hover: `bg rgba(255,255,255,0.02)`

### 4.3 Study Room

**Layout: Three-panel workspace**
- Left: 280px participants rail
- Center: flexible video grid
- Right: 320px AI assistant rail

**Participants Panel (Left)**
- Header: "Participants" (Space Grotesk 500, 14px) + count (mono 12px)
- List: each 48px height
  - Avatar: 32px, border 2px transparent, speaking state: amber border + subtle pulse
  - Name: Inter 500, 13px
  - Status icons: 16px, muted/deafened/screen share (amber when active)
  - Host indicator: tiny amber dot before name
- Muted users: name color `#64748B`
- Divider: 1px `rgba(255,255,255,0.04)`

**Video Grid (Center)**
- Auto-fit grid: `grid-template-columns: repeat(auto-fit, minmax(280px, 1fr))`
- Gaps: 8px
- Tile border-radius: 12px
- Tile border: 1px `rgba(255,255,255,0.06)`
- Self-view: picture-in-picture, 160px square, bottom-right, border 2px `#181F32`
- Speaking indicator: 3px amber border around tile

**Controls Bar (Bottom Center)**
- Height: 64px
- Background: `rgba(11, 15, 25, 0.9)` + `backdrop-blur(12px)`
- Border-top: 1px `rgba(255,255,255,0.06)`
- Buttons: 40px circles, icon-only
  - Default: border 1px `rgba(255,255,255,0.1)`, icon `#94A3B8`
  - Active/hover: border `rgba(255,255,255,0.2)`, icon `#F8FAFC`
  - Mute active: amber border, amber icon
  - End call: red `#EF4444` border + icon, hover `bg rgba(239,68,68,0.1)`
- Center group: mic, camera, screen share
- Right group: chat toggle, leave

**Whiteboard (Bottom Panel)**
- Collapsible, 240px default height
- Background: `#0B0F19` with fine grid (12px, `rgba(30,41,59,0.04)`)
- Canvas area: `#181F32` with same grid
- Toolbar: 40px height, left-aligned
  - Tools: pen, eraser, clear
  - Pen color: `#F59E0B`, width 2px
  - No color picker (limits complexity)
- Canvas cursor: crosshair

**AI Assistant (Right Rail)**
- Same visual treatment as Dashboard AI Coach
- Header: "AI Assistant" + status indicator
- Messages:
  - User: right-aligned, `#1E2844` bg, max-width 80%
  - AI: left-aligned, transparent bg, left border 2px amber
- Input: bottom-anchored
  - Background: `#0B0F19`
  - Border: 1px `rgba(255,255,255,0.08)`
  - Placeholder: "Ask AI..." 13px Inter `#64748B`
  - Send button: amber, right-aligned
- Typing indicator: 3 amber dots, 1.5s shimmer

### 4.4 Auth Pages (Login / Signup)

**Layout**
- Centered card, max-width 420px
- Background: `#121826`, border 1px `rgba(255,255,255,0.08)`, radius 12px, padding 40px

**Logo**
- Amber icon, 32px, centered above form
- Spacing: 32px below logo

**Form**
- Title: Space Grotesk 600, 24px, centered
- Subtitle: Inter 400, 14px, `#94A3B8`, centered, 8px gap
- Inputs:
  - Background: `#0B0F19`
  - Border: 1px `rgba(255,255,255,0.08)`
  - Border-radius: 8px
  - Padding: 12px 14px
  - Focus: border `rgba(245,158,11,0.4)`
- Primary button: full width, amber
- Divider: 1px `rgba(255,255,255,0.06)`, text "or" in mono 11px centered
- Social buttons: bordered, ghost style, icons left
- Footer: "Don't have an account? Sign up" (mono 12px, amber link)

### 4.5 Analytics

**Header**
- Title: "Analytics" (Space Grotesk 600, 24px)
- Right: date range picker (JetBrains Mono 12px, bordered input)
  - Background: `#0B0F19`, border 1px `rgba(255,255,255,0.08)`

**Metric Cards**
- Row of 4, gap 16px
- Card: `#181F32`, border `rgba(255,255,255,0.06)`, padding 20px
- Label: JetBrains Mono 400, 10px, uppercase, letter-spacing 0.08em, `#64748B`
- Value: Space Grotesk 700, 32px, `#F8FAFC`
- Change: Inter 500, 12px
  - Up: `#10B981`
  - Down: `#EF4444`
- No sparklines. No trend arrows with gradients.

**Activity Chart**
- Container: `#181F32`, border `rgba(255,255,255,0.06)`, padding 24px
- Grid lines: 1px `rgba(255,255,255,0.04)`, every 40px
- Bars: 8px width, `#181F32` background track, amber fill
- Labels: JetBrains Mono 10px, `#64748B`

**Subject Breakdown**
- Vertical list
- Each row: 48px height
- Left: subject name (Inter 500, 14px) + percentage (JetBrains Mono 12px)
- Right: horizontal bar (bg `rgba(255,255,255,0.04)`, fill amber)
- No multi-colored bars. All bars are amber.

---

## 5. Animation & Motion

**Principles:**
- No bouncing, no elastic easing, no spring physics.
- No animated gradients.
- No glow animations on badges or icons.

**Easing:** `cubic-bezier(0.16, 1, 0.3, 1)` (ease-out-expo)

**Durations:**
- Micro-interactions (hover, focus): 120ms
- Panel transitions, dropdowns: 200ms
- Page crossfade: 150ms
- Skeleton shimmer: 1.5s linear

**Allowed Micro-Interactions:**
- Hover: `translateY(-1px)` maximum, border color transition only
- Focus: immediate 3px amber ring, no delay
- Button press: brightness shift, no scale
- Speaking indicator: 2px amber border, 1s subtle opacity pulse
- Loading: skeleton shimmer OR 16px spinner, no bouncing dots

**Forbidden:**
- `animate-pulse` on badges, icons, or text
- Scale transforms greater than 2%
- Gradient text or background animation
- Fade-in on page load for above-the-fold content

---

## 6. Responsive Behavior

| Breakpoint | Sidebar | Dashboard Grid | Study Room |
|---|---|---|---|
| `< 768px` (Mobile) | Drawer, overlay | Single column, right rail stacks below | Right rail → bottom sheet; left rail → tab |
| `768–1024px` (Tablet) | 64px icon rail | 60/40 → stacks at 768 | Video 1-col; panels collapse |
| `> 1024px` (Desktop) | 240px full sidebar | 70/30 split | Three-panel workspace |

**Mobile Drawer:**
- Overlay: `rgba(0,0,0,0.6)`, no blur
- Sidebar slides in 200ms ease-out
- Close on outside tap or X button

**Bottom Sheets (Mobile Study Room):**
- Slide up 200ms
- Handle bar: 4px `rgba(255,255,255,0.2)`, 32px wide, centered
- Max height: 60vh

---

## 7. Accessibility

- **Focus indicators:** 3px amber ring, 2px offset, visible on keyboard nav only
- **Contrast:** All text on `#181F32` passes WCAG AA (≥ 4.5:1)
- **Target size:** Minimum 36px for interactive elements
- **Semantic hierarchy:** Single `h1` per page, `h2` per section, `h3` per card
- **Icon buttons:** `aria-label` required
- **Status indicators:** Paired with text or `aria-label` (not color alone)
- **Reduced motion:** Respect `prefers-reduced-motion` — disable transforms, keep opacity transitions

---

## 8. Implementation Notes (Non-Code Guidance)

1. **Tokenize all colors.** Move hardcoded hex values from components into CSS custom properties in `app/globals.css`. Wire `tailwind.config.js` to reference them via `var(--token)` so classes like `bg-surface` and `border-border` work.

2. **Eliminate arbitrary values.** Replace `bg-[#12172A]`, `text-[10px]`, `duration-155` with semantic tokens and valid scale values.

3. **Build `components/ui/` primitives first.** Button, Card, Input, Badge, Dropdown, Tabs, Toast, Tooltip, Avatar, ProgressBar — each consuming the design tokens, before assembling pages.

4. **Remove indigo from AI features.** The current `AiSuggestionsPanel` uses `indigo-500` gradients and `from-[#16132D]`. Replace with amber accent bar + flat `#181F32` surface.

5. **Resolve component duplication.** The dashboard has both flat files (`components/dashboard/QuickActions.jsx`) and indexed folders (`components/dashboard/quick-actions/index.jsx`). Consolidate to one structure.

6. **Strip `animate-pulse` everywhere.** Current usage: marketing tagline, streak flame, AI sparkles, suggestion icons. Replace with static state or subtle 1s opacity pulse only on speaking/loading indicators.

7. **Name sections per spec.** Rename "Quick Actions" → "Today's Mission", "AI Suggestions" → "AI Coach", add "Knowledge Library" and "Activity Timeline" to the right rail.

8. **Flatten the hero.** Landing page currently uses gradient text `bg-clip-text from-amber-400 via-amber-500 to-amber-600`. Use solid `#F8FAFC` with amber for emphasis words only.

9. **Use JetBrains Mono for data.** Timestamps, percentages, durations, counts, and metadata should use mono to reinforce the engineering aesthetic.

10. **No shadows on cards.** Delete `shadow-lg shadow-amber-500/20` and `shadow-md shadow-indigo-950/5`. Rely on border contrast and subtle background shifts.

---

## 9. Do / Don't Summary

**DO**
- Use border contrast to separate surfaces
- Use amber sparingly — for action, status, attention
- Use mono for technical metadata
- Keep cards flat and precise
- Let the grid texture sit quietly behind content
- Treat status as data, not decoration

**DON'T**
- Use purple/indigo/blue as a second accent
- Use glassmorphism (blur + transparency) as a default
- Use gradient text or gradient fills
- Use bounce, spring, or elastic motion
- Use colored status dots for non-critical state
- Use `rounded-2xl` on everything — reserve 12px for cards, 8px for controls
- Use animated pulse on static badges

---

*End of Specification*
