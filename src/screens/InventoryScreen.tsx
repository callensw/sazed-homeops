import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SectionList,
  RefreshControl,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useAuth } from '../contexts/AuthContext';
import { getInventory, adjustItem, subscribeToInventory } from '../lib/supabase';
import type { InventoryStatusItem, InventoryGroup } from '../types/sazed';
import { STATUS_COLORS } from '../types/sazed';
import { colors, spacing, fontSize, borderRadius, touchTarget } from '../constants/theme';

export default function InventoryScreen() {
  const { member, household } = useAuth();
  const [groups, setGroups] = useState<{ title: string; icon: string; data: InventoryStatusItem[] }[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    if (!household) return;
    try {
      const items = await getInventory(household.id);
      const grouped = new Map<string, { icon: string; items: InventoryStatusItem[] }>();

      for (const item of items) {
        const cat = item.category_name || 'Other';
        const icon = item.category_icon || '📦';
        if (!grouped.has(cat)) grouped.set(cat, { icon, items: [] });
        grouped.get(cat)!.items.push(item);
      }

      const sections = Array.from(grouped.entries()).map(([title, { icon, items }]) => ({
        title: `${icon} ${title}`,
        icon,
        data: items,
      }));

      setGroups(sections);
    } catch (e) {
      console.error('Failed to load inventory:', e);
    }
  }, [household]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Realtime subscription
  useEffect(() => {
    if (!household) return;
    const channel = subscribeToInventory(household.id, () => {
      loadData();
    });
    return () => {
      channel.unsubscribe();
    };
  }, [household, loadData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }, [loadData]);

  async function handleAdjust(item: InventoryStatusItem, delta: number) {
    if (!household || !member) return;
    const newQty = item.current_qty + delta;
    if (newQty < 0) return;

    // Optimistic update
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    try {
      await adjustItem(
        item.id,
        household.id,
        delta,
        delta > 0 ? 'restock' : 'consume',
        member.id
      );
      await loadData();
    } catch (e) {
      console.error('Adjust failed:', e);
    }
  }

  const renderItem = ({ item }: { item: InventoryStatusItem }) => (
    <View style={styles.itemRow}>
      <View style={[styles.statusBar, { backgroundColor: STATUS_COLORS[item.status] }]} />
      <View style={styles.itemInfo}>
        <Text style={styles.itemName}>{item.name}</Text>
        <Text style={styles.itemMeta}>
          Par: {item.par_level} {item.unit}
          {item.days_remaining ? ` · ~${item.days_remaining}d` : ''}
        </Text>
      </View>
      <View style={styles.qtyControls}>
        <TouchableOpacity
          style={styles.qtyButton}
          onPress={() => handleAdjust(item, -1)}
          activeOpacity={0.7}
        >
          <Text style={styles.qtyButtonText}>−</Text>
        </TouchableOpacity>
        <Text style={styles.qtyValue}>
          {item.current_qty}
        </Text>
        <TouchableOpacity
          style={styles.qtyButton}
          onPress={() => handleAdjust(item, 1)}
          activeOpacity={0.7}
        >
          <Text style={styles.qtyButtonText}>+</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderSectionHeader = ({ section }: { section: { title: string } }) => (
    <Text style={styles.sectionHeader}>{section.title}</Text>
  );

  return (
    <SectionList
      style={styles.container}
      contentContainerStyle={styles.content}
      sections={groups}
      keyExtractor={(item) => item.id}
      renderItem={renderItem}
      renderSectionHeader={renderSectionHeader}
      stickySectionHeadersEnabled={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      ListEmptyComponent={
        <View style={styles.empty}>
          <Text style={styles.emptyText}>No items yet</Text>
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },
  sectionHeader: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    color: colors.text,
    paddingVertical: spacing.sm,
    paddingTop: spacing.lg,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    marginBottom: spacing.sm,
    overflow: 'hidden',
  },
  statusBar: {
    width: 4,
    alignSelf: 'stretch',
  },
  itemInfo: {
    flex: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  itemName: {
    fontSize: fontSize.md,
    fontWeight: '500',
    color: colors.text,
  },
  itemMeta: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    marginTop: 2,
  },
  qtyControls: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: spacing.sm,
    gap: spacing.xs,
  },
  qtyButton: {
    width: touchTarget.min,
    height: touchTarget.min,
    borderRadius: borderRadius.sm,
    backgroundColor: colors.borderLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  qtyButtonText: {
    fontSize: fontSize.xl,
    fontWeight: '600',
    color: colors.primary,
    lineHeight: fontSize.xl + 2,
  },
  qtyValue: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    color: colors.text,
    minWidth: 32,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  empty: {
    alignItems: 'center',
    paddingVertical: spacing.xxl,
  },
  emptyText: {
    fontSize: fontSize.md,
    color: colors.textMuted,
  },
});
