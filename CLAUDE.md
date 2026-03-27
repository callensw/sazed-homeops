## What is Sazed?

Sazed is a household operations agent — a mobile app that tracks inventory, predicts needs, surfaces quick meals during crisis moments, and automates reordering for a busy family. Named after the Keeper from Mistborn.

## Who are the users?

- **Chase** (ops view): Works full-time, manages logistics/finances. Sees the ops dashboard with burn rates, alerts, system config. Interacts evenings + weekends.
- **Tyna** (operator view): Stay-at-home mom to a ~15-month-old, currently pregnant. Needs ZERO friction UX. Big buttons. SOS meal finder. Max 2 taps for anything. Probably holding a baby with one hand.

## Tech Stack

- **Frontend**: React Native with Expo
- **Backend**: Supabase (Postgres, Auth, Edge Functions, Realtime)
- **AI**: Anthropic Claude API (claude-sonnet-4-20250514) via Supabase Edge Functions
- **Notifications**: Expo Push Notifications

## Project Files (Already Created)

These files contain the complete architecture. Read them before building:

1. `sazed-project-spec.md` — Full project spec with phases, UX architecture, design direction
1. `supabase-migration.sql` — Complete database schema with RLS, triggers, views, helper functions
1. `supabase-seed.sql` — Initial data (household, members, categories, items, meals)
1. `supabase-edge-function-sazed-ai.ts` — Main AI edge function (SOS meals, proactive, digest)
1. `supabase-edge-function-sazed-cron.ts` — Scheduled tasks (daily proactive + weekly digest)
1. `types-sazed.ts` — Full TypeScript type definitions
1. `lib-supabase.ts` — Supabase client with all data operations

## Build Order

### Phase 1: Foundation

1. `npx create-expo-app sazed --template blank-typescript`
1. Install deps: `@supabase/supabase-js`, `@react-navigation/native`, `@react-navigation/bottom-tabs`, `expo-haptics`, `expo-notifications`
1. Set up Supabase project, run migration SQL, run seed SQL
1. Deploy edge functions: `sazed-ai` and `sazed-cron`
1. Set env vars: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`
1. Set Supabase edge function secrets: `ANTHROPIC_API_KEY`
1. Implement auth flow (sign in / sign up)
1. Build tab navigation based on user's `view_mode`

### Phase 2: Core Inventory

1. Inventory list screen grouped by category with status colors
1. Quick +/- buttons with haptic feedback
1. Restock flow
1. Pull-to-refresh with realtime subscription

### Phase 3: SOS Meals + Shopping

1. SOS Meal button (huge, prominent, Tyna's home screen)
1. Calls `sazed-ai` edge function → displays 3 options
1. "I made this" → decrements pantry via `markMealMade()`
1. Shopping list auto-generation from items below par
1. Shared shopping list with realtime check-off
1. Complete shopping → auto-restock inventory

### Phase 4: Notifications + Intelligence

1. Expo push notification setup
1. Reorder alerts (already triggered by DB trigger)
1. Wire up `sazed-cron` for daily proactive checks
1. Weekly digest rendering
1. Notification center in-app

## Design System

```
Colors:
  primary:    #475569 (warm slate)
  accent:     #F59E0B (Sazed gold)
  background: #FAFAF9 (warm off-white)
  success:    #6EE7B7 (muted green)
  warning:    #FCA5A5 (soft coral)
  critical:   #EF4444 (clear red)

Typography:
  Headers: DM Sans Bold
  Body: DM Sans Regular
  Mono: JetBrains Mono (quantities)

UX Rules:
  - Max 2 taps to do anything
  - Large touch targets (56px+ for primary actions)
  - Optimistic UI (no loading spinners)
  - Haptic feedback on inventory adjustments
  - Tyna never sees settings
  - SOS Meal button is ALWAYS visible on operator home screen
```

## Key Architecture Decisions

- **Two views, one app**: `view_mode` on the member determines which screens/tabs appear. Not separate apps.
- **AI stays server-side**: All Claude API calls go through Supabase Edge Functions. API key never hits the client.
- **Triggers do the work**: DB triggers calculate burn rates, update depletion dates, and generate reorder notifications. App just reads.
- **Realtime for sync**: Chase and Tyna see changes in real-time via Supabase realtime subscriptions (inventory, shopping lists, notifications).
- **Meal-inventory link**: When Tyna taps "I made this" on a meal, ingredients auto-decrement from inventory. No manual tracking.

## Important Context

- Memphis's birth_date in seed data is 2024-12-27 (adjust if needed)
- Tyna's approximate due date is late 2026 (first trimester currently)
- They're in Central time (America/Chicago)
- Walmart is their primary store
- Babysitter comes 2x/week, 4 hours each
- Chase is also building businesses on the side (limited time)
- This app needs to REDUCE cognitive load, not add to it
