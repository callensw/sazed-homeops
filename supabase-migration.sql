-- ============================================================================
-- SAZED (HomeOps) — Supabase Migration
-- Project: kakjbyoxqjvwnsdbqcnb (Chase's sandbox — "Memphis Labs")
-- All tables prefixed with sazed_ to avoid collision with other projects
-- ============================================================================

-- ============================================================================
-- 1. CORE TABLES
-- ============================================================================

CREATE TABLE sazed_households (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL DEFAULT 'My Home',
  timezone TEXT NOT NULL DEFAULT 'America/Chicago',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE sazed_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id UUID NOT NULL REFERENCES sazed_households(id) ON DELETE CASCADE,
  auth_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('parent', 'child')),
  view_mode TEXT NOT NULL DEFAULT 'operator' CHECK (view_mode IN ('operator', 'ops')),
  birth_date DATE,
  due_date DATE,
  avatar_emoji TEXT DEFAULT '👤',
  notes JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 2. INVENTORY SYSTEM
-- ============================================================================

CREATE TABLE sazed_item_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id UUID NOT NULL REFERENCES sazed_households(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT '📦',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE sazed_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id UUID NOT NULL REFERENCES sazed_households(id) ON DELETE CASCADE,
  category_id UUID REFERENCES sazed_item_categories(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  current_qty NUMERIC NOT NULL DEFAULT 0,
  unit TEXT NOT NULL DEFAULT 'count',
  par_level NUMERIC NOT NULL DEFAULT 1,
  avg_burn_rate NUMERIC,
  estimated_depletion_date DATE,
  last_restocked TIMESTAMPTZ,
  auto_reorder BOOLEAN NOT NULL DEFAULT false,
  walmart_product_id TEXT,
  barcode TEXT,
  image_url TEXT,
  notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE sazed_item_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id UUID NOT NULL REFERENCES sazed_items(id) ON DELETE CASCADE,
  household_id UUID NOT NULL REFERENCES sazed_households(id) ON DELETE CASCADE,
  delta NUMERIC NOT NULL,
  resulting_qty NUMERIC NOT NULL,
  log_type TEXT NOT NULL CHECK (log_type IN ('restock', 'consume', 'adjust', 'auto', 'meal')),
  logged_by UUID REFERENCES sazed_members(id) ON DELETE SET NULL,
  source TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 3. MEAL SYSTEM
-- ============================================================================

CREATE TABLE sazed_meals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id UUID NOT NULL REFERENCES sazed_households(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  prep_minutes INTEGER NOT NULL DEFAULT 5,
  effort_tier INTEGER NOT NULL CHECK (effort_tier BETWEEN 1 AND 5),
  ingredients JSONB NOT NULL DEFAULT '[]',
  tags TEXT[] DEFAULT '{}',
  instructions TEXT,
  times_made INTEGER NOT NULL DEFAULT 0,
  last_made TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 4. SHOPPING SYSTEM
-- ============================================================================

CREATE TABLE sazed_shopping_lists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id UUID NOT NULL REFERENCES sazed_households(id) ON DELETE CASCADE,
  name TEXT NOT NULL DEFAULT 'Shopping List',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'ordered', 'completed')),
  store TEXT NOT NULL DEFAULT 'walmart',
  walmart_cart_url TEXT,
  created_by UUID REFERENCES sazed_members(id) ON DELETE SET NULL,
  completed_by UUID REFERENCES sazed_members(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);

CREATE TABLE sazed_shopping_list_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shopping_list_id UUID NOT NULL REFERENCES sazed_shopping_lists(id) ON DELETE CASCADE,
  item_id UUID REFERENCES sazed_items(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  qty_needed NUMERIC NOT NULL DEFAULT 1,
  unit TEXT,
  category TEXT,
  is_checked BOOLEAN NOT NULL DEFAULT false,
  checked_by UUID REFERENCES sazed_members(id) ON DELETE SET NULL,
  checked_at TIMESTAMPTZ,
  sort_order INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 5. NOTIFICATIONS
-- ============================================================================

CREATE TABLE sazed_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id UUID NOT NULL REFERENCES sazed_households(id) ON DELETE CASCADE,
  target_member_id UUID REFERENCES sazed_members(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('reorder', 'proactive', 'digest', 'sos', 'milestone', 'system')),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  data JSONB DEFAULT '{}',
  read BOOLEAN NOT NULL DEFAULT false,
  read_at TIMESTAMPTZ,
  push_sent BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 6. AI INTERACTION LOGS
-- ============================================================================

CREATE TABLE sazed_ai_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id UUID NOT NULL REFERENCES sazed_households(id) ON DELETE CASCADE,
  triggered_by UUID REFERENCES sazed_members(id) ON DELETE SET NULL,
  prompt_type TEXT NOT NULL,
  input_context JSONB,
  response JSONB,
  tokens_used INTEGER,
  duration_ms INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 7. INDEXES
-- ============================================================================

CREATE INDEX idx_sazed_items_household ON sazed_items(household_id) WHERE is_active = true;
CREATE INDEX idx_sazed_items_category ON sazed_items(category_id) WHERE is_active = true;
CREATE INDEX idx_sazed_items_below_par ON sazed_items(household_id) WHERE current_qty <= par_level AND is_active = true;
CREATE INDEX idx_sazed_item_logs_item ON sazed_item_logs(item_id);
CREATE INDEX idx_sazed_item_logs_created ON sazed_item_logs(created_at DESC);
CREATE INDEX idx_sazed_item_logs_household ON sazed_item_logs(household_id, created_at DESC);
CREATE INDEX idx_sazed_meals_household ON sazed_meals(household_id) WHERE is_active = true;
CREATE INDEX idx_sazed_meals_effort ON sazed_meals(household_id, effort_tier) WHERE is_active = true;
CREATE INDEX idx_sazed_shopping_lists_household ON sazed_shopping_lists(household_id);
CREATE INDEX idx_sazed_shopping_list_items_list ON sazed_shopping_list_items(shopping_list_id);
CREATE INDEX idx_sazed_notifications_unread ON sazed_notifications(target_member_id) WHERE read = false;
CREATE INDEX idx_sazed_notifications_household ON sazed_notifications(household_id, created_at DESC);
CREATE INDEX idx_sazed_members_household ON sazed_members(household_id);
CREATE INDEX idx_sazed_members_auth ON sazed_members(auth_user_id) WHERE auth_user_id IS NOT NULL;

-- ============================================================================
-- 8. ROW LEVEL SECURITY
-- ============================================================================

ALTER TABLE sazed_households ENABLE ROW LEVEL SECURITY;
ALTER TABLE sazed_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE sazed_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE sazed_item_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE sazed_item_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE sazed_meals ENABLE ROW LEVEL SECURITY;
ALTER TABLE sazed_shopping_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE sazed_shopping_list_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE sazed_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE sazed_ai_logs ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION sazed_get_user_household_ids()
RETURNS SETOF UUID
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT household_id FROM sazed_members WHERE auth_user_id = auth.uid();
$$;

-- Households
CREATE POLICY "sazed_households_select" ON sazed_households FOR SELECT
  USING (id IN (SELECT sazed_get_user_household_ids()));
CREATE POLICY "sazed_households_update" ON sazed_households FOR UPDATE
  USING (id IN (SELECT sazed_get_user_household_ids()));

-- Members
CREATE POLICY "sazed_members_select" ON sazed_members FOR SELECT
  USING (household_id IN (SELECT sazed_get_user_household_ids()));
CREATE POLICY "sazed_members_insert" ON sazed_members FOR INSERT
  WITH CHECK (household_id IN (SELECT sazed_get_user_household_ids()));
CREATE POLICY "sazed_members_update" ON sazed_members FOR UPDATE
  USING (household_id IN (SELECT sazed_get_user_household_ids()));

-- Items
CREATE POLICY "sazed_items_select" ON sazed_items FOR SELECT
  USING (household_id IN (SELECT sazed_get_user_household_ids()));
CREATE POLICY "sazed_items_all" ON sazed_items FOR ALL
  USING (household_id IN (SELECT sazed_get_user_household_ids()));

-- Item Categories
CREATE POLICY "sazed_item_categories_select" ON sazed_item_categories FOR SELECT
  USING (household_id IN (SELECT sazed_get_user_household_ids()));
CREATE POLICY "sazed_item_categories_all" ON sazed_item_categories FOR ALL
  USING (household_id IN (SELECT sazed_get_user_household_ids()));

-- Item Logs
CREATE POLICY "sazed_item_logs_select" ON sazed_item_logs FOR SELECT
  USING (household_id IN (SELECT sazed_get_user_household_ids()));
CREATE POLICY "sazed_item_logs_insert" ON sazed_item_logs FOR INSERT
  WITH CHECK (household_id IN (SELECT sazed_get_user_household_ids()));

-- Meals
CREATE POLICY "sazed_meals_select" ON sazed_meals FOR SELECT
  USING (household_id IN (SELECT sazed_get_user_household_ids()));
CREATE POLICY "sazed_meals_all" ON sazed_meals FOR ALL
  USING (household_id IN (SELECT sazed_get_user_household_ids()));

-- Shopping Lists
CREATE POLICY "sazed_shopping_lists_select" ON sazed_shopping_lists FOR SELECT
  USING (household_id IN (SELECT sazed_get_user_household_ids()));
CREATE POLICY "sazed_shopping_lists_all" ON sazed_shopping_lists FOR ALL
  USING (household_id IN (SELECT sazed_get_user_household_ids()));

-- Shopping List Items
CREATE POLICY "sazed_shopping_list_items_select" ON sazed_shopping_list_items FOR SELECT
  USING (shopping_list_id IN (
    SELECT id FROM sazed_shopping_lists WHERE household_id IN (SELECT sazed_get_user_household_ids())
  ));
CREATE POLICY "sazed_shopping_list_items_all" ON sazed_shopping_list_items FOR ALL
  USING (shopping_list_id IN (
    SELECT id FROM sazed_shopping_lists WHERE household_id IN (SELECT sazed_get_user_household_ids())
  ));

-- Notifications
CREATE POLICY "sazed_notifications_select" ON sazed_notifications FOR SELECT
  USING (target_member_id IN (
    SELECT id FROM sazed_members WHERE auth_user_id = auth.uid()
  ));
CREATE POLICY "sazed_notifications_update" ON sazed_notifications FOR UPDATE
  USING (target_member_id IN (
    SELECT id FROM sazed_members WHERE auth_user_id = auth.uid()
  ));

-- AI Logs
CREATE POLICY "sazed_ai_logs_select" ON sazed_ai_logs FOR SELECT
  USING (household_id IN (SELECT sazed_get_user_household_ids()));
CREATE POLICY "sazed_ai_logs_insert" ON sazed_ai_logs FOR INSERT
  WITH CHECK (household_id IN (SELECT sazed_get_user_household_ids()));

-- ============================================================================
-- 9. AUTO-UPDATE TIMESTAMPS
-- ============================================================================

CREATE OR REPLACE FUNCTION sazed_update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER sazed_households_updated_at
  BEFORE UPDATE ON sazed_households
  FOR EACH ROW EXECUTE FUNCTION sazed_update_updated_at();

CREATE TRIGGER sazed_members_updated_at
  BEFORE UPDATE ON sazed_members
  FOR EACH ROW EXECUTE FUNCTION sazed_update_updated_at();

CREATE TRIGGER sazed_items_updated_at
  BEFORE UPDATE ON sazed_items
  FOR EACH ROW EXECUTE FUNCTION sazed_update_updated_at();

CREATE TRIGGER sazed_meals_updated_at
  BEFORE UPDATE ON sazed_meals
  FOR EACH ROW EXECUTE FUNCTION sazed_update_updated_at();

-- ============================================================================
-- 10. HELPER FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION sazed_calculate_burn_rate(p_item_id UUID)
RETURNS NUMERIC
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE(
    ABS(SUM(delta)) / GREATEST(
      EXTRACT(EPOCH FROM (now() - MIN(created_at))) / 86400,
      1
    ),
    0
  )
  FROM sazed_item_logs
  WHERE item_id = p_item_id
    AND delta < 0
    AND created_at > now() - INTERVAL '30 days';
$$;

CREATE OR REPLACE FUNCTION sazed_estimate_depletion(p_item_id UUID)
RETURNS DATE
LANGUAGE sql
STABLE
AS $$
  SELECT CASE
    WHEN sazed_calculate_burn_rate(p_item_id) > 0 THEN
      (now() + (
        (SELECT current_qty FROM sazed_items WHERE id = p_item_id)
        / sazed_calculate_burn_rate(p_item_id)
      ) * INTERVAL '1 day')::DATE
    ELSE NULL
  END;
$$;

CREATE OR REPLACE FUNCTION sazed_refresh_item_metrics()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE sazed_items SET
    avg_burn_rate = sazed_calculate_burn_rate(NEW.item_id),
    estimated_depletion_date = sazed_estimate_depletion(NEW.item_id),
    current_qty = NEW.resulting_qty,
    updated_at = now()
  WHERE id = NEW.item_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER sazed_item_log_refresh_metrics
  AFTER INSERT ON sazed_item_logs
  FOR EACH ROW EXECUTE FUNCTION sazed_refresh_item_metrics();

CREATE OR REPLACE FUNCTION sazed_check_reorder_threshold()
RETURNS TRIGGER AS $$
DECLARE
  v_item RECORD;
  v_chase_id UUID;
BEGIN
  SELECT * INTO v_item FROM sazed_items WHERE id = NEW.item_id;

  IF v_item.current_qty <= v_item.par_level AND NEW.delta < 0 THEN
    SELECT id INTO v_chase_id
    FROM sazed_members
    WHERE household_id = v_item.household_id
      AND role = 'parent'
      AND view_mode = 'ops'
    LIMIT 1;

    IF v_chase_id IS NOT NULL THEN
      IF NOT EXISTS (
        SELECT 1 FROM sazed_notifications
        WHERE household_id = v_item.household_id
          AND type = 'reorder'
          AND (data->>'item_id')::UUID = v_item.id
          AND created_at > now() - INTERVAL '24 hours'
      ) THEN
        INSERT INTO sazed_notifications (household_id, target_member_id, type, title, message, data)
        VALUES (
          v_item.household_id,
          v_chase_id,
          'reorder',
          '🔴 Low: ' || v_item.name,
          v_item.name || ' is at ' || NEW.resulting_qty || ' ' || v_item.unit
            || ' (par: ' || v_item.par_level || '). '
            || CASE
                WHEN v_item.estimated_depletion_date IS NOT NULL
                THEN 'Estimated out by ' || to_char(v_item.estimated_depletion_date, 'Mon DD') || '.'
                ELSE 'Restock soon.'
               END,
          jsonb_build_object(
            'item_id', v_item.id,
            'current_qty', NEW.resulting_qty,
            'par_level', v_item.par_level,
            'estimated_depletion', v_item.estimated_depletion_date
          )
        );
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER sazed_item_log_check_reorder
  AFTER INSERT ON sazed_item_logs
  FOR EACH ROW EXECUTE FUNCTION sazed_check_reorder_threshold();

-- ============================================================================
-- 11. VIEWS
-- ============================================================================

CREATE OR REPLACE VIEW sazed_items_below_par AS
SELECT
  i.*,
  ic.name AS category_name,
  ic.icon AS category_icon,
  CASE
    WHEN i.current_qty <= 0 THEN 'critical'
    WHEN i.current_qty <= i.par_level * 0.5 THEN 'low'
    WHEN i.current_qty <= i.par_level THEN 'warning'
    ELSE 'ok'
  END AS status
FROM sazed_items i
LEFT JOIN sazed_item_categories ic ON i.category_id = ic.id
WHERE i.is_active = true
  AND i.current_qty <= i.par_level;

CREATE OR REPLACE VIEW sazed_inventory_status AS
SELECT
  i.*,
  ic.name AS category_name,
  ic.icon AS category_icon,
  CASE
    WHEN i.current_qty <= 0 THEN 'critical'
    WHEN i.current_qty <= i.par_level * 0.5 THEN 'low'
    WHEN i.current_qty <= i.par_level THEN 'warning'
    ELSE 'ok'
  END AS status,
  CASE
    WHEN i.avg_burn_rate > 0 THEN
      ROUND(i.current_qty / i.avg_burn_rate, 1)
    ELSE NULL
  END AS days_remaining
FROM sazed_items i
LEFT JOIN sazed_item_categories ic ON i.category_id = ic.id
WHERE i.is_active = true
ORDER BY
  CASE
    WHEN i.current_qty <= 0 THEN 0
    WHEN i.current_qty <= i.par_level * 0.5 THEN 1
    WHEN i.current_qty <= i.par_level THEN 2
    ELSE 3
  END,
  ic.sort_order,
  i.name;

CREATE OR REPLACE VIEW sazed_available_meals AS
SELECT
  m.*,
  (
    SELECT COUNT(*)
    FROM jsonb_array_elements(m.ingredients) AS ing
    WHERE EXISTS (
      SELECT 1 FROM sazed_items i
      WHERE i.id = (ing->>'item_id')::UUID
        AND i.current_qty >= COALESCE((ing->>'qty')::NUMERIC, 1)
        AND i.is_active = true
    )
  ) AS available_ingredient_count,
  jsonb_array_length(m.ingredients) AS total_ingredient_count
FROM sazed_meals m
WHERE m.is_active = true
ORDER BY m.effort_tier ASC, m.times_made DESC;
