import React from 'react';
import { View, Text, Image, StyleSheet, TouchableOpacity, ViewStyle } from 'react-native';
import { Sparkles, Lightbulb, CheckCircle2, AlertTriangle, Plus } from 'lucide-react-native';
import { Colors } from '../theme/colors';

// ─── Official Aqua avatar sprites ────────────────────────────────────────────
export const AQUA_SPRITES = {
  happy:   require('../../assets/aqua-wink-nobg.png'), // Good ✅ — wink mascot
  tips:    require('../../assets/aqua-wink-nobg.png'), // Neutral / tip 💡 — wink mascot
  worried: require('../../assets/aqua-worried.png'),    // Warning / Critical ⚠️
};

function spriteFor(condition?: 'Good' | 'Warning' | 'Critical') {
  if (condition === 'Critical' || condition === 'Warning') return AQUA_SPRITES.worried;
  if (condition === 'Good') return AQUA_SPRITES.happy;
  return AQUA_SPRITES.tips;
}

// ─────────────────────────────────────────────────────────────────────────────
// AquaAvatar  — compact avatar with status indicator dot
// ─────────────────────────────────────────────────────────────────────────────
interface AvatarProps {
  size?: number;
  status?: 'good' | 'warning' | 'critical' | 'neutral';
  condition?: 'Good' | 'Warning' | 'Critical';
  style?: ViewStyle;
}

