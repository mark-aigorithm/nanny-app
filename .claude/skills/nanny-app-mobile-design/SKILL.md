---
name: nanny-app-mobile-design
description: Use when building, restyling, or reviewing any NannyApp mobile (Expo/React Native) screen or component — anything touching apps/mobile visual layout, colors, typography, spacing, cards, buttons, or chips, so new UI looks native to the app.
---

# NannyApp Mobile Design Language

## Overview

NannyApp's mobile UI has a specific look: **warm, calm, soft, and rounded** — the Mom's Hub pink-and-plum palette on a blush background, Manrope type, gentle shadows, and pill-shaped controls. New UI must feel like it already lived in the app. This skill captures that aesthetic and the workflow to match it.

**Core principle:** Reuse before you build, and token before you type a value. Every visual choice already has an answer in `@mobile/theme` or `@mobile/components/ui` — find it before inventing.

> The mechanical rules (never hardcode hex/fonts/shadows, style-file structure, full component list) live in `apps/mobile/CLAUDE.md`. This skill is the *aesthetic layer* on top of them — read both.

## Aesthetic DNA

The feeling is a boutique childcare brand, not a tech dashboard. Aim for **warm, airy, editorial, trustworthy**.

| Do | Don't |
|---|---|
| Blush, pink-tile and peach fills; plum text | Cool grays, pure black text, neon |
| Generous rounding (14–24px), pill controls | Sharp or 4px corners |
| Soft, low-opacity shadows (`shadows.sm`) | Heavy/dark drop shadows, hard borders |
| Airy spacing, `gap`-based layout | Cramped, dense, edge-to-edge clutter |
| Pink as the single accent (yellow only for points/promos/ratings) | Multiple competing bright accents |
| Muted tints for icon backgrounds | Fully saturated fills behind icons |

## Palette at a glance (see `theme/colors.ts` for all tokens)

Brand: pink `#f94573`, plum `#65123d`, yellow `#ffb410`, blush `#f7e8eb` (Moms Hub visual identity, Dec 2026). Token names predate the rebrand; `colors.ts` comments say what each is now.

- **Accent:** the deep pink `colors.primaryDark` `#cf2657` — links, icons, spinners, selected borders, indicators, progress. Tint `colors.primaryMuted`. The brand pink `colors.primary` is decoration only (background blobs, gradients); a layout guard fails on any other use.
- **Filled actions:** the big CTA (`Button` primary, `md`) is the exact brand pink `colors.brandAction` with a 19-bold label (WCAG large text, 3.4:1). Anything smaller that is filled and carries white text or a white icon (small button, selected chip or pill, badge, sent bubble) uses `colors.primaryAction` (deep pink, 5.2:1) with `colors.onPrimaryAction`; disabled uses `colors.actionDisabled` / `onActionDisabled`.
- **Surfaces:** `colors.background` `#fdf2f6` blush page, `colors.surface` white cards, `colors.surfaceMuted` light pink (placeholders, unselected chips, icon circles).
- **Fills:** `colors.taupe` pink tile (Account/Services tiles, chips), `colors.warmLight` peach (inputs, steppers, the "Book a Nanny" card, avatar), `colors.warmBorder` pink border.
- **Text:** plum — `colors.textPrimary` `#65123d` (headings), `colors.textSecondary` (body), `colors.textMuted` (meta/placeholder).
- **Yellow:** `colors.gold` `#ffb410` for ratings, Care Points and progress fills; `colors.tintYellow` for promo/info pills with `colors.tintAmber` text on them.
- **Semantic:** `colors.success`, `colors.error`. Use sparingly.

**When a token doesn't exist for what you need, pick the closest existing one — do not invent a hex/rgba value.**

## Type & shape at a glance

- **Font:** Manrope only. Headings `...typeScale.headingLg/Md/Sm` (bold). Body `...typeScale.bodyLg/Md`. Labels `...typeScale.labelMd` (semiBold). Never hardcode `'Manrope_700Bold'`.
- **Radii:** buttons & sheets `borderRadius['2xl']` (24), cards `xl` (16) / `lg` (14), chips/search/avatars `full`.
- **Spacing:** horizontal content padding is **`screenPadding` (24) on every screen** — don't drift to `spacing.xl` (20) or `spacing.lg` (16). Prefer `gap` between stacked items (`spacing.md`/`2xl`) over per-child margins.
- **Shadows:** `shadows.sm` for cards (default), `md` for the primary button, higher tiers rarely.

## Screen Layout & Chrome

Every screen is built from the same three parts so they never drift. **Do not hand-roll a
container, `StatusBar`, or header** — the shared primitives own those.

```
<ScreenContainer useSafeArea={false}>       {/* owns background + translucent StatusBar */}
  <ParentTabHeader/> | <NannyTabHeader/>    {/* PRIMARY TABS only: brand identity + bell/avatar */}
    — or —
  <StackHeader title="…" />                 {/* EVERYTHING ELSE: large left-aligned title */}
  <ScrollView contentContainerStyle={content}>
     …                                      {/* horizontal: screenPadding (24) */}
  </ScrollView>                             {/* bottom: clearance token — see table */}
</ScreenContainer>
```

