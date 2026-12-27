# Mobile App — CLAUDE.md

Expo React Native app for NannyApp. See root `.claude/CLAUDE.md` for architecture and shared conventions.

---

## Directory Structure

```
src/
├── screens/        # auth/, parent/, nanny/
├── components/     # NannyCard, BookingStatusBadge, MapView
├── hooks/          # useAuth, useNannies, useBookings
├── navigation/     # RootNavigator, ParentNavigator, NannyNavigator
├── store/          # authStore.ts (Zustand)
├── types/          # Central domain types (nanny, booking, etc.)
├── constants/      # Business constants (filters, OTP, booking)
├── mocks/          # Mock data + image URL constants
├── theme/          # Color tokens, typography, spacing, shadows
└── lib/            # firebase.ts, api.ts, queryClient.ts
```

---

## Core Patterns

- All API calls go through the Axios instance in `src/lib/api.ts` (auto-attaches JWT).
- All server state via **React Query** (TanStack) — no manual fetch/useEffect for data.
- UI state (auth, theme) via **Zustand**.
- No business logic in screens — delegate to hooks and services.
- Connectivity: `src/lib/network.ts` is the only importer of `expo-network`. `OfflineGate` (mounted
  once in `app/_layout.tsx`) covers the app with `screens/OfflineScreen` while the device is offline;
  `bindOnlineManager` keeps React Query's pause/resume in step. Never read `expo-network` elsewhere.
- The signed-out landing is `/(auth)/sign-in` (`SignInScreen`) — the phone door is its only
  full-size button; Google/Apple and the email door sit under it as logo tiles
  (`SocialAuthButtons layout="icons"` + `AuthIconButton`, labelled for screen readers and
  Maestro), "Create an account" is a line at the foot and "Skip for now" (guest) is top right.
  Forgot password lives only on the email door. The "Get Started" splash screen is gone. A screen
  returning to it (a cancelled registration, a finished social collision hand-off) uses
  `router.dismissTo('/(auth)/sign-in')`, not `push`/`replace`.
- The root gate (`app/index.tsx` → `hooks/useRootGate.ts`) **never signs anyone out**. A signed-in
  account with no row (`/auth/me` 404) is an unfinished sign-up: the draft is seeded from it
  (`lib/resumeSignUp.ts`) and role selection opens as "Finish setting up your account". Any other
  `/auth/me` error shows `CouldNotConnectScreen` (Retry / Sign out).
- The SMS sign-in and SMS-reset doors send through `useSendSignInCode`, which asks
  `POST /auth/phone-account` first so a number with no account is refused **before** an SMS is paid
  for. A failed check fails open (the code is sent; the after-confirm `checkAccount` still guards).
  Registration's "Your number" checks `POST /auth/availability` with the phone alone instead (a
  row-less stray isn't "taken"), then sends with plain `useSendPhoneOtp`.
- The registration wizard proves the phone **first**: Your number → About you → Secure your account
  (email code + password, one screen; phone sign-ups only) → location → (nanny: professional details
  → ID) → Finish. `lib/registrationSteps.ts` is the one source for that order, each screen's
  "STEP n OF m" label and progress bar (`RegistrationHeader`), and where Continue goes — never
  hardcode a count or a next route in a screen. Confirming the code signs in as the number, so every
  later step runs signed in and uploads its photos itself (`draft.*Upload`, re-uploaded only when
  the image changes); Finish only registers. Finish dismisses the wizard before the notification
  prompt. Terms/Privacy open `/(auth)/legal/[key]`, whose text operators edit in the console.
- Every user-facing exit (sign out, discard a sign-up, "Start again", delete account) goes through
  `clearLocalSession` (`lib/session.ts`) — push token, parked credential, draft, Google session,
  profile and query cache — so a new exit should too. Deleting: `useDiscardUnfinishedAccount` (bodiless `DELETE /auth/me`, row-less
  accounts only) vs `useDeleteAccount` (the real deletion, behind `useConfirmDeleteAccount`), which
  sends the explicit `{ confirm: 'delete-my-account' }` body only a real deletion carries. Device
  coverage: `e2e/flows/c17-delete-account.yaml`.

