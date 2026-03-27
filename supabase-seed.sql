-- ============================================================================
-- SAZED (HomeOps) — Seed Data (sazed_ prefixed tables)
-- ============================================================================

DO $$
DECLARE
  v_household_id UUID;
  v_chase_id UUID;
  v_tyna_id UUID;
  v_memphis_id UUID;
  v_cat_baby UUID;
  v_cat_pantry UUID;
  v_cat_household UUID;
  v_cat_health UUID;
  v_cat_fridge UUID;
  v_cat_frozen UUID;
  v_yogurt UUID;
  v_granola UUID;
  v_protein_bars UUID;
  v_bananas UUID;
  v_bread UUID;
  v_peanut_butter UUID;
  v_cheese_sticks UUID;
  v_chicken_strips UUID;
  v_tortillas UUID;
  v_eggs UUID;
  v_frozen_burritos UUID;
  v_smoothie_packs UUID;
  v_milk UUID;
BEGIN

INSERT INTO sazed_households (name, timezone)
VALUES ('The Wallaces', 'America/Chicago')
RETURNING id INTO v_household_id;

INSERT INTO sazed_members (household_id, name, role, view_mode, birth_date, avatar_emoji)
VALUES (v_household_id, 'Chase', 'parent', 'ops', NULL, '🧔')
RETURNING id INTO v_chase_id;

INSERT INTO sazed_members (household_id, name, role, view_mode, due_date, avatar_emoji, notes)
VALUES (v_household_id, 'Tyna', 'parent', 'operator', NULL, '👩',
  '{"pregnant": true, "due_date_approx": "2026-11-01", "trimester": 1}'::JSONB)
RETURNING id INTO v_tyna_id;

INSERT INTO sazed_members (household_id, name, role, birth_date, avatar_emoji)
VALUES (v_household_id, 'Memphis', 'child', '2024-12-27', '👶')
RETURNING id INTO v_memphis_id;

-- Categories
INSERT INTO sazed_item_categories (household_id, name, icon, sort_order) VALUES
  (v_household_id, 'Baby', '👶', 1) RETURNING id INTO v_cat_baby;
INSERT INTO sazed_item_categories (household_id, name, icon, sort_order) VALUES
  (v_household_id, 'Fridge', '🧊', 2) RETURNING id INTO v_cat_fridge;
INSERT INTO sazed_item_categories (household_id, name, icon, sort_order) VALUES
  (v_household_id, 'Pantry', '🗄️', 3) RETURNING id INTO v_cat_pantry;
INSERT INTO sazed_item_categories (household_id, name, icon, sort_order) VALUES
  (v_household_id, 'Frozen', '❄️', 4) RETURNING id INTO v_cat_frozen;
INSERT INTO sazed_item_categories (household_id, name, icon, sort_order) VALUES
  (v_household_id, 'Household', '🏠', 5) RETURNING id INTO v_cat_household;
INSERT INTO sazed_item_categories (household_id, name, icon, sort_order) VALUES
  (v_household_id, 'Health', '💊', 6) RETURNING id INTO v_cat_health;

-- Baby items
INSERT INTO sazed_items (household_id, category_id, name, current_qty, unit, par_level, notes) VALUES
  (v_household_id, v_cat_baby, 'Diapers (Size 4)', 50, 'count', 40, 'Walmart bulk box'),
  (v_household_id, v_cat_baby, 'Wipes', 3, 'packs', 2, NULL),
  (v_household_id, v_cat_baby, 'Diaper Cream', 1, 'tubes', 1, 'Desitin or Aquaphor'),
  (v_household_id, v_cat_baby, 'Baby Snacks (Puffs)', 4, 'containers', 3, NULL),
  (v_household_id, v_cat_baby, 'Pouches (Fruit/Veg)', 8, 'count', 5, NULL),
  (v_household_id, v_cat_baby, 'Baby Shampoo/Wash', 1, 'bottles', 1, NULL);

-- Fridge items
INSERT INTO sazed_items (household_id, category_id, name, current_qty, unit, par_level) VALUES
  (v_household_id, v_cat_fridge, 'Greek Yogurt', 6, 'cups', 4) RETURNING id INTO v_yogurt;