export const AquaAvatar: React.FC<AvatarProps> = ({
  size = 56,
  status = 'good',
  condition,
  style,
}) => {
  const dotColor =
    status === 'good'     ? Colors.good :
    status === 'warning'  ? Colors.warning :
    status === 'critical' ? Colors.critical :
    Colors.primary;

  const effectiveCondition: 'Good' | 'Warning' | 'Critical' | undefined =
    condition ??
    (status === 'good' ? 'Good' : status === 'warning' ? 'Warning' : status === 'critical' ? 'Critical' : undefined);

  return (
    <View style={[{ width: size, height: size, position: 'relative' }, style]}>
      <Image
        source={spriteFor(effectiveCondition)}
        style={{ width: size, height: size }}
        resizeMode="contain"
      />
      <View
        style={[
          styles.statusDot,
          {
            backgroundColor: dotColor,
            width: Math.max(10, size * 0.2),
            height: Math.max(10, size * 0.2),
            borderRadius: Math.max(5, size * 0.1),
          },
        ]}
      />
    </View>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// AquaConditionCard — large card with avatar on the right
// ─────────────────────────────────────────────────────────────────────────────
interface ConditionCardProps {
  condition?: 'Good' | 'Warning' | 'Critical';
  title?: string;
  subtitle?: string;
  speciesName?: string;
  onPress?: () => void;
  style?: ViewStyle;
}

export const AquaConditionCard: React.FC<ConditionCardProps> = ({
  condition = 'Good',
  title,
  subtitle,
  speciesName,
  onPress,
  style,
}) => {
  const isGood     = condition === 'Good';
  const isWarning  = condition === 'Warning';
  const isCritical = condition === 'Critical';

  const conditionColor = isGood ? Colors.good : isWarning ? Colors.warning : Colors.critical;
  const defaultSubtitle = isGood
    ? `${speciesName || 'Your fish'} environment is healthy!`
    : isWarning
    ? `Water quality needs attention for ${speciesName || 'your fish'}.`
    : `Critical hazard! Check aeration immediately.`;

  return (
    <TouchableOpacity
      activeOpacity={onPress ? 0.88 : 1}
      onPress={onPress}
      style={[
        styles.conditionCard,
        isWarning  && styles.conditionCardWarning,
        isCritical && styles.conditionCardCritical,
        style,
      ]}
    >
      <View style={styles.conditionTextCol}>
        <View style={styles.conditionHeaderRow}>
          <Text style={styles.conditionMetaLabel}>Overall Condition</Text>
          <View
            style={[
              styles.statusBadge,
              { backgroundColor: isGood ? Colors.goodBg : isWarning ? Colors.warningBg : Colors.criticalBg },
            ]}
          >
            <Text style={[styles.statusBadgeText, { color: conditionColor }]}>{condition}</Text>
          </View>
        </View>

        <Text style={[styles.conditionTitle, { color: conditionColor }]}>
          {title || condition}
        </Text>

        <Text style={styles.conditionSubtitle}>
          {subtitle || defaultSubtitle}
        </Text>

        {speciesName ? (
          <View style={styles.speciesPill}>
            <Sparkles size={11} color={Colors.primary} />
            <Text style={styles.speciesPillText}>Species: {speciesName}</Text>
          </View>
        ) : null}
      </View>

      {/* Aqua — no circle, overflows bottom naturally */}
      <Image
        source={spriteFor(condition)}
        style={styles.conditionMascot}
        resizeMode="contain"
      />
    </TouchableOpacity>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// AquaSpeechBubble — small speech bubble card with Aqua on left
// ─────────────────────────────────────────────────────────────────────────────
interface SpeechBubbleProps {
  message: string;
  type?: 'tip' | 'guidance' | 'success' | 'alert';
  condition?: 'Good' | 'Warning' | 'Critical';
  pose?: string;
  style?: ViewStyle;
}

export const AquaSpeechBubble: React.FC<SpeechBubbleProps> = ({
  message,
  type = 'guidance',
  condition,
  pose,
  style,
}) => {
  const icon =
    type === 'tip'     ? <Lightbulb size={16} color={Colors.primary} /> :
    type === 'success' ? <CheckCircle2 size={16} color={Colors.good} /> :
    type === 'alert'   ? <AlertTriangle size={16} color={Colors.critical} /> :
    <Sparkles size={16} color={Colors.primary} />;

  const effectiveCondition: 'Good' | 'Warning' | 'Critical' | undefined =
    condition ??
    (type === 'success' ? 'Good' : type === 'alert' ? 'Critical' : undefined);

  // tip/guidance shows Aqua with tips sprite; worried for alerts
  const imageSource =
    effectiveCondition ? spriteFor(effectiveCondition) :
    (pose === 'alert' || pose === 'worried') ? AQUA_SPRITES.worried :
    (type === 'tip' || type === 'guidance' || pose === 'thinking') ? AQUA_SPRITES.tips :
    AQUA_SPRITES.happy;

  return (
    <View style={[styles.bubbleCard, style]}>
      <Image
        source={imageSource}
        style={styles.bubbleAvatar}
        resizeMode="contain"
      />
      <View style={styles.bubbleContent}>
        <View style={styles.bubbleHeaderRow}>
          {icon}
          <Text style={styles.bubbleLabel}>
            {type === 'tip'     ? 'Aqua Tip' :
             type === 'success' ? 'Aqua Confirmed' :
             type === 'alert'   ? 'Aqua Warning' :
             'Aqua Assistant'}
          </Text>
        </View>
        <Text style={styles.bubbleText}>{message}</Text>
      </View>
    </View>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// AquaEmptyState — empty page placeholder
// ─────────────────────────────────────────────────────────────────────────────
interface EmptyStateProps {
  title?: string;
  subtitle?: string;
  buttonText?: string;
  onPressButton?: () => void;
  style?: ViewStyle;
}

export const AquaEmptyState: React.FC<EmptyStateProps> = ({
  title = 'No pond yet?',
  subtitle = "Let's create your first pond.",
  buttonText = 'Create Pond',
  onPressButton,
  style,
}) => {
  return (
    <View style={[styles.emptyContainer, style]}>
      <View style={styles.emptyTextCol}>
        <Text style={styles.emptyTitle}>{title}</Text>
        <Text style={styles.emptySubtitle}>{subtitle}</Text>
        {onPressButton ? (
          <TouchableOpacity style={styles.emptyButton} onPress={onPressButton} activeOpacity={0.85}>
            <Plus size={16} color="#FFFFFF" strokeWidth={2.5} />
            <Text style={styles.emptyButtonText}>{buttonText}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
      <Image source={AQUA_SPRITES.tips} style={styles.emptyMascot} resizeMode="contain" />
    </View>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  statusDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },

  // ── ConditionCard ──────────────────────────────────────────────────────────
  conditionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingTop: 16,
    paddingLeft: 16,
    paddingBottom: 0,
    paddingRight: 0,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginVertical: 8,
    borderWidth: 1,
    borderColor: '#E1EBF5',
    shadowColor: '#103B66',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.07,
    shadowRadius: 12,
    elevation: 4,
    overflow: 'hidden',
  },
  conditionCardWarning: {
    borderColor: '#FEEBC8',
    backgroundColor: '#FFFCF7',
  },
  conditionCardCritical: {
    borderColor: '#FED7D7',
    backgroundColor: '#FFF8F8',
  },
  conditionTextCol: {
    flex: 1,
    paddingRight: 8,
    paddingBottom: 16,
  },
  conditionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  conditionMetaLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1677E8',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  conditionTitle: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
    marginBottom: 4,
  },
  conditionSubtitle: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 18,
    marginBottom: 8,
  },
  speciesPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EAF5FF',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  speciesPillText: {
    fontSize: 11,
    color: Colors.primary,
    fontWeight: '600',
  },
  conditionMascot: {
    width: 110,
    height: 120,
    marginRight: -2,
    flexShrink: 0,
  },

  // ── SpeechBubble ───────────────────────────────────────────────────────────
  bubbleCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E1EBF5',
    shadowColor: '#103B66',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  bubbleAvatar: {
    width: 52,
    height: 58,
    marginRight: 12,
    flexShrink: 0,
  },
  bubbleContent: {
    flex: 1,
  },
  bubbleHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 3,
  },
  bubbleLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  bubbleText: {
    fontSize: 13,
    color: Colors.textPrimary,
    lineHeight: 18,
  },

  // ── EmptyState ─────────────────────────────────────────────────────────────
  emptyContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 12,
    borderWidth: 1,
    borderColor: '#E1EBF5',
    shadowColor: '#103B66',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  emptyTextCol: {
    flex: 1,
    paddingRight: 12,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginBottom: 12,
  },
  emptyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  emptyButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  emptyMascot: {
    width: 88,
    height: 96,
    flexShrink: 0,
  },
});