---

## Forms & Validation

**Forms must match the backend exactly on what is required vs optional.** The backend is the source of truth — if a field is optional in the backend's Zod schema / Prisma model, it must be optional in the mobile form (and vice versa). Never mark a field as required on the client if the backend accepts it as optional, and never allow submission of a form that omits a field the backend requires.

- Consume the shared Zod schemas from `@nanny-app/shared` for form validation wherever possible, so required/optional stays in sync automatically.
- When adding or changing a form, cross-check the corresponding backend route's request schema and Prisma model before deciding which fields are mandatory.
- Applies to every form: registration, profile editing, booking, reviews, support, etc.

---

## Theme System (`src/theme/`)

All visual constants are centralized in `src/theme/` and imported via `@mobile/theme`.

**Mandatory rules — enforce on every mobile file change:**

- **NEVER hardcode hex colors** in StyleSheet or inline styles — use `colors.xxx` tokens
- **NEVER hardcode font family strings** like `'Manrope_700Bold'` — use `fontFamily.xxx` or spread `...typeScale.xxx`
- **NEVER hand-write shadow properties** — use `...shadows.sm | md | lg` spreads
- Use `spacing.xxx` for margins, padding, and gaps where an exact token match exists
- Use `borderRadius.xxx` for corner radii where an exact token match exists
- The canonical background color is `colors.background` (the blush `#fdf2f6`). The palette is the Mom's Hub identity (pink `#f94573`, plum `#65123d`, yellow `#ffb410`, blush `#f7e8eb`); token names like `taupe`/`warmLight` predate it — see the comments in `colors.ts` for what each is now.
- **When improvising or filling in missing parts of a screen, ONLY use colors that already exist in `colors.ts`.** Do not invent new color values or add ad-hoc rgba/hex literals to work around a missing token. If no existing token fits, pick the closest one — do not create a new token without explicit instruction.

**Theme files:**
| File | Exports |
|---|---|
| `colors.ts` | `colors` — semantic color tokens (`primary`, `background`, `textPrimary`, etc.) |
| `typography.ts` | `fontFamily` — weight map; `typeScale` — pre-composed `TextStyle` presets |
| `spacing.ts` | `spacing` — scale (xxs→4xl); `screenPadding` — standard horizontal padding (24) |
| `borders.ts` | `borderRadius` — scale (sm→full) |
| `shadows.ts` | `shadows` — elevation presets as `ViewStyle` |
| `motion.ts` | `motion` — durations, press scale, spring configs, list stagger |
| `layout.ts` | `STATUS_BAR_HEIGHT`, `HEADER_HEIGHT`, `BOTTOM_NAV_HEIGHT` (nanny in-flow bar), `FLOATING_NAV_HEIGHT` (parent floating pill, above the bottom inset), and `PARENT_TAB_CONTENT_TOP(_WITH_SEARCH)` |
| `index.ts` | Barrel re-export of all above |

---

## Reusable UI Components (`src/components/ui/`)

Before creating any new visual pattern, check if an existing component covers it:

| Component | Use for |
|---|---|
| `Button` | All CTA buttons (primary, secondary, outline, text, destructive) |
| `TextInputField` | Form inputs with label, error, password toggle |
| `Card` | White card container with shadow |
| `Chip` | Filter pills / tag chips (active/inactive) |
| `StackHeader` | **Standard** large left-aligned title header for secondary/detail/section screens (back chevron, `subtitle`, `rightElement`) |
| `Header` | Legacy centered-title header — prefer `StackHeader` for new screens |
| `SearchBar` | Search input bars |
| `Avatar` | Circular profile images |
| `Badge` | Notification dots / count badges |
| `IconCircle` | Icon inside a colored circle |
| `SectionHeader` | "Title + See all" section headers |
| `ScreenContainer` | SafeAreaView + background + StatusBar wrapper |
| `Divider` | Horizontal line with optional "or" text |
| `Stepper` | −/+ numeric stepper (supports `formatValue`) |
| `CollapsibleCard` | Card with an expanding body and a header summary |
| `PulseRings` | Expanding sonar rings for "searching" states |
| `PressableScale` | Drop-in `Pressable` with the standard press feedback (soft scale + optional `haptic`) — use for every tappable card/tile/button |
| `FadeInView` | One-time fade-and-rise entrance for list items and sections (`index` staggers) |
| `SlideUpSheet` | A bottom sheet's scrim + panel inside a Modal with `animationType="none"`: the scrim fades, the panel slides, in and out (`closing` → `onClosed`). Never use a Modal's own `slide` for a sheet — it drags the dark backdrop down with it |
| `KeyboardAvoidingView` | The only keyboard avoider — `behavior="padding"` on both platforms (see Screen Layout) |