INSERT INTO sazed_items (household_id, category_id, name, current_qty, unit, par_level) VALUES
  (v_household_id, v_cat_fridge, 'Cheese Sticks', 12, 'count', 8) RETURNING id INTO v_cheese_sticks;
INSERT INTO sazed_items (household_id, category_id, name, current_qty, unit, par_level) VALUES
  (v_household_id, v_cat_fridge, 'Whole Milk', 1, 'gallons', 1) RETURNING id INTO v_milk;
INSERT INTO sazed_items (household_id, category_id, name, current_qty, unit, par_level) VALUES
  (v_household_id, v_cat_fridge, 'Pre-cooked Chicken Strips', 1, 'bags', 1) RETURNING id INTO v_chicken_strips;
INSERT INTO sazed_items (household_id, category_id, name, current_qty, unit, par_level) VALUES
  (v_household_id, v_cat_fridge, 'Eggs', 12, 'count', 12) RETURNING id INTO v_eggs;
INSERT INTO sazed_items (household_id, category_id, name, current_qty, unit, par_level) VALUES
  (v_household_id, v_cat_fridge, 'Tortillas', 1, 'packs', 1) RETURNING id INTO v_tortillas;
INSERT INTO sazed_items (household_id, category_id, name, current_qty, unit, par_level) VALUES
  (v_household_id, v_cat_fridge, 'Bananas', 6, 'count', 4) RETURNING id INTO v_bananas;
INSERT INTO sazed_items (household_id, category_id, name, current_qty, unit, par_level) VALUES
  (v_household_id, v_cat_fridge, 'Hummus', 1, 'containers', 1),
  (v_household_id, v_cat_fridge, 'Baby Carrots', 1, 'bags', 1),
  (v_household_id, v_cat_fridge, 'Butter', 1, 'sticks', 1);

-- Pantry items
INSERT INTO sazed_items (household_id, category_id, name, current_qty, unit, par_level) VALUES
  (v_household_id, v_cat_pantry, 'Protein Bars', 8, 'count', 6) RETURNING id INTO v_protein_bars;
INSERT INTO sazed_items (household_id, category_id, name, current_qty, unit, par_level) VALUES
  (v_household_id, v_cat_pantry, 'Bread', 1, 'loaves', 1) RETURNING id INTO v_bread;
INSERT INTO sazed_items (household_id, category_id, name, current_qty, unit, par_level) VALUES
  (v_household_id, v_cat_pantry, 'Peanut Butter', 1, 'jars', 1) RETURNING id INTO v_peanut_butter;
INSERT INTO sazed_items (household_id, category_id, name, current_qty, unit, par_level) VALUES
  (v_household_id, v_cat_pantry, 'Granola', 1, 'bags', 1) RETURNING id INTO v_granola;
INSERT INTO sazed_items (household_id, category_id, name, current_qty, unit, par_level) VALUES
  (v_household_id, v_cat_pantry, 'Honey', 1, 'bottles', 1),
  (v_household_id, v_cat_pantry, 'Rice (Instant/Microwave)', 3, 'cups', 2),
  (v_household_id, v_cat_pantry, 'Crackers', 1, 'boxes', 1),
  (v_household_id, v_cat_pantry, 'Trail Mix', 2, 'bags', 1),
  (v_household_id, v_cat_pantry, 'Pasta', 2, 'boxes', 1),
  (v_household_id, v_cat_pantry, 'Pasta Sauce', 1, 'jars', 1);

-- Frozen items
INSERT INTO sazed_items (household_id, category_id, name, current_qty, unit, par_level) VALUES
  (v_household_id, v_cat_frozen, 'Frozen Burritos', 6, 'count', 4) RETURNING id INTO v_frozen_burritos;
INSERT INTO sazed_items (household_id, category_id, name, current_qty, unit, par_level) VALUES
  (v_household_id, v_cat_frozen, 'Frozen Smoothie Packs', 5, 'count', 4) RETURNING id INTO v_smoothie_packs;
