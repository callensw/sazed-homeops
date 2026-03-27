import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  RefreshControl,
} from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import { getInventory, getUnreadNotifications } from '../lib/supabase';
import type { InventoryStatusItem, Notification } from '../types/sazed';
import { colors, spacing, fontSize, borderRadius } from '../constants/theme';
import { STATUS_COLORS } from '../types/sazed';

export default function OpsHomeScreen() {
  const { member, household } = useAuth();
  const [inventory, setInventory] = useState<InventoryStatusItem[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    if (!household || !member) return;
    try {
      const [inv, notifs] = await Promise.all([
        getInventory(household.id),
        getUnreadNotifications(member.id),
      ]);
      setInventory(inv);
      setNotifications(notifs);
    } catch (e) {
      console.error('Failed to load ops data:', e);
    }
  }, [household, member]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }, [loadData]);

  const criticalCount = inventory.filter((i) => i.status === 'critical').length;
  const warningCount = inventory.filter(
    (i) => i.status === 'warning' || i.status === 'low'
  ).length;
  const okCount = inventory.filter((i) => i.status === 'ok').length;
  const totalItems = inventory.length;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <Text style={styles.greeting}>Ops Dashboard</Text>

      {/* Status Cards */}
      <View style={styles.cardRow}>
        <View style={[styles.card, { borderLeftColor: colors.critical }]}>
          <Text style={styles.cardNumber}>{criticalCount}</Text>
          <Text style={styles.cardLabel}>Critical</Text>
        </View>
        <View style={[styles.card, { borderLeftColor: colors.warning }]}>
          <Text style={styles.cardNumber}>{warningCount}</Text>
          <Text style={styles.cardLabel}>Low</Text>
        </View>
        <View style={[styles.card, { borderLeftColor: colors.success }]}>
          <Text style={styles.cardNumber}>{okCount}</Text>
          <Text style={styles.cardLabel}>Stocked</Text>
        </View>
      </View>

      {/* Notifications */}
      {notifications.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Alerts ({notifications.length})
          </Text>
          {notifications.slice(0, 5).map((n) => (
            <View key={n.id} style={styles.notifRow}>
              <Text style={styles.notifTitle}>{n.title}</Text>
              <Text style={styles.notifMessage} numberOfLines={2}>
                {n.message}
              </Text>
            </View>
          ))}
        </View>
      )}

      {/* Items needing attention */}
      {criticalCount + warningCount > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Needs Restocking</Text>
          {inventory
            .filter((i) => i.status !== 'ok')
            .map((item) => (
              <View key={item.id} style={styles.itemRow}>
                <View
                  style={[
                    styles.statusDot,
                    { backgroundColor: STATUS_COLORS[item.status] },
                  ]}
                />
                <View style={styles.itemInfo}>
                  <Text style={styles.itemName}>{item.name}</Text>
                  <Text style={styles.itemMeta}>
                    {item.current_qty}/{item.par_level} {item.unit}
                    {item.days_remaining
                      ? ` · ~${item.days_remaining}d left`
                      : ''}
                  </Text>
                </View>
              </View>
            ))}
        </View>
      )}

      {criticalCount + warningCount === 0 && (
        <View style={styles.allGood}>
          <Text style={styles.allGoodText}>All {totalItems} items stocked</Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    paddingTop: spacing.md,
  },
  greeting: {
    fontSize: fontSize.xl,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.lg,
  },
  cardRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  card: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    borderLeftWidth: 4,
  },
  cardNumber: {
    fontSize: fontSize.xxl,
    fontWeight: '700',
    color: colors.text,
  },
  cardLabel: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    fontWeight: '500',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  section: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  sectionTitle: {
    fontSize: fontSize.lg,
    fontWeight: '600',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  notifRow: {
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  notifTitle: {
    fontSize: fontSize.md,
    fontWeight: '600',
    color: colors.text,
  },
  notifMessage: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    marginTop: 2,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.xs,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: spacing.sm,
  },
  itemInfo: {
    flex: 1,
  },
  itemName: {
    fontSize: fontSize.md,
    color: colors.text,
  },
  itemMeta: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  allGood: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
  },
  allGoodText: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
  },
});
