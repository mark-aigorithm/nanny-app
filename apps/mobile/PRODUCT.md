# Product

<!-- impeccable:product-schema 1 -->

## Platform

adaptive

One shared brand design on both Android and iPhone (confirmed 2026-12-03). The app does not switch
design language per OS; "adaptive" is recorded so native conventions of both platforms (back
behaviour, safe areas, system sheets, haptics) are respected under that one look.

## Users

Mothers in Egypt (Cairo, Giza, Alexandria), a mix of working and stay-at-home mothers, with
children from babies to school age. They use the app to get trusted childcare when they need it,
and to stay connected with other mothers. A second audience, nannies, uses the same app with its
own flows (requests, shifts, care logs, earnings).

## Product Purpose

Mom's Hub is a hub for a mother's everyday life with kids: on-demand care from vetted nannies,
plus the community around it. Success is a mother who comes back for more than one thing: she
books care, buys a package, asks a question in the community, sells something on the marketplace,
or joins an event.

## Positioning

Not a nanny agency and not a group chat: one place where care and the mothers' community live
together. Care is ordered Uber-style: one request reaches every available nanny and the first to
accept takes it; the mother never browses or picks a nanny.

## Operating Context

- Booking: date, time and length, then broadcast to nannies, pay through Paymob once a nanny
  accepts, then follow the visit live (care log, chat, live video monitor).
- Prepaid care packages (hours bought ahead at a lower hourly rate).
- Community: Q&A posts, Marketplace listings and Events, all reviewed before they appear.
- Care Points (earned on completed bookings) and Refer a friend ("Give an hour, get two").
- Surveys, notifications, offers/campaigns with promo codes.
- Guests can browse before creating an account; booking needs an account and an ID on file.

## Capabilities and Constraints

- Expo / React Native app, English only today (no Arabic or RTL yet).
- Tabs for mothers: Home, Services, Activity, Account (floating pill nav).
- Must keep working on small phones (360×640 dp), at 1.3× font scale, and with both Android
  navigation modes (see "Rules from the UI sweep" in `apps/mobile/CLAUDE.md`).

## Brand Commitments

- Name: **Mom's Hub** (since 2026-12-01; internal ids stay `nanny-app`).
- Palette: brand pink `#F94573`, plum `#65123D`, yellow `#FFB410`, blush `#F7E8EB`. No green.
- Typeface: Manrope.
- Logo: heart mark + wordmark (`assets/splash-mark.png`, `assets/splash-wordmark.png`).

## Evidence on Hand

- No photography, illustrations or custom icon set exist yet; the app uses Ionicons.
- No real testimonials, ratings or user counts may be shown until real ones exist.
- The product owner finds the current UI generic and "AI-made", including the icons, and
  admires the Egyptian apps Breakfast and Rabbit for feeling human and branded.

## Product Principles

1. More than booking: every service should be discoverable from Home, each in plain words.
2. Trust before cleverness: a mother hands over her child; nothing may feel careless or fake.
3. Local and human: it should feel made in Egypt by people, for mothers, not like a template.
4. Fast for the busy mother: the main action is always one tap away.

## Accessibility & Inclusion

WCAG AA contrast; tap targets at least 44 dp; layouts survive 1.3× font scale and small phones.