- Only create new UI components if no existing one covers the use case
- Import from `@mobile/components/ui`

### Motion

- Motion is **calm and subtle**: timings, springs and the press scale come from `motion` in
  `@mobile/theme` — never hardcode a duration. Use core `Animated` with `useNativeDriver: true`;
  Reanimated is not installed, and `LayoutAnimation` is unsafe on the New Architecture.
- Every animation honours the OS Reduce Motion setting via `useReducedMotion()`
  (`PressableScale`, `FadeInView`, the parent tab transitions and tab bar already do).
- The launch intro is `SplashIntro` (mounted last in `app/_layout.tsx`): it opens exactly where the
  native splash ends (`assets/splash-mark.png`, 200dp, centred), then brings in
  `splash-wordmark.png`. Change the splash image or size and the intro must change with it; its
  timings are `motion.splash`.
- Haptics only through `@mobile/lib/haptics` (`hapticTap` for actions, `hapticSelect` for
  tabs/segments/chips) — usually via `PressableScale`'s `haptic` prop.
- The parent tab screens are sibling `Tabs.Screen`s in `app/(parent)/(tabs)/`:
  switching between them has **no scene animation** (`animation: 'none'`): the navigator's
  native-driven fade could be left at "hidden" by an interrupted switch, blanking the focused
  tab, so don't add one back. The floating
  `BottomNav` is mounted once by `ParentTabBar` (the Tabs `tabBar`). **Never render `<BottomNav>`
  in a screen** — a screen that should carry the bar goes in `(tabs)/` and in `ROUTE_TO_TAB`
  (`components/ParentTabBar.tsx`).

### Parent navigation

`app/(parent)/_layout.tsx` is a **Stack over the `(tabs)` group** (`anchor: '(tabs)'`). Every
detail screen and flow (`book/`, `packages/`, `chat/`, `nanny/`, rewards, post-detail…) is a stack
screen pushed over the tab it was opened from, so header back, `router.back()` and Android's back
button all return there — no `returnTo` params. Two rules keep it that way, because breaking
either fails silently:

- **Stack screen → a tab:** `router.back()`, or `router.dismissTo('/(parent)/(tabs)/<tab>')`.
  Never `push`/`replace`/`navigate` to a tab href from a stack screen — it stacks a second copy of
  the tabs.
- **Tab → tab:** `push`/`navigate`. `dismissTo` between tabs does nothing.
- Code that can't know which side it's on (notification taps) uses `goToParentTab`
  (`lib/parentNav.ts`).
- A link to a package or a promo code — a campaign banner, an announcement push, an inbox
  announcement card — opens through `openPromoLink` (`lib/openPromoLink.ts`). A promo code is
  handed to the booking flow in `pendingPromoStore` and **applied** on the review step
  (`BookingStep1Screen`) once the price breakdown exists; a refused code shows the usual inline
  error and the request goes ahead without it. Home clears a stale pending code on focus.
- The end of a flow (booking confirmation, payment results) leaves with
  `dismissTo('/(parent)/(tabs)/home')`, and turns off `gestureEnabled` plus takes over Android back
  (`useHardwareBack`), so back never walks into a submitted request or a paid checkout.
- Typed routes only know the full path (`/(parent)/(tabs)/home`); after moving a route, run
  `expo start` once to regenerate `.expo/types` before `tsc`.

---

## Screen Style Files (`screens/*/styles/`)

Every screen's `StyleSheet.create` block lives in a **dedicated style file**, not in the screen file itself:

- Auth screens: `src/screens/auth/styles/[screen-name].styles.ts`
- Parent screens: `src/screens/parent/styles/[screen-name].styles.ts`
- File naming: `[screen-name].styles.ts` (kebab-case, matching the screen file)
- Each style file imports only from `@mobile/theme` — no hardcoded values
- The screen file imports: `import { styles } from './styles/[screen-name].styles';`
- Screen files only retain theme imports that are used **directly in JSX** (e.g. icon `color` props)

---

## Screen Layout & Chrome

Every screen shares one scaffold so layouts don't drift. The full rationale + visual guidance is
in the `nanny-app-mobile-design` skill; the mandatory rules are:

- **Wrap every screen in `<ScreenContainer useSafeArea={false}>`** — it owns the background +
  translucent `StatusBar`. Never hand-roll a `<View style={{flex:1, backgroundColor}}>` root or a
  screen-level `<StatusBar>`.
- **Use a shared header, never a hand-rolled one:**
  - Primary bottom-tab screens → `ParentTabHeader` / `NannyTabHeader` (absolute overlay).
  - Every other screen (secondary/detail + the Services/Account section tabs) →
    `StackHeader` (large left-aligned title; `showBackButton={false}` for a section tab).
- **The header owns the top inset** — never set `paddingTop: STATUS_BAR_HEIGHT`/`HEADER_HEIGHT` on
  a screen's scroll content.
- **Horizontal content padding is `screenPadding` (24)** on every screen.
- **Bottom clearance uses a token, never a magic number:** parent floating-tab screens
  `useFloatingNavClearance() + spacing.lg`; nanny bottom-nav screens `BOTTOM_NAV_HEIGHT + spacing.lg`;
  plain stack screens (no nav bar) `spacing['4xl']`.
- **Never guess the system's bottom bar.** The app is edge-to-edge, so Android's 3-button bar /
  gesture handle and the iPhone home indicator draw over it, and their height changes with the
  device and the user's navigation setting (0 when hidden). Anything pinned to the bottom edge — a
  sticky CTA footer, a bottom sheet, a composer — pads with `useBottomBarPadding(minimum)` from
  `hooks/useBottomInset.ts`, applied inline; never `Platform.OS === 'ios' ? 36 : …`.
- **The top inset is `STATUS_BAR_HEIGHT`** — the device's real value at launch (notch, Dynamic
  Island, punch-hole), not a per-platform constant. A screen whose content scrolls without a
  header starts its ScrollView below it, so nothing runs under the clock.
- **Lay out for the narrowest phone, not the 390pt design canvas.** Every screen must fit at
  **320pt wide** and at **360pt with 1.3× text** — common Android sizes, and where the device
  testers found overflow. In practice:
  - Text sharing a row with anything else gets `flexShrink: 1` (or `flex: 1`); amounts stay on one
    line and the other side shrinks.
  - Containers around text use `minHeight`/`minWidth`, not fixed `height`/`width`.
  - A value with a control beside it (a stepper, a button) sits in a `flexWrap: 'wrap'` row, so the
    control drops underneath when both don't fit — never estimate widths in code.
  - A label in a fixed-width tile spreads `wordSafeLabelProps(label)` so a long single word
    shrinks instead of splitting ("Notificati / ons").
  - A screen whose content can outgrow a short phone scrolls; it never squashes.
- **Inputs near the bottom avoid the keyboard through `KeyboardAvoidingView` from
  `@mobile/components/ui`.** Edge-to-edge Android doesn't shrink the window for the keyboard, so
  the old `behavior={Platform.OS === 'ios' ? 'padding' : undefined}` left comment boxes, chat
  composers and form fields under it. A composer pinned under the keyboard drops its
  `useBottomBarPadding` while `useKeyboardVisible()` is true (the keyboard covers the system bar).
- **Floating things above the parent tab bar use `useFloatingNavClearance()`**, which reads the
  bar's measured height (it grows with the OS font size), never a constant.