INSERT INTO sazed_items (household_id, category_id, name, current_qty, unit, par_level) VALUES
  (v_household_id, v_cat_frozen, 'Frozen Waffles', 8, 'count', 4),
  (v_household_id, v_cat_frozen, 'Frozen Chicken Nuggets', 1, 'bags', 1),
  (v_household_id, v_cat_frozen, 'Ice Cream', 1, 'pints', 1);

-- Household items
INSERT INTO sazed_items (household_id, category_id, name, current_qty, unit, par_level) VALUES
  (v_household_id, v_cat_household, 'Paper Towels', 4, 'rolls', 2),
  (v_household_id, v_cat_household, 'Trash Bags', 1, 'boxes', 1),
  (v_household_id, v_cat_household, 'Laundry Detergent', 1, 'bottles', 1),
  (v_household_id, v_cat_household, 'Dish Soap', 1, 'bottles', 1),
  (v_household_id, v_cat_household, 'Dishwasher Pods', 15, 'count', 10),
  (v_household_id, v_cat_household, 'Toilet Paper', 6, 'rolls', 4),
  (v_household_id, v_cat_household, 'Hand Soap', 2, 'bottles', 1);

-- Health items
INSERT INTO sazed_items (household_id, category_id, name, current_qty, unit, par_level) VALUES
  (v_household_id, v_cat_health, 'Prenatal Vitamins', 30, 'count', 15),
  (v_household_id, v_cat_health, 'Infant Tylenol', 1, 'bottles', 1),
  (v_household_id, v_cat_health, 'Electrolyte Drinks', 6, 'bottles', 4),
  (v_household_id, v_cat_health, 'Tums/Antacids', 20, 'count', 10),
  (v_household_id, v_cat_health, 'Band-Aids', 1, 'boxes', 1);

-- Meals
INSERT INTO sazed_meals (household_id, name, description, prep_minutes, effort_tier, ingredients, tags, instructions) VALUES
  (v_household_id, 'Greek Yogurt + Granola + Honey', 'Zero effort, high protein. Just open and pour.', 1, 1,
   jsonb_build_array(
     jsonb_build_object('item_id', v_yogurt, 'name', 'Greek Yogurt', 'qty', 1, 'unit', 'cup'),
     jsonb_build_object('item_id', v_granola, 'name', 'Granola', 'qty', 0.25, 'unit', 'cup')
   ), ARRAY['pregnancy-safe', 'one-handed', 'high-protein'],
   'Yogurt in bowl. Granola on top. Drizzle honey. Done.'),
  (v_household_id, 'Protein Bar + Banana', 'Literally zero prep. Eat standing up if needed.', 0, 1,
   jsonb_build_array(
     jsonb_build_object('item_id', v_protein_bars, 'name', 'Protein Bar', 'qty', 1, 'unit', 'count'),
     jsonb_build_object('item_id', v_bananas, 'name', 'Banana', 'qty', 1, 'unit', 'count')
   ), ARRAY['pregnancy-safe', 'one-handed', 'grab-go', 'high-protein'],
   'Unwrap. Peel. Eat. You did it.'),
  (v_household_id, 'Cheese Stick + Crackers', 'Snack plate energy with zero thought.', 1, 1,
   jsonb_build_array(
     jsonb_build_object('item_id', v_cheese_sticks, 'name', 'Cheese Stick', 'qty', 2, 'unit', 'count')
   ), ARRAY['pregnancy-safe', 'one-handed', 'grab-go'],
   'Unwrap cheese sticks. Grab crackers. Sit down for 5 minutes. You deserve it.');

