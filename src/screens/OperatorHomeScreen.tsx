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
import { getInventory, getItemsBelowPar } from '../lib/supabase';
import type { InventoryStatusItem } from '../types/sazed';
import { colors, spacing, fontSize, borderRadius, touchTarget } from '../constants/theme';
import { STATUS_COLORS } from '../types/sazed';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

interface Props {
  navigation: NativeStackNavigationProp<any>;
}

export default function OperatorHomeScreen({ navigation }: Props) {
  const { member, household } = useAuth();
  const [alertItems, setAlertItems] = useState<InventoryStatusItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    if (!household) return;
    try {
      const items = await getItemsBelowPar(household.id);
      setAlertItems(items);
    } catch (e) {
      console.error('Failed to load alert items:', e);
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

  const greeting = getGreeting(member?.name || 'there');

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <Text style={styles.greeting}>{greeting}</Text>

      {/* SOS MEAL BUTTON — The hero feature */}
      <TouchableOpacity
        style={styles.sosButton}
        activeOpacity={0.85}
        onPress={() => navigation.navigate('SOSMeal')}
      >
        <Text style={styles.sosEmoji}>🍳</Text>
        <Text style={styles.sosText}>SOS Meal</Text>
        <Text style={styles.sosSubtext}>What can I eat right now?</Text>
      </TouchableOpacity>

      {/* Quick Status */}
      {alertItems.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Needs Attention</Text>
          {alertItems.slice(0, 5).map((item) => (
            <View key={item.id} style={styles.alertRow}>
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: STATUS_COLORS[item.status] },
                ]}
              />
              <Text style={styles.alertName}>{item.name}</Text>
              <Text style={styles.alertQty}>
                {item.current_qty} {item.unit}
              </Text>
            </View>
          ))}
          {alertItems.length > 5 && (
            <Text style={styles.moreText}>+{alertItems.length - 5} more</Text>
          )}
        </View>
      )}

      {alertItems.length === 0 && (
        <View style={styles.allGood}>
          <Text style={styles.allGoodEmoji}>✨</Text>
          <Text style={styles.allGoodText}>Everything's stocked up!</Text>
        </View>
      )}
    </ScrollView>
  );
}

function getGreeting(name: string): string {
  const hour = new Date().getHours();
  if (hour < 12) return `Good morning, ${name}`;
  if (hour < 17) return `Hey, ${name}`;
  return `Good evening, ${name}`;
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
  sosButton: {
    backgroundColor: colors.accent,
    borderRadius: borderRadius.xl,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    marginBottom: spacing.xl,
    shadowColor: colors.accent,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
    minHeight: touchTarget.hero * 2,
    justifyContent: 'center',
  },
  sosEmoji: {
    fontSize: 48,
    marginBottom: spacing.sm,
  },
  sosText: {
    fontSize: fontSize.xxl,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  sosSubtext: {
    fontSize: fontSize.md,
    color: 'rgba(255,255,255,0.85)',
    marginTop: spacing.xs,
  },
  section: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    gap: spacing.sm,
  },
  sectionTitle: {
    fontSize: fontSize.lg,
    fontWeight: '600',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  alertRow: {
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
  alertName: {
    flex: 1,
    fontSize: fontSize.md,
    color: colors.text,
  },
  alertQty: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  moreText: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
    textAlign: 'center',
    paddingTop: spacing.xs,
  },
  allGood: {
    alignItems: 'center',
    paddingVertical: spacing.xxl,
  },
  allGoodEmoji: {
    fontSize: 48,
    marginBottom: spacing.sm,
  },
  allGoodText: {
    fontSize: fontSize.lg,
    color: colors.textSecondary,
  },
});