- **Text comes only from `@mobile/components/ui/text`** (`Text`, `TextInput`, `AnimatedText`),
  which caps OS font scaling at `MAX_FONT_SCALE` (1.3). React 19 ignores `defaultProps`, so the cap
  can't be set on React Native's own components. `src/__tests__/layout-guards.test.ts` fails on a
  raw `Text`/`TextInput` import from `react-native`, on a `Platform.OS` guess at system-bar space,
  on `StatusBar.currentHeight` outside the theme, and on a `KeyboardAvoidingView` imported from
  `react-native`.

### Rules from the UI sweep

The UI sweep (`pnpm --filter @nanny-app/mobile e2e:ui-sweep`, see `e2e/README.md` "UI sweep")
screenshots every screen at 360×640dp and S25 size, font 1.0 and 1.3, 3-button and gesture nav.
Its first run (Oct 2026) found the same few classes of bug on screen after screen; each rule below
closes one class. Maestro's E2E can't catch them, because covered or clipped text still counts as
visible.

- **Nothing the user needs may sit under the system bar, a sticky footer or a tab bar.**
  - A screen with a sticky footer or pinned CTA is a ScrollView. Its content's bottom padding is the
    footer's *measured* height (`onLayout`), never a constant.
  - The last item of every scroll view clears the system bar plus whatever tab bar is showing. The
    nanny tab bar grows with font scale and the gesture inset just like the parent's floating bar,
    so pad by its measured height, not `BOTTOM_NAV_HEIGHT`.
  - Full-screen pages that look fixed (sign-in, notification prompt, "You're booked.", offline)
    still scroll, so a small phone at 1.3× can reach the last button.
- **Never push the primary action down with spacer whitespace.** No fixed-height or `flex: 1`
  spacers above a CTA or form. Spacing comes from tokens and collapses before the action leaves the
  screen.
- **Every input stays usable with the keyboard open.** That covers forms, bottom sheets, dialogs and
  WebViews (the Paymob checkout).
  - The focused field *and* its submit button can be scrolled above the keyboard: a ScrollView
    inside the shared `KeyboardAvoidingView`.
  - A sticky footer drops its system-bar padding while `useKeyboardVisible()` is true, and gives
    the padding back when the keyboard hides, so no grey band is left behind.
  - A dropdown or suggestion list stays above the sticky footer, and a tap outside it closes it.
  - Numeric codes (PIN, OTP) use `keyboardType="number-pad"`.
- **Sheets and dialogs fit the window.** Their maximum height is the window minus the status-bar
  inset, their body scrolls, and their action buttons stay visible, also with the keyboard up.
