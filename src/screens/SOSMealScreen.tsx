import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useAuth } from '../contexts/AuthContext';
import { requestSOSMeal, markMealMade } from '../lib/supabase';
import type { SOSMealResponse, SOSMealSuggestion } from '../types/sazed';
import { EFFORT_LABELS, EFFORT_EMOJIS } from '../types/sazed';
import { colors, spacing, fontSize, borderRadius, touchTarget } from '../constants/theme';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

interface Props {
  navigation: NativeStackNavigationProp<any>;
}

export default function SOSMealScreen({ navigation }: Props) {
  const { member, household } = useAuth();
  const [loading, setLoading] = useState(true);
  const [response, setResponse] = useState<SOSMealResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchMeals();
  }, []);

  async function fetchMeals() {
    if (!household || !member) return;
    setLoading(true);
    setError(null);
    try {
      const result = await requestSOSMeal(household.id, member.id);
      setResponse(result);
    } catch (e: any) {
      setError(e.message || 'Failed to get meal suggestions');
    } finally {
      setLoading(false);
    }
  }

  async function handleMadeThis(meal: SOSMealSuggestion) {
    if (!household || !member) return;

    if (meal.meal_id) {
      try {
        await markMealMade(meal.meal_id, household.id, member.id);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        Alert.alert('Nice!', 'Pantry updated. You got this. 💛', [
          { text: 'OK', onPress: () => navigation.goBack() },
        ]);
      } catch (e: any) {
        Alert.alert('Error', e.message);
      }
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert('Enjoy!', 'We didn\'t auto-update pantry for this one since it\'s a custom suggestion.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    }
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={styles.loadingText}>Sazed is checking your pantry...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorEmoji}>😵</Text>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={fetchMeals}>
          <Text style={styles.retryText}>Try Again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {response?.encouragement && (
        <Text style={styles.encouragement}>{response.encouragement}</Text>
      )}

      {response?.meals.map((meal, index) => (
        <View key={index} style={styles.mealCard}>
          <View style={styles.mealHeader}>
            <Text style={styles.mealEmoji}>
              {EFFORT_EMOJIS[meal.effort_tier] || '🍽️'}
            </Text>
            <View style={styles.mealHeaderInfo}>
              <Text style={styles.mealName}>{meal.name}</Text>
              <Text style={styles.mealMeta}>
                {meal.prep_minutes}min · {EFFORT_LABELS[meal.effort_tier] || `Tier ${meal.effort_tier}`}
              </Text>
            </View>
          </View>

          <Text style={styles.mealInstructions}>{meal.instructions}</Text>

          {meal.ingredients_used.length > 0 && (
            <Text style={styles.mealIngredients}>
              Uses: {meal.ingredients_used.join(', ')}
            </Text>
          )}

          <TouchableOpacity
            style={styles.madeThisButton}
            onPress={() => handleMadeThis(meal)}
            activeOpacity={0.8}
          >
            <Text style={styles.madeThisText}>I made this ✓</Text>
          </TouchableOpacity>
        </View>
      ))}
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
    paddingBottom: spacing.xxl,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.md,
  },
  loadingText: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
  },
  errorContainer: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
    gap: spacing.md,
  },
  errorEmoji: {
    fontSize: 48,
  },
  errorText: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  retryButton: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.xl,
    height: touchTarget.min,
    justifyContent: 'center',
  },
  retryText: {
    color: '#FFF',
    fontSize: fontSize.md,
    fontWeight: '600',
  },
  encouragement: {
    fontSize: fontSize.lg,
    color: colors.accent,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: spacing.lg,
    fontStyle: 'italic',
  },
  mealCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  mealHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  mealEmoji: {
    fontSize: 36,
  },
  mealHeaderInfo: {
    flex: 1,
  },
  mealName: {
    fontSize: fontSize.lg,
    fontWeight: '700',
    color: colors.text,
  },
  mealMeta: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    marginTop: 2,
  },
  mealInstructions: {
    fontSize: fontSize.md,
    color: colors.text,
    lineHeight: 22,
  },
  mealIngredients: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
    fontStyle: 'italic',
  },
  madeThisButton: {
    backgroundColor: colors.success,
    borderRadius: borderRadius.md,
    height: touchTarget.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: spacing.xs,
  },
  madeThisText: {
    color: '#FFF',
    fontSize: fontSize.lg,
    fontWeight: '700',
  },
});