INSERT INTO sazed_meals (household_id, name, description, prep_minutes, effort_tier, ingredients, tags, instructions) VALUES
  (v_household_id, 'PB Toast + Cheese Stick', 'Toast + spread. High protein combo.', 2, 2,
   jsonb_build_array(
     jsonb_build_object('item_id', v_bread, 'name', 'Bread', 'qty', 2, 'unit', 'slices'),
     jsonb_build_object('item_id', v_peanut_butter, 'name', 'Peanut Butter', 'qty', 1, 'unit', 'tbsp'),
     jsonb_build_object('item_id', v_cheese_sticks, 'name', 'Cheese Stick', 'qty', 1, 'unit', 'count')
   ), ARRAY['pregnancy-safe', 'high-protein'],
   'Toast bread. Spread PB. Unwrap cheese stick. Solid 15g+ protein.'),
  (v_household_id, 'Smoothie (Frozen Pack + Milk)', 'Blend and drink. High nutrition, low effort.', 3, 2,
   jsonb_build_array(
     jsonb_build_object('item_id', v_smoothie_packs, 'name', 'Frozen Smoothie Pack', 'qty', 1, 'unit', 'count'),
     jsonb_build_object('item_id', v_milk, 'name', 'Milk', 'qty', 1, 'unit', 'cup')
   ), ARRAY['pregnancy-safe', 'high-protein', 'one-handed'],
   'Dump smoothie pack in blender. Add milk. Blend 30 sec. Drink from the blender cup if needed, no judgment.'),
  (v_household_id, 'Chicken + Cheese Wrap', 'Assemble a wrap. Memphis can eat pieces too.', 3, 2,
   jsonb_build_array(
     jsonb_build_object('item_id', v_tortillas, 'name', 'Tortilla', 'qty', 1, 'unit', 'count'),
     jsonb_build_object('item_id', v_chicken_strips, 'name', 'Chicken Strips', 'qty', 0.5, 'unit', 'cup'),
     jsonb_build_object('item_id', v_cheese_sticks, 'name', 'Cheese', 'qty', 1, 'unit', 'count')
   ), ARRAY['pregnancy-safe', 'high-protein', 'memphis-friendly'],
   'Lay tortilla flat. Add chicken strips + cheese. Roll. Cut in half. Give Memphis some chicken pieces.');

INSERT INTO sazed_meals (household_id, name, description, prep_minutes, effort_tier, ingredients, tags, instructions) VALUES
  (v_household_id, 'Frozen Burrito + Side', 'Microwave hero. Add a banana or yogurt for balance.', 4, 3,
   jsonb_build_array(
     jsonb_build_object('item_id', v_frozen_burritos, 'name', 'Frozen Burrito', 'qty', 1, 'unit', 'count')
   ), ARRAY['quick', 'filling'],
   'Microwave burrito 2-3 min. Eat with salsa if you have it. No shame in this game.'),
  (v_household_id, 'Quesadilla', 'Pan or microwave. Memphis loves these too.', 5, 3,
   jsonb_build_array(
     jsonb_build_object('item_id', v_tortillas, 'name', 'Tortilla', 'qty', 1, 'unit', 'count'),
     jsonb_build_object('item_id', v_cheese_sticks, 'name', 'Cheese', 'qty', 2, 'unit', 'count')
   ), ARRAY['memphis-friendly', 'pregnancy-safe'],
   'Cheese in tortilla. Fold. Pan on medium 2 min each side OR microwave 45 sec. Cut into triangles for Memphis.');

INSERT INTO sazed_meals (household_id, name, description, prep_minutes, effort_tier, ingredients, tags, instructions) VALUES
  (v_household_id, 'Scrambled Eggs + Toast', 'Classic protein bomb. 7 minutes start to finish.', 7, 4,
   jsonb_build_array(
     jsonb_build_object('item_id', v_eggs, 'name', 'Eggs', 'qty', 3, 'unit', 'count'),
     jsonb_build_object('item_id', v_bread, 'name', 'Bread', 'qty', 2, 'unit', 'slices')
   ), ARRAY['pregnancy-safe', 'high-protein', 'memphis-friendly'],
   'Crack 3 eggs, scramble in buttered pan over medium. Toast bread. Memphis can eat soft scrambled egg pieces. 20g+ protein for you.'),
  (v_household_id, 'Chicken Rice Bowl', 'If there''s leftover rice or instant rice cups, this is quick and filling.', 5, 4,
   jsonb_build_array(
     jsonb_build_object('item_id', v_chicken_strips, 'name', 'Chicken Strips', 'qty', 0.75, 'unit', 'cup')
   ), ARRAY['pregnancy-safe', 'high-protein', 'memphis-friendly'],
   'Heat chicken strips. Microwave rice cup (90 sec). Combine. Add soy sauce or whatever sounds good. Share with Memphis.');

RAISE NOTICE 'Seed data complete for household: %', v_household_id;

END $$;