- **Headers own the status-bar area.**
  - Every screen paints an opaque header behind the clock, so scrolled content never shows above
    the header or runs under the status bar. Help and the nanny Profile tab got this wrong.
  - A sticky header shows a hairline divider once content scrolls under it.
  - Every pushed screen uses `StackHeader`. Its title matches the label that opened it ("Account
    details" opens "Account details", not "Profile"). It has one exit control.
  - A multi-step flow keeps one header and one title on every step.
- **Text that carries meaning never truncates; it wraps.** Times and time ranges, amounts, names,
  notification titles and rejection reasons get 2+ lines at 1.3×. When a row must give, the
  decorative side (a pill, a timestamp, the price chip) shrinks or drops to its own line.
- **Keep units on one line:** currency + amount, a phone number (`+20 110…`), a person's full name,
  a date ("Tue, Oct 13"), a time range. Join them with non-breaking spaces (` `) in the shared
  formatter, so nothing breaks mid-unit ("10/13/202" / "6", "−EGP" / "120.00").
- **One formatter per kind of value.** Dates, times, phone numbers and countdowns each go through a
  single helper. A countdown carries units ("15 min left"); never a bare `15:28`, which reads as a
  clock time.
- **An enabled button never looks disabled.** A primary CTA uses a full-strength pink fill. The
  pale look is reserved for `disabled`, which also sets `accessibilityState={{ disabled: true }}`.
  - The shared `Button` does this through tokens. The big CTA (`size="md"` primary) is the exact
    brand pink `colors.brandAction` with a 19-bold label: white on it is 3.4:1, which WCAG accepts
    only for large text (≥18.66px bold), so never put a smaller label on it. Everything smaller —
    a `sm` primary, a selected chip or pill, a badge, a sent bubble — uses the deep pink
    `colors.primaryAction` (white 5.2:1). Disabled is `colors.actionDisabled` / `onActionDisabled`.
    A hand-rolled CTA should use `<Button>` or these tokens.
  - One accent, the deep pink `colors.primaryDark` (5.2:1 on white, 4.7:1 on the blush page):
    text links, icons, spinners, selected borders, radio dots, progress bars, switch tracks.
    Headings and body text are plum (`textPrimary` and friends). The brand pink `colors.primary`
    is 3.4:1 with white and too light for small text, so outside `brandAction` it is kept for pure
    decoration: the blurred background blobs and the pink→deep gradients. `colors.primaryMuted`
    stays the soft tint. `layout-guards.test.ts` enforces it.
- **Tap targets are at least 44dp,** text links included (Edit, Delete, Never mind): use
  `minHeight`/`hitSlop`. Icon-only buttons get an `accessibilityLabel`.
- **Badges sit on the icon's corner,** outside its shape, at every font scale.
- **A scroll view whose content can shrink while she is scrolled down uses `useClampedScroll`.**
  Android keeps the stale offset, so a list that empties (a booking leaving a filter, a banner
  going away) shows blank space with its header and chips out of reach.
- **A state change never changes a border width on a clipping view.** On Android a rounded
  `overflow: 'hidden'` view whose border width changed on a re-render drew blank (the announcement
  card went empty once read). Keep the width fixed and switch the colour.
- **Copy matches the screen.**
  - No total before the inputs that make it are chosen.
  - A request has one status name and one colour on Home, Activity and notifications. Success
    (the yellow tint with plum text) is for confirmed states only.
  - Copy that points at a control ("drag the pin") appears only when that control is rendered.
  - An empty state that asks the user to do something includes the button to do it.
  - A summary or review step repeats every choice made earlier, including the address.
- **After building a feature or changing a layout, run the sweep for it** with the `ui-sweep` skill
  (`.claude/skills/ui-sweep/`), which covers adding a sweep flow for new screens; at the least, the worst cell:
  `node e2e/ui-sweep.mjs --paymob=fake --cells=small-1.3-3btn --flows=sNN`. Look at the shots,
  keyboard ones included, before calling the change done.

---

## Central Types (`src/types/`)

All shared domain types live in `src/types/`, organized by domain file:

| File | Exports |
|---|---|
| `nanny.ts` | `NannyBase`, `NannyData`, `NannyCardData`, `NannyResult`, `NannyPreview`, `FavouriteNanny`, `NannyProfile`, `NannyReview`, `NannyBookingSummary` |
| `booking.ts` | `BookingTabKey`, `UpcomingBooking`, `PastBooking`, `BookingConfirmation` |
| `community.ts` | `PostTag`, `CommunityTab`, `PostAuthor`, `BasePost`, `AdvicePost`, `MarketplacePost`, `EventPost`, `Post` |
| `events.ts` | `Attendee`, `EventData` |
| `marketplace.ts` | `ProductItem` |
| `messages.ts` | `Conversation`, `ChatMessage` |
| `notifications.ts` | `NotificationType`, `AppNotification` |
| `care.ts` | `ActivityItem`, `QuickEntry`, `LogEntry`, `LiveActivityItem`, `ChildInfo` |
| `profile.ts` | `SettingsItem`, `UserProfile` |
| `dashboard.ts` | `PromoCard`, `QuickAction` |
| `registration.ts` | `Role`, `Child`, `SocialProvider`, `AuthProvider` |
| `search.ts` | `FilterChipData`, `SortOption` |
| `support.ts` | `FaqItem` |
| `index.ts` | Barrel re-export of all above |

**Mandatory rules:**

- **NEVER define shared types inline in screen files** — import from `@mobile/types`
- Component-local prop types (e.g. `{ nanny: NannyData; onPress: () => void }`) stay in their component file
- Screen-specific filter pill/chip unions stay local to the screen
- Use `import type` for type-only imports
- **No `any`** — if a type is unknown, define it properly in `types/`

---

## Constants (`src/constants/`)

Business constants, configuration values, and reusable filter definitions live in `src/constants/`:

| File | Exports |
|---|---|
| `registration.ts` | `AGE_OPTIONS`, `PREFERENCE_OPTIONS` |
| `otp.ts` | `OTP_LENGTH`, `RESEND_SECONDS` |
| `filters.ts` | `HOME_FILTER_TABS`, `FilterTab`, `SORT_OPTIONS`, `INITIAL_SEARCH_FILTERS` |
| `community.ts` | `TAGS` |
| `index.ts` | Barrel re-export of all above |

- Import via `@mobile/constants`
- Screen-specific filter chip arrays stay local to the screen

---

## Mock Data (`src/mocks/`)

All placeholder/mock data lives in `src/mocks/`, organized by domain:

| File | Exports |
|---|---|
| `images.ts` | All image URL constants (Figma CDN placeholders) |
| `nannies.ts` | `MOCK_NANNIES_HOME`, `MOCK_NANNIES_SEARCH`, `MOCK_NANNIES_RESULTS`, `MOCK_NANNY_BOOKING` |
| `nanny-profile.ts` | `MOCK_NANNY_PROFILE` |
| `bookings.ts` | `MOCK_BOOKING`, `MOCK_UPCOMING_BOOKINGS`, `MOCK_PAST_BOOKINGS` |
| `community.ts` | `MOCK_POSTS` |
| `events.ts` | `MOCK_EVENTS` |
| `marketplace.ts` | `MOCK_PRODUCTS` |
| `messages.ts` | `MOCK_CONVERSATIONS`, `MOCK_MESSAGES` |
| `notifications.ts` | `MOCK_NOTIFICATIONS` |
| `care.ts` | `MOCK_CHILD`, `QUICK_ENTRIES`, `MOCK_LOG_ENTRIES`, `TODAY_ACTIVITIES`, `YESTERDAY_ACTIVITIES`, `MOCK_ACTIVITIES_LIVE` |
| `profile.ts` | `MOCK_PROFILE` |
| `reviews.ts` | `MOCK_REVIEWS` |
| `index.ts` | Barrel re-export of all above |

**Mandatory rules:**

- **NEVER define mock data inline in screen files** — import from `@mobile/mocks`
- **NEVER define image URL constants in screen files** — import from `@mobile/mocks/images`
- Each mock file imports types from `@mobile/types` and images from `@mobile/mocks/images`
- Import via `@mobile/mocks` or `@mobile/mocks/images`

---

## Environment Variables (via `app.config.ts` + Expo Constants)

| Variable | Description |
|---|---|
| `API_BASE_URL` | Backend API base URL |
| `GOOGLE_MAPS_API_KEY` | Android Google Maps key — baked in at prebuild (see Known Gotchas) |
| `GOOGLE_PLACES_API_KEY` | Places / Geocoding key; falls back to the Maps key |
| `FIREBASE_AUTH_EMULATOR_HOST` | E2E only — points native Auth at the local emulator |
| `FIREBASE_STORAGE_EMULATOR_HOST` | E2E only — points native Storage at the local emulator |
| `FIREBASE_APP_VERIFICATION_DISABLED_FOR_TESTING` | Live E2E only (`e2e:metro:live`) — `'true'` skips phone-auth app verification, honoured by Firebase only for console test numbers |
| `PAYMOB_CHECKOUT_ORIGIN` | E2E only — points the checkout WebView at the Paymob fake |

**No Firebase client credentials are configured here.** Auth, Storage and
Messaging are all `@react-native-firebase` modules and auto-initialize from
`google-services.json` / `GoogleService-Info.plist`. The Firebase JS SDK is not
a dependency of this app — see the note in `src/lib/storage.ts` for why mixing
the two SDKs broke every image upload.

---

## Testing

- React Native Testing Library for components and hooks.
- Test files live at `src/**/__tests__/*.test.tsx`.
- Coverage threshold: 80% (enforced in CI).

**End-to-end on a device**: Maestro drives the real app on an Android emulator against the local
test stack — `pnpm test:e2e:mobile`. Flows live in `e2e/flows`; everything about running them, and
the several non-obvious things that make one pass, is in [e2e/README.md](e2e/README.md).

`testID`s are for those flows and follow `testID="<screen>.<element>"`. Add one **only** where a
flow cannot select the control by what a person sees — an unlabelled icon button, a label that
repeats on the screen, a caption carrying a live price. Check for an `accessibilityLabel` first:
Maestro matches those as text, so a properly labelled control needs no test-only prop.

---

## Known Gotchas

**Expo managed workflow limitations**
Some native modules (e.g., react-native-maps with Google Maps on Android) require config plugins. Test early on a real device, not just Expo Go.

**Maps need a key baked into the build**
`GOOGLE_MAPS_API_KEY` is written into the Android manifest at *prebuild* time, so a build made
without it has no key and cannot be given one later. `react-native-maps` used to throw a native
`RuntimeException` the instant a `MapView` was constructed without one, taking the whole screen
down — the booking flow's "Where" step and the registration location picker both died on arrival.
`isMapAvailable()` in `src/lib/maps.ts` now guards both: without a key they render without the map
and stay usable (an address can still be set by search or from the device). Set the variable and
re-prebuild to get the maps back; iOS is unaffected, as it renders Apple Maps and needs no key.

**pnpm + React Native**
Metro bundler does not understand pnpm's symlink structure by default. You may need `resolver.nodeModulesPaths` or `unstable_enablePackageExports` in `metro.config.js`.

**Google and Apple sign-in**
- Google Sign-In only works on builds signed with a key whose SHA-1 is registered on the
  Firebase Android app. The debug keystore (`android/app/debug.keystore`) and the release key
  are both registered; a new signing key needs its SHA-1 added, then google-services.json
  re-downloaded.
- `extra.googleWebClientId` is read from google-services.json at config time — never hardcode it.
- Apple is iOS-only (`lib/socialAuth.ts` `isAppleSignInAvailable`).
- Under the Auth emulator, "Continue with Google" opens an E2E-only picker instead of Google's
  sheet (`E2eGooglePickerHost`); see e2e/README.md.
- `pendingLinkStore` links whatever it holds on the next successful sign-in, so only a real
  collision may put a credential there. Never persist it.

---

## Visual Validation Workflow

When asked to validate a component visually, follow these steps in order:

**Step 1 — Build**
`COMPONENT=<path/to/Component.tsx> npm run preview:web`
Wait for exit code 0. Output lands in `dist/preview/`.

**Step 2 — Serve**
`npx serve dist/preview --listen 3100 --no-clipboard`
Run in background. Port is 3100.

**Step 3 — Screenshot via Playwright MCP**
Call these tools in sequence — do not write a script:
1. `browser_navigate` → `http://localhost:3100`
2. `browser_wait_for` → selector `#root > *`, timeout 10000ms
3. `browser_screenshot` → save to `screenshots/<ComponentName>.png`

**Step 4 — Tear down**
Kill the serve process from Step 2.

### Previewing data-driven screens
Most screens need React Query data (and route params) to render anything but a
spinner. `src/__preview__/` holds thin wrappers that seed a `QueryClient` with
realistic fixtures and set `globalThis.__PREVIEW_PARAMS__` (read by the
`expo-router` web stub), then render the real screen. Point `COMPONENT` at one
of those wrappers rather than at the screen itself.

`vite.preview.config.ts` stubs the modules that can't run in a browser —
`expo-constants`, `@mobile/lib/firebase` (initialises at import and throws
without credentials), plus the existing expo stubs. Add an alias there when a
new screen pulls in another native-only module.

Fonts fall back to the browser default in previews (the app asks for
`Manrope_700Bold`, which isn't a web family). Judge layout, colour and spacing
from previews — not typeface.

### Rules
- Never use a standalone Playwright script — always call MCP tools directly
- Never screenshot before `#root > *` is visible
- Always tear down the server after capturing
- If the build fails, stop and report — do not attempt to screenshot

### Viewport
390x844 (iPhone 14). Set in `.mcp/playwright.json` — do not override.

### Output
`screenshots/<ComponentName>.png` — this is passed to the visual diff step.
