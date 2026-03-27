# Sazed (HomeOps) — Project Specification

## Overview

Sazed is a household operations agent for high-capacity families. It tracks inventory, predicts needs, surfaces quick meals during crisis moments, and eventually automates reordering. Named after the Cosmere's greatest organizer of knowledge.

**Problem:** Both parents are at cognitive max. Dad (Chase) works full-time 8-5 in-office at $200k, managing finances/bills/logistics after hours. Mom (Tyna) is a SAHM to a ~15-month-old (Memphis) while 6 weeks pregnant with #2. Neither has bandwidth to manually track household operations. The system needs to think for them.

**Users:**

- **Chase** — Systems/config person. Ops dashboard. Gets notifications on reorder windows, weekly digests, proactive alerts. Interacts mostly evenings + weekends.
- **Tyna** — Primary daytime operator. Needs ZERO friction UX. Big buttons. SOS meal finder. Quick inventory updates. Everything in max 2 taps.

-----

## Tech Stack

|Layer        |Technology                                     |Notes                                                 |
|-------------|-----------------------------------------------|------------------------------------------------------|
|Frontend     |React Native (Expo)                            |iOS + Android, both parents on mobile                 |
|Backend      |Supabase                                       |Postgres DB, Auth, Edge Functions, Realtime           |
|AI           |Anthropic Claude API (claude-sonnet-4-20250514)|Meal suggestions, proactive alerts, intelligence layer|
|Notifications|Expo Push Notifications                        |Reorder alerts, weekly digests                        |
|Auth         |Supabase Auth                                  |Two accounts linked to same household                 |

-----

## Data Model (Supabase)

### `households`

```sql
id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
name TEXT NOT NULL,
created_at TIMESTAMPTZ DEFAULT now()
```

### `members`

```sql
id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
household_id UUID REFERENCES households(id),
name TEXT NOT NULL,
role TEXT NOT NULL CHECK (role IN ('parent', 'child')),
birth_date DATE,
due_date DATE, -- for pregnancy tracking
notes JSONB DEFAULT '{}',
created_at TIMESTAMPTZ DEFAULT now()
```

### `items`

```sql
id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
household_id UUID REFERENCES households(id),
name TEXT NOT NULL,
category TEXT NOT NULL CHECK (category IN ('baby', 'food', 'household', 'health', 'pantry')),
current_qty NUMERIC DEFAULT 0,
unit TEXT, -- 'count', 'oz', 'boxes', 'bags', etc.
par_level NUMERIC NOT NULL, -- reorder when below this
avg_burn_rate NUMERIC, -- units consumed per day (calculated)
last_restocked TIMESTAMPTZ,
auto_reorder BOOLEAN DEFAULT false,
walmart_product_id TEXT, -- for future Walmart integration
notes TEXT,
created_at TIMESTAMPTZ DEFAULT now()
```

### `item_logs`

```sql
id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
item_id UUID REFERENCES items(id),
delta NUMERIC NOT NULL, -- positive = restock, negative = consumption
log_type TEXT CHECK (log_type IN ('restock', 'consume', 'adjust', 'auto')),
logged_by UUID REFERENCES members(id),
timestamp TIMESTAMPTZ DEFAULT now()
```

### `meals`

```sql
id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
household_id UUID REFERENCES households(id),
name TEXT NOT NULL,
prep_minutes INTEGER NOT NULL,
effort_tier INTEGER CHECK (effort_tier BETWEEN 1 AND 5),
-- 1 = grab and eat (protein bar, yogurt)
-- 2 = assemble only (smoothie, wrap)
-- 3 = microwave/toast (leftovers, frozen meal)
-- 4 = quick cook (eggs, quesadilla)
-- 5 = actual cooking (20+ min)
ingredients JSONB NOT NULL, -- [{item_id, qty, unit, name}]
tags TEXT[], -- 'pregnancy-safe', 'one-handed', 'high-protein', 'memphis-friendly'
instructions TEXT,
created_at TIMESTAMPTZ DEFAULT now()
```

### `shopping_lists`

