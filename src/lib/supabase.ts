import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import type {
  InventoryStatusItem,
  ItemLogType,
  Meal,
  ShoppingList,
  ShoppingListItem,
  Notification,
  SOSMealResponse,
  Member,
  Household,
  ItemCategory,
} from '../types/sazed';

// Supabase config — sandbox project (shared with march-madness, vibey-boyz, etc.)
// All Sazed tables prefixed with sazed_ to avoid collision
const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://kakjbyoxqjvwnsdbqcnb.supabase.co';
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imtha2pieW94cWp2d25zZGJxY25iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk0NzQxMjgsImV4cCI6MjA4NTA1MDEyOH0.6kkaabg_8D2qKcIsuEUVuZWja3LIdx8-a2wwoTmu30k';

// Secure storage adapter for Supabase auth persistence
const SecureStoreAdapter = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
};

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: SecureStoreAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// ============================================================================
// AUTH
// ============================================================================

export async function signIn(email: string, password: string) {
  return supabase.auth.signInWithPassword({ email, password });
}

export async function signUp(email: string, password: string) {
  return supabase.auth.signUp({ email, password });
}

export async function signOut() {
  return supabase.auth.signOut();
}

export async function getCurrentMember(): Promise<Member | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from('sazed_members')
    .select('*')
    .eq('auth_user_id', user.id)
    .single();

  return data;
}

export async function getHousehold(householdId: string): Promise<Household | null> {
  const { data } = await supabase
    .from('sazed_households')
    .select('*')
    .eq('id', householdId)
    .single();

  return data;
}

// ============================================================================
// INVENTORY
// ============================================================================

export async function getCategories(householdId: string): Promise<ItemCategory[]> {
  const { data, error } = await supabase
    .from('sazed_item_categories')
    .select('*')
    .eq('household_id', householdId)
    .order('sort_order', { ascending: true });

  if (error) throw error;
  return data || [];
}

export async function getInventory(
  householdId: string
): Promise<InventoryStatusItem[]> {
  const { data, error } = await supabase
    .from('sazed_inventory_status')
    .select('*')
    .eq('household_id', householdId);

  if (error) throw error;
  return data || [];
}

export async function getItemsBelowPar(
  householdId: string
): Promise<InventoryStatusItem[]> {
  const { data, error } = await supabase
    .from('sazed_items_below_par')
    .select('*')
    .eq('household_id', householdId);

  if (error) throw error;
  return data || [];
}

export async function adjustItem(
  itemId: string,
  householdId: string,
  delta: number,
  logType: ItemLogType,
  memberId: string,
  source: string = 'manual'
): Promise<void> {
  const { data: item } = await supabase
    .from('sazed_items')
    .select('current_qty')
    .eq('id', itemId)
    .single();

  if (!item) throw new Error('Item not found');

  const newQty = Math.max(0, item.current_qty + delta);

  const { error } = await supabase.from('sazed_item_logs').insert({
    item_id: itemId,
    household_id: householdId,
    delta,
    resulting_qty: newQty,
    log_type: logType,
    logged_by: memberId,
    source,
  });

  if (error) throw error;
}

export async function restockItem(
  itemId: string,
  householdId: string,
  newQty: number,
  memberId: string
): Promise<void> {
  const { data: item } = await supabase
    .from('sazed_items')
    .select('current_qty')
    .eq('id', itemId)
    .single();

  if (!item) throw new Error('Item not found');

  const delta = newQty - item.current_qty;

  const { error } = await supabase.from('sazed_item_logs').insert({
    item_id: itemId,
    household_id: householdId,
    delta,
    resulting_qty: newQty,
    log_type: 'restock',
    logged_by: memberId,
    source: 'manual',
  });

  if (error) throw error;

  await supabase
    .from('sazed_items')
    .update({ last_restocked: new Date().toISOString() })
    .eq('id', itemId);
}

// ============================================================================
// MEALS
// ============================================================================

export async function getMeals(householdId: string): Promise<Meal[]> {
  const { data, error } = await supabase
    .from('sazed_meals')
    .select('*')
    .eq('household_id', householdId)
    .eq('is_active', true)
    .order('effort_tier', { ascending: true });

  if (error) throw error;
  return data || [];
}

export async function markMealMade(
  mealId: string,
  householdId: string,
  memberId: string
): Promise<void> {
  const { data: meal } = await supabase
    .from('sazed_meals')
    .select('*')
    .eq('id', mealId)
    .single();

  if (!meal) throw new Error('Meal not found');

  for (const ingredient of meal.ingredients) {
    if (ingredient.item_id) {
      await adjustItem(
        ingredient.item_id,
        householdId,
        -(ingredient.qty || 1),
        'meal',
        memberId,
        'sos_meal'
      );
    }
  }

  await supabase
    .from('sazed_meals')
    .update({
      times_made: meal.times_made + 1,
      last_made: new Date().toISOString(),
    })
    .eq('id', mealId);
}

