// Core TypeScript types for Sazed (HomeOps)

// ============================================================================
// DATABASE TYPES
// ============================================================================

export interface Household {
  id: string;
  name: string;
  timezone: string;
  created_at: string;
  updated_at: string;
}

export interface Member {
  id: string;
  household_id: string;
  auth_user_id: string | null;
  name: string;
  role: "parent" | "child";
  view_mode: "operator" | "ops";
  birth_date: string | null;
  due_date: string | null;
  avatar_emoji: string;
  notes: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export interface ItemCategory {
  id: string;
  household_id: string;
  name: string;
  icon: string;
  sort_order: number;
  created_at: string;
}

export type ItemStatus = "critical" | "low" | "warning" | "ok";

export interface Item {
  id: string;
  household_id: string;
  category_id: string | null;
  name: string;
  current_qty: number;
  unit: string;
  par_level: number;
  avg_burn_rate: number | null;
  estimated_depletion_date: string | null;
  last_restocked: string | null;
  auto_reorder: boolean;
  walmart_product_id: string | null;
  barcode: string | null;
  image_url: string | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface InventoryStatusItem extends Item {
  category_name: string | null;
  category_icon: string | null;
  status: ItemStatus;
  days_remaining: number | null;
}

export type ItemLogType = "restock" | "consume" | "adjust" | "auto" | "meal";

export interface ItemLog {
  id: string;
  item_id: string;
  household_id: string;
  delta: number;
  resulting_qty: number;
  log_type: ItemLogType;
  logged_by: string | null;
  source: string | null;
  notes: string | null;
  created_at: string;
}

export interface MealIngredient {
  item_id: string;
  name: string;
  qty: number;
  unit: string;
}

export type MealTag =
  | "pregnancy-safe"
  | "one-handed"
  | "high-protein"
  | "memphis-friendly"
  | "grab-go"
  | "quick"
  | "filling";

export interface Meal {
  id: string;
  household_id: string;
  name: string;
  description: string | null;
  prep_minutes: number;
  effort_tier: 1 | 2 | 3 | 4 | 5;
  ingredients: MealIngredient[];
  tags: MealTag[];
  instructions: string | null;
  times_made: number;
  last_made: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type ShoppingListStatus = "draft" | "active" | "ordered" | "completed";

export interface ShoppingList {
  id: string;
  household_id: string;
  name: string;
  status: ShoppingListStatus;
  store: string;
  walmart_cart_url: string | null;
  created_by: string | null;
  completed_by: string | null;
  created_at: string;
  completed_at: string | null;
}

export interface ShoppingListItem {
  id: string;
  shopping_list_id: string;
  item_id: string | null;
  name: string;
  qty_needed: number;
  unit: string | null;
  category: string | null;
  is_checked: boolean;
  checked_by: string | null;
  checked_at: string | null;
  sort_order: number;
  notes: string | null;
  created_at: string;
}

export type NotificationType =
  | "reorder"
  | "proactive"
  | "digest"
  | "sos"
  | "milestone"
  | "system";

export interface Notification {
  id: string;
  household_id: string;
  target_member_id: string;
  type: NotificationType;
  title: string;
  message: string;
  data: Record<string, any>;
  read: boolean;
  read_at: string | null;
  push_sent: boolean;
  created_at: string;
}

// ============================================================================
// AI RESPONSE TYPES
// ============================================================================

export interface SOSMealSuggestion {
  name: string;
  prep_minutes: number;
  effort_tier: number;
  instructions: string;
  ingredients_used: string[];
  meal_id: string | null;
}

export interface SOSMealResponse {
  meals: SOSMealSuggestion[];
  encouragement: string;
}

export interface ProactiveSuggestion {
  priority: "high" | "medium" | "low";
  title: string;
  message: string;
  type: "reorder" | "milestone" | "health" | "seasonal" | "pattern";
}

export interface ProactiveResponse {
  suggestions: ProactiveSuggestion[];
}

export interface DigestResponse {
  summary: string;
  restock_needed: string[];
  trends: string;
  upcoming: string;
  recommendation: string;
}

// ============================================================================
// APP STATE TYPES
// ============================================================================

export interface UserSession {
  member: Member;
  household: Household;
}

export interface InventoryGroup {
  category: ItemCategory;
  items: InventoryStatusItem[];
}

export type ViewMode = "operator" | "ops";

// ============================================================================
// API REQUEST TYPES
// ============================================================================

export interface AdjustItemRequest {
  item_id: string;
  delta: number;
  log_type: ItemLogType;
  source?: string;
  notes?: string;
}

export interface SOSMealRequest {
  household_id: string;
  member_id: string;
  message?: string;
}

export interface GenerateShoppingListRequest {
  household_id: string;
  include_below_par: boolean;
  additional_items?: { name: string; qty: number; unit?: string }[];
}

// ============================================================================
// EFFORT TIER LABELS
// ============================================================================

export const EFFORT_LABELS: Record<number, string> = {
  1: "Grab & Eat",
  2: "Assemble Only",
  3: "Microwave / Toast",
  4: "Quick Cook",
  5: "Actual Cooking",
};

export const EFFORT_EMOJIS: Record<number, string> = {
  1: "🍌",
  2: "🥪",
  3: "♨️",
  4: "🍳",
  5: "👩‍🍳",
};

export const STATUS_COLORS: Record<ItemStatus, string> = {
  critical: "#EF4444",
  low: "#FCA5A5",
  warning: "#F59E0B",
  ok: "#6EE7B7",
};