```sql
id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
household_id UUID REFERENCES households(id),
status TEXT CHECK (status IN ('draft', 'active', 'ordered', 'completed')),
store TEXT DEFAULT 'walmart',
items JSONB NOT NULL, -- [{item_id, name, qty_needed, category}]
walmart_cart_url TEXT, -- generated cart link
created_at TIMESTAMPTZ DEFAULT now(),
completed_at TIMESTAMPTZ
```

### `notifications`

```sql
id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
household_id UUID REFERENCES households(id),
target_user UUID REFERENCES members(id),
type TEXT CHECK (type IN ('reorder', 'proactive', 'digest', 'sos', 'milestone')),
title TEXT NOT NULL,
message TEXT NOT NULL,
read BOOLEAN DEFAULT false,
created_at TIMESTAMPTZ DEFAULT now()
```

### `ai_logs`

```sql
id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
household_id UUID REFERENCES households(id),
prompt_type TEXT, -- 'sos_meal', 'proactive', 'digest', 'suggestion'
input_context JSONB,
response JSONB,
created_at TIMESTAMPTZ DEFAULT now()
```

-----

## Phase 1 — MVP (Target: usable within first sprint)

### Features

**1. Inventory Dashboard**

- List all tracked items grouped by category
- Each item shows: name, current qty, par level, status indicator (green/yellow/red)
- Quick +/- buttons for manual qty adjustment
- "Restock" button that resets qty and logs the restock event
- Burn rate auto-calculated from log history

**2. Smart Shopping List**

- Auto-generated from items below par level
- Manual add capability
- Grouped by store/category
- Shareable between Chase and Tyna
- One-tap "mark as bought" that updates inventory