// ============================================================================
// SOS MEAL (AI)
// ============================================================================

export async function requestSOSMeal(
  householdId: string,
  memberId: string,
  message?: string
): Promise<SOSMealResponse> {
  const { data, error } = await supabase.functions.invoke('sazed-ai', {
    body: {
      action: 'sos_meal',
      household_id: householdId,
      member_id: memberId,
      message,
    },
  });

  if (error) throw error;
  return data as SOSMealResponse;
}

// ============================================================================
// SHOPPING LISTS
// ============================================================================

export async function generateShoppingList(
  householdId: string,
  memberId: string
): Promise<ShoppingList> {
  const belowPar = await getItemsBelowPar(householdId);

  const { data: list, error: listError } = await supabase
    .from('sazed_shopping_lists')
    .insert({
      household_id: householdId,
      name: `Shopping List — ${new Date().toLocaleDateString()}`,
      status: 'draft',
      store: 'walmart',
      created_by: memberId,
    })
    .select()
    .single();

  if (listError) throw listError;

  if (belowPar.length > 0) {
    const listItems = belowPar.map((item, idx) => ({
      shopping_list_id: list.id,
      item_id: item.id,
      name: item.name,
      qty_needed: Math.ceil(item.par_level - item.current_qty),
      unit: item.unit,
      category: item.category_name,
      sort_order: idx,
    }));

    const { error: itemsError } = await supabase
      .from('sazed_shopping_list_items')
      .insert(listItems);

    if (itemsError) throw itemsError;
  }

  return list;
}

export async function getActiveShoppingList(
  householdId: string
): Promise<{ list: ShoppingList; items: ShoppingListItem[] } | null> {
  const { data: list } = await supabase
    .from('sazed_shopping_lists')
    .select('*')
    .eq('household_id', householdId)
    .in('status', ['draft', 'active'])
    .order('created_at', { ascending: false })
    .limit(1)
    .single();

  if (!list) return null;

  const { data: items } = await supabase
    .from('sazed_shopping_list_items')
    .select('*')
    .eq('shopping_list_id', list.id)
    .order('sort_order', { ascending: true });

  return { list, items: items || [] };
}

export async function checkShoppingItem(
  itemId: string,
  memberId: string,
  checked: boolean
): Promise<void> {
  await supabase
    .from('sazed_shopping_list_items')
    .update({
      is_checked: checked,
      checked_by: checked ? memberId : null,
      checked_at: checked ? new Date().toISOString() : null,
    })
    .eq('id', itemId);
}

export async function completeShoppingList(
  listId: string,
  householdId: string,
  memberId: string
): Promise<void> {
  const { data: checkedItems } = await supabase
    .from('sazed_shopping_list_items')
    .select('*')
    .eq('shopping_list_id', listId)
    .eq('is_checked', true);

  if (checkedItems) {
    for (const shopItem of checkedItems) {
      if (shopItem.item_id) {
        await adjustItem(
          shopItem.item_id,
          householdId,
          shopItem.qty_needed,
          'restock',
          memberId,
          'shopping_complete'
        );
      }
    }
  }

  await supabase
    .from('sazed_shopping_lists')
    .update({
      status: 'completed',
      completed_by: memberId,
      completed_at: new Date().toISOString(),
    })
    .eq('id', listId);
}

// ============================================================================
// NOTIFICATIONS
// ============================================================================

export async function getUnreadNotifications(
  memberId: string
): Promise<Notification[]> {
  const { data, error } = await supabase
    .from('sazed_notifications')
    .select('*')
    .eq('target_member_id', memberId)
    .eq('read', false)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  await supabase
    .from('sazed_notifications')
    .update({ read: true, read_at: new Date().toISOString() })
    .eq('id', notificationId);
}

export async function markAllNotificationsRead(memberId: string): Promise<void> {
  await supabase
    .from('sazed_notifications')
    .update({ read: true, read_at: new Date().toISOString() })
    .eq('target_member_id', memberId)
    .eq('read', false);
}

// ============================================================================
// REALTIME SUBSCRIPTIONS
// ============================================================================

export function subscribeToInventory(
  householdId: string,
  callback: (payload: any) => void
) {
  return supabase
    .channel(`inventory-${householdId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'sazed_items',
        filter: `household_id=eq.${householdId}`,
      },
      callback
    )
    .subscribe();
}

export function subscribeToNotifications(
  memberId: string,
  callback: (payload: any) => void
) {
  return supabase
    .channel(`notifications-${memberId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'sazed_notifications',
        filter: `target_member_id=eq.${memberId}`,
      },
      callback
    )
    .subscribe();
}

export function subscribeToShoppingList(
  listId: string,
  callback: (payload: any) => void
) {
  return supabase
    .channel(`shopping-${listId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'sazed_shopping_list_items',
        filter: `shopping_list_id=eq.${listId}`,
      },
      callback
    )
    .subscribe();
}