**Which header?**
- **Primary bottom-tab screen** (Home, Community, Messages / nanny Dashboard, Requests, Profile) →
  the brand tab header (`ParentTabHeader` / `NannyTabHeader`), rendered as an absolute overlay
  *after* the scroll view so content scrolls under the status bar.
- **Everything else** — secondary/detail screens *and* the section tabs (Services, Account) →
  `<StackHeader title subtitle? showBackButton? onBack? rightElement? />`. It's a large,
  left-aligned title (iOS large-title style) with an optional back chevron above it, in-flow at
  the top. `showBackButton={false}` for a section tab; pass `onBack` only when back isn't
  `router.back()`. Use `rightElement` for a single trailing control (avatar, "Mark all read").

**Padding & clearance tokens** (from `@mobile/theme`):

| Concern | Value |
|---|---|
| Horizontal content padding | `screenPadding` (24) everywhere |
| Top inset | Owned by the header — **never set `paddingTop: STATUS_BAR_HEIGHT` in a screen** |
| Bottom — parent floating-tab screens | `useFloatingNavClearance() + spacing.lg` (inline — it includes the live system-bar inset) |
| Bottom — nanny bottom-nav screens | `BOTTOM_NAV_HEIGHT + spacing.lg` |
| Bottom — plain stack screens (no nav bar) | `spacing['4xl']` (48) — never magic numbers (120/200/…) |
| Bottom — anything pinned to the bottom edge (sticky CTA footer, bottom sheet, composer) | `useBottomBarPadding(minimum)` inline — never `Platform.OS === 'ios' ? 36 : …` |

`ScreenContainer` runs with `useSafeArea={false}`: the header owns the top inset and the
clearance tokens own the bottom, so a top safe-area edge would double-pad. Only reach for
`useSafeArea`/`SafeAreaView` when there is no header (e.g. a bottom reply bar needing
`edges={['bottom']}`).

## Reuse-first component flow

Before writing a `View`/`Pressable` with styles, check `@mobile/components/ui`:

```
Building a…
  full-width CTA / action button   → <Button variant="primary|secondary|outline|text|destructive">
  white content container          → <Card>            (shadow + radius baked in)
  filter pill / tag                → <Chip active>
  icon in a colored circle         → <IconCircle>      (defaults to sage tint)
  screen wrapper                   → <ScreenContainer> (cream bg + StatusBar)
  screen title / detail header     → <StackHeader>     (large title; see Screen Layout & Chrome)
  primary-tab header               → <ParentTabHeader> / <NannyTabHeader>
  "Title + See all" in-content row → <SectionHeader>
  search field, avatar, badge,     → SearchBar / Avatar / Badge / Divider
  or divider
```

Only build a bespoke element when nothing above fits. When you do, mirror the existing recipe: `colors.surface` background, `borderRadius.lg`/`xl`, `...shadows.sm`, token spacing — exactly like the cards in `screens/*/styles/*.styles.ts`.

## Building a new screen

1. Wrap in `<ScreenContainer useSafeArea={false}>`, then a header — `StackHeader` for a
   secondary/detail/section screen, or the brand tab header for a primary tab (see
   **Screen Layout & Chrome**).
2. Put the `StyleSheet.create` block in a dedicated `screens/<area>/styles/<name>.styles.ts` file importing only from `@mobile/theme`.
3. Compose from `@mobile/components/ui` first; reach for raw views only for layout.
4. Use `gap`-based vertical rhythm; horizontal padding is `screenPadding`; the bottom uses the
   clearance token that matches the screen's nav (see the padding & clearance table).
5. One pink accent per screen; everything else blush, pink tile or peach. Let whitespace carry the design.

## Common mistakes

- Hardcoding a hex/font/shadow instead of a token — breaks the CLAUDE.md rules and drifts the palette.
- Inventing an off-palette color (a new gray, a brighter green) to fill a gap — pick the closest existing token instead.
- Rebuilding a Button/Card/Chip inline instead of importing it.
- Flat, sharp, high-contrast "Material" styling — this app is soft and warm.
- Leaving styles inline in the screen file instead of the `.styles.ts` sibling.
- Hand-rolling a container / `StatusBar` / back-header instead of `ScreenContainer` + a shared header — this is the #1 source of layout drift.
- Padding the bottom with a magic number or `spacing['3xl']` when the screen scrolls under a nav bar — use the clearance token for that nav (see the padding & clearance table).
- Judging a layout only at 390pt. Check 320pt wide and 360pt at 1.3× text: a Text in a row without `flexShrink`, a fixed `height` around text, or a value + stepper row that can't wrap all break there (see "Lay out for the narrowest phone" in `apps/mobile/CLAUDE.md`).
- Importing `Text`/`TextInput` from `react-native` — use `@mobile/components/ui/text` (capped font scaling; a guard test enforces it).

## Verify visually

After building UI, confirm it looks right using the **Visual Validation Workflow** in `apps/mobile/CLAUDE.md` (build → serve → Playwright screenshot at 390×844 → teardown). Check the result reads as warm/rounded/airy, not just that it compiles.