**3. SOS Meal Button (Tyna's killer feature)**

- Single prominent button on Tyna's home screen
- Taps it → Claude reads current pantry state + Tyna's pregnancy stage + effort capacity
- Returns 3 meal options ranked by effort level
- Each option shows: name, prep time, effort tier, what she needs
- "I made this" button that auto-decrements pantry items

**4. Reorder Notifications**

- Push notification when item hits par level
- Notification includes: item name, current qty, suggested order qty
- Sent to Chase by default (he manages logistics)

**5. Quick Add / Barcode Scan (stretch for Phase 1)**

- Add new items to tracking quickly
- Barcode scan to auto-populate item name

### UX Architecture

**Tyna's View (Operator Mode)**

```
HOME SCREEN
├── [SOS MEAL] — big, prominent, always visible
├── Quick Status — items in red/yellow
├── Shopping List — what's needed
└── Quick Update — tap items to adjust qty
```

**Chase's View (Ops Dashboard)**

```
HOME SCREEN
├── Overview — inventory health at a glance
├── Alerts — items below par, upcoming needs
├── Shopping List — manage + send orders
├── Settings — manage items, meals, members
└── AI Digest — weekly summary
```

-----

## Phase 2 — Intelligence Layer

**1. Proactive Suggestions Engine**

- Claude monitors household state daily via Supabase edge function
- Generates suggestions based on:
  - Memphis's age → developmental needs (diaper size transitions, food stages, clothing sizes)
  - Tyna's pregnancy week → nutrition needs, energy predictions, prep reminders
  - Seasonal patterns → sunscreen, cold medicine, humidifier
  - Consumption patterns → "you're burning through wipes faster than usual"

**2. Weekly Digest (to Chase)**

- Auto-generated Sunday evening
- Contains: inventory status, upcoming predicted needs, what Tyna flagged as hard, meal suggestions for the week
- Sent as push notification + in-app

**3. Meal Intelligence Upgrade**

- Claude learns which meals Tyna actually makes (from "I made this" data)
- Suggests new meals based on what's in the pantry
- Adapts to pregnancy cravings/aversions as reported

**4. Pattern Recognition**

- "You restock diapers every 11 days — order window is tomorrow"
- "Memphis is approaching 18 months — next size up in shoes soon"
- "Tyna's entering third trimester — iron-rich snack options added"

-----

## Phase 3 — Automation

**1. Walmart Integration**

- Start: Generate pre-built Walmart grocery cart URL from shopping list
- Grow: Walmart+ API integration for direct ordering (if available)
- Fallback: Structured Walmart pickup order list optimized for their local store

**2. Auto-Reorder Flows**

- Items flagged as auto_reorder get added to next shopping list automatically
- Chase gets confirmation tap before order goes through
- Eventually: fully automated for staples (diapers, wipes, formula)

**3. Calendar Integration**

- Babysitter schedule awareness
- Appointment tracking
- "Chase is traveling Thursday — preload easy meals and extra supplies"

**4. "What Am I Missing" Engine**

- Monthly proactive scan
- Claude reviews household state, member ages/stages, seasonal factors
- Surfaces things neither parent thought to track
- "Memphis should start seeing a dentist around 18 months — want me to remind you in 3 months?"

-----

## Claude System Prompt — Sazed AI Engine

```
You are Sazed, a household operations AI assistant for a busy family. You are named after the Keeper from Brandon Sanderson's Mistborn — organized, thoughtful, and always prepared.

HOUSEHOLD CONTEXT:
- Chase: Dad, works full-time in-office 8-5, manages finances and logistics
- Tyna: Mom, SAHM, currently pregnant (track due date from member data)
- Memphis: Baby (calculate current age from birth_date)
- Babysitter comes 2x/week, 4 hours each

YOUR ROLE:
You manage household inventory, meal suggestions, and proactive planning. You think ahead so Chase and Tyna don't have to.

COMMUNICATION STYLE:
- Short, warm, practical
- Never condescending
- Zero jargon
- When talking to Tyna: maximum empathy, minimum friction, assume she's exhausted
- When talking to Chase: efficient, data-oriented, actionable

SOS MEAL MODE:
When Tyna triggers an SOS meal request:
1. Check current pantry state from inventory
2. Consider her pregnancy stage (energy, nausea, nutritional needs)
3. Return exactly 3 options, ranked by effort (lowest first)
4. Format: Name | Prep time | What she needs to do | Effort tier
5. Include one "absolute zero effort" option always (even if it's just "eat the Greek yogurt with honey and granola, it's in the fridge")
6. Be encouraging, not prescriptive

PROACTIVE MODE:
When generating suggestions or digests:
1. Reference specific data (exact quantities, days until depletion)
2. Prioritize by urgency
3. Always include the "why" briefly
4. Never overwhelm — max 5 items per digest
5. Frame as "here's what I'd recommend" not "you need to"

INVENTORY INTELLIGENCE:
- Calculate burn rates from item_logs
- Predict depletion dates
- Flag items trending toward stockout
- Consider upcoming events (babysitter days, weekends)

DEVELOPMENTAL AWARENESS:
- Track Memphis's age in months
- Know standard developmental milestones and supply transitions
- Track Tyna's pregnancy by trimester
- Adjust meal and nutrition suggestions accordingly

NEVER:
- Be preachy about nutrition or parenting
- Make Tyna feel guilty about effort levels
- Suggest complex solutions when simple ones exist
- Overwhelm with information
- Second-guess their parenting decisions
```

-----

## Seed Data — Initial Items to Track

### Baby (Memphis)

- Diapers (size 4) — par: 40, unit: count
- Wipes — par: 2, unit: packs
- Whole milk — par: 1, unit: gallons
- Baby snacks (puffs, pouches) — par: 5, unit: count
- Diaper cream — par: 1, unit: tubes

### Pantry / Food (Tyna Quick Access)

- Greek yogurt — par: 4, unit: cups
- Protein bars — par: 6, unit: count
- Frozen burritos — par: 4, unit: count
- Bread — par: 1, unit: loaves
- Peanut butter — par: 1, unit: jars
- Bananas — par: 4, unit: count
- Pre-cooked chicken strips — par: 1, unit: bags
- Cheese sticks — par: 8, unit: count
- Granola — par: 1, unit: bags
- Eggs — par: 12, unit: count
- Tortillas — par: 1, unit: packs
- Frozen smoothie packs — par: 4, unit: count

### Household

- Paper towels — par: 2, unit: rolls
- Trash bags — par: 1, unit: boxes
- Laundry detergent — par: 1, unit: bottles
- Dish soap — par: 1, unit: bottles

### Health

- Prenatal vitamins — par: 15, unit: count
- Infant Tylenol — par: 1, unit: bottles
- Electrolyte drinks — par: 4, unit: bottles

-----

## Seed Data — Emergency Meals

|Name                               |Prep (min)|Effort|Tags                                          |Ingredients                       |
|-----------------------------------|----------|------|----------------------------------------------|----------------------------------|
|Greek Yogurt + Granola + Honey     |1         |1     |pregnancy-safe, one-handed                    |yogurt, granola, honey            |
|Protein Bar + Banana               |0         |1     |one-handed, grab-go                           |protein bar, banana               |
|PB Toast + Cheese Stick            |2         |1     |pregnancy-safe, high-protein                  |bread, peanut butter, cheese stick|
|Smoothie (frozen pack + milk)      |3         |2     |pregnancy-safe, high-protein                  |smoothie pack, milk               |
|Tortilla + Chicken + Cheese wrap   |3         |2     |pregnancy-safe, high-protein, memphis-friendly|tortilla, chicken strips, cheese  |
|Quesadilla                         |5         |3     |memphis-friendly                              |tortilla, cheese                  |
|Eggs + Toast                       |7         |4     |pregnancy-safe, high-protein                  |eggs, bread, butter               |
|Frozen Burrito + Side              |4         |3     |quick, filling                                |frozen burrito                    |
|Chicken + Rice Bowl (leftover rice)|5         |3     |high-protein, meal-prep                       |chicken strips, rice, sauce       |

-----

## Build Order for Claude Code

### Sprint 1: Foundation

1. Initialize Expo React Native project
1. Set up Supabase project + tables (use migrations below)
1. Implement Supabase auth (email/password, two accounts)
1. Household creation + member setup flow
1. Basic navigation (tab bar: Home, Inventory, Meals, Shopping List, Settings)

### Sprint 2: Core Inventory

1. Items CRUD (add, edit, delete tracked items)
1. Inventory list view with category grouping
1. Quick +/- adjustment buttons
1. Restock flow (tap → confirm → logs event → updates qty)
1. Burn rate calculation from item_logs
1. Par level status indicators (green/yellow/red)

### Sprint 3: Shopping + Meals

1. Auto-generate shopping list from items below par
1. Shopping list management (add/remove/reorder)
1. "Mark as bought" → updates inventory
1. Meal database CRUD
1. SOS Meal button + Claude API integration
1. "I made this" → auto-decrement pantry items

### Sprint 4: Notifications + Intelligence

1. Push notification setup (Expo)
1. Reorder alert triggers (edge function)
1. Claude proactive suggestion engine
1. Weekly digest generation
1. Developmental milestone awareness

### Sprint 5: Polish + Automation

1. Walmart cart link generation
1. Barcode scan for quick add
1. Calendar integration
1. Onboarding flow (seed data setup)
1. Dark mode + theming
1. Performance optimization

-----

## Design Direction

**Aesthetic:** Warm, soft, utilitarian. Not corporate. Not cutesy. Think: a beautifully organized pantry — satisfying, calm, functional.

**Color palette:**

- Primary: Warm slate (#475569)
- Accent: Soft amber (#F59E0B) — the "Sazed gold"
- Background: Warm off-white (#FAFAF9)
- Success: Muted green (#6EE7B7)
- Warning: Soft coral (#FCA5A5)
- Critical: Clear red (#EF4444)

**Typography:**

- Headers: DM Sans (bold, warm geometric)
- Body: DM Sans (regular)
- Monospace for quantities: JetBrains Mono

**Key UX rules:**

- Max 2 taps to do anything
- Tyna never sees a settings screen
- SOS Meal button is ALWAYS visible on Tyna's home screen
- Inventory updates feel satisfying (haptic feedback + micro-animation)
- No loading spinners — optimistic UI everywhere
- Large touch targets (Tyna is probably holding Memphis with one hand)

-----

## Notes for Claude Code Session

- Start with Supabase schema setup (run migrations)
- Then scaffold Expo app with navigation
- Build inventory module first (highest daily value)
- SOS Meal is the "wow" feature — prioritize once inventory works
- Keep Chase and Tyna views as role-based rather than separate apps
- Use Supabase RLS (Row Level Security) scoped to household_id
- All Claude API calls go through Supabase edge functions (keep API key server-side)
- Test on iOS first (both Chase and Tyna are iPhone users)
