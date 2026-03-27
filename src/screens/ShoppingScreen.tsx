import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  RefreshControl,
  Alert,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useAuth } from '../contexts/AuthContext';
import {
  getActiveShoppingList,
  generateShoppingList,
  checkShoppingItem,
  completeShoppingList,
} from '../lib/supabase';
import type { ShoppingList, ShoppingListItem } from '../types/sazed';
import { colors, spacing, fontSize, borderRadius, touchTarget } from '../constants/theme';

export default function ShoppingScreen() {
  const { member, household } = useAuth();
  const [list, setList] = useState<ShoppingList | null>(null);
  const [items, setItems] = useState<ShoppingListItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [generating, setGenerating] = useState(false);

  const loadData = useCallback(async () => {
    if (!household) return;
    try {
      const result = await getActiveShoppingList(household.id);
      if (result) {
        setList(result.list);
        setItems(result.items);
      } else {
        setList(null);
        setItems([]);
      }
    } catch (e) {
      console.error('Failed to load shopping list:', e);
    }
  }, [household]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }, [loadData]);

  async function handleGenerate() {
    if (!household || !member) return;
    setGenerating(true);
    try {
      await generateShoppingList(household.id, member.id);
      await loadData();
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setGenerating(false);
    }
  }

  async function handleToggle(item: ShoppingListItem) {
    if (!member) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const newChecked = !item.is_checked;

    // Optimistic update
    setItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, is_checked: newChecked } : i))
    );

    try {
      await checkShoppingItem(item.id, member.id, newChecked);
    } catch (e) {
      // Revert
      setItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, is_checked: !newChecked } : i))
      );
    }
  }

  async function handleComplete() {
    if (!list || !household || !member) return;
    const checkedCount = items.filter((i) => i.is_checked).length;
    if (checkedCount === 0) {
      Alert.alert('Nothing checked', 'Check off items you bought first.');
      return;
    }

    Alert.alert(
      'Complete Shopping?',
      `This will restock ${checkedCount} item(s) in your inventory.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Done Shopping',
          onPress: async () => {
            try {
              await completeShoppingList(list.id, household.id, member.id);
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              await loadData();
            } catch (e: any) {
              Alert.alert('Error', e.message);
            }
          },
        },
      ]
    );
  }

  const checkedCount = items.filter((i) => i.is_checked).length;

  if (!list) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyEmoji}>🛒</Text>
        <Text style={styles.emptyText}>No active shopping list</Text>
        <TouchableOpacity
          style={styles.generateButton}
          onPress={handleGenerate}
          disabled={generating}
          activeOpacity={0.8}
        >
          <Text style={styles.generateButtonText}>
            {generating ? 'Generating...' : 'Generate from Inventory'}
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.itemRow, item.is_checked && styles.itemChecked]}
            onPress={() => handleToggle(item)}
            activeOpacity={0.7}
          >
            <View style={[styles.checkbox, item.is_checked && styles.checkboxChecked]}>
              {item.is_checked && <Text style={styles.checkmark}>✓</Text>}
            </View>
            <View style={styles.itemInfo}>
              <Text
                style={[styles.itemName, item.is_checked && styles.itemNameChecked]}
              >
                {item.name}
              </Text>
              {item.category && (
                <Text style={styles.itemCategory}>{item.category}</Text>
              )}
            </View>
            <Text style={styles.itemQty}>
              {item.qty_needed} {item.unit || ''}
            </Text>
          </TouchableOpacity>
        )}
      />

      {/* Bottom bar */}
      <View style={styles.bottomBar}>
        <Text style={styles.progress}>
          {checkedCount}/{items.length} items
        </Text>
        <TouchableOpacity
          style={[styles.completeButton, checkedCount === 0 && styles.completeButtonDisabled]}
          onPress={handleComplete}
          activeOpacity={0.8}
        >
          <Text style={styles.completeButtonText}>Done Shopping</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  listContent: {
    padding: spacing.md,
    paddingBottom: 100,
  },
  emptyContainer: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  emptyEmoji: {
    fontSize: 64,
    marginBottom: spacing.md,
  },
  emptyText: {
    fontSize: fontSize.lg,
    color: colors.textSecondary,
    marginBottom: spacing.lg,
  },
  generateButton: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.xl,
    height: touchTarget.primary,
    justifyContent: 'center',
  },
  generateButtonText: {
    color: '#FFF',
    fontSize: fontSize.md,
    fontWeight: '600',
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  itemChecked: {
    opacity: 0.6,
  },
  checkbox: {
    width: 28,
    height: 28,
    borderRadius: borderRadius.sm,
    borderWidth: 2,
    borderColor: colors.border,
    marginRight: spacing.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxChecked: {
    backgroundColor: colors.success,
    borderColor: colors.success,
  },
  checkmark: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700',
  },
  itemInfo: {
    flex: 1,
  },
  itemName: {
    fontSize: fontSize.md,
    color: colors.text,
    fontWeight: '500',
  },
  itemNameChecked: {
    textDecorationLine: 'line-through',
    color: colors.textMuted,
  },
  itemCategory: {
    fontSize: fontSize.xs,
    color: colors.textMuted,
    marginTop: 2,
  },
  itemQty: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    paddingBottom: spacing.xl,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  progress: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  completeButton: {
    backgroundColor: colors.success,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.lg,
    height: touchTarget.min,
    justifyContent: 'center',
  },
  completeButtonDisabled: {
    opacity: 0.4,
  },
  completeButtonText: {
    color: '#FFF',
    fontSize: fontSize.md,
    fontWeight: '600',
  },
});
