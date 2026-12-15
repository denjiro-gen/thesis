import React from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity, ViewStyle } from 'react-native';
import { Sparkles, AlertTriangle, AlertOctagon, CheckCircle2, Clock, Lightbulb } from 'lucide-react-native';
import { Colors } from '../theme/colors';
import { PondProfile, WaterReading, DeviceInfo, PondForecastData } from '../types';
import { evaluateAquaCondition, AquaPose, EvaluatedCondition } from '../services/conditionEvaluator';
import { useLanguage } from '../services/languageContext';

// ─── Avatar sprites: wink for good/neutral, worried for alerts ──────────────
export const AQUA_SPRITES = {
  happy:   require('../../assets/aqua-wink-nobg.png'), // Good condition — wink mascot
  tips:    require('../../assets/aqua-wink-nobg.png'), // Neutral / tip — wink mascot
  worried: require('../../assets/aqua-worried.png'),    // Warning & Critical
};

// Always match avatar to actual condition evaluation
function getAvatarForCondition(condition: 'Good' | 'Warning' | 'Critical'): any {
  if (condition === 'Critical') return AQUA_SPRITES.worried;
  if (condition === 'Warning')  return AQUA_SPRITES.worried;
  return AQUA_SPRITES.happy;
}

// ─────────────────────────────────────────────────────────────────────────────

interface AquaInsightProps {
  pond?: PondProfile | null;
  reading?: WaterReading | null;
  device?: DeviceInfo | null;
  forecast?: PondForecastData | null;
  title?: string;
  message?: string;
  action?: string;
  condition?: 'Good' | 'Warning' | 'Critical';
  pose?: AquaPose;
  onPress?: () => void;
  style?: ViewStyle;
  compact?: boolean;
}

export const AquaInsight: React.FC<AquaInsightProps> = ({
  pond,
  reading,
  device,
  forecast,
  title: propTitle,
  message: propMessage,
  action: propAction,
  condition: propCondition,
  pose: propPose,
  onPress,
  style,
  compact = false,
}) => {
  const { language } = useLanguage();
  let evalResult: EvaluatedCondition;
  if (propTitle && propCondition) {
    evalResult = {
      condition: propCondition,
      title: propTitle,
      message: propMessage || '',
      action: propAction,
      pose: propPose || (propCondition === 'Critical' ? 'alert' : propCondition === 'Warning' ? 'thinking' : 'happy'),
      priority: propCondition === 'Critical' ? 1 : propCondition === 'Warning' ? 5 : 6,
    };
  } else {
    evalResult = evaluateAquaCondition({ pond, reading, device, forecast, language });
  }

  const { condition, title, message, action, freshnessText, isStale } = evalResult;

  const isGood     = condition === 'Good';
  const isWarning  = condition === 'Warning';
  const isCritical = condition === 'Critical';

  const badgeColor = isGood ? Colors.good : isWarning ? Colors.warning : Colors.critical;
  const badgeBg    = isGood ? Colors.goodBg : isWarning ? Colors.warningBg : Colors.criticalBg;

  // Avatar always reflects actual condition — never lies
  const avatarSource = getAvatarForCondition(condition);

  return (
    <TouchableOpacity
      activeOpacity={onPress ? 0.85 : 1}
      onPress={onPress}
      style={[
        styles.card,
        isWarning  && styles.cardWarning,
        isCritical && styles.cardCritical,
        style,
      ]}
    >
      {/* ── Top badges row ── */}
      <View style={styles.topRow}>
        <View style={styles.badgeRow}>
          <View style={[styles.statusBadge, { backgroundColor: badgeBg }]}>
            {isGood ? (
              <CheckCircle2 size={12} color={badgeColor} />
            ) : isWarning ? (
              <AlertTriangle size={12} color={badgeColor} />
            ) : (
              <AlertOctagon size={12} color={badgeColor} />
            )}
            <Text style={[styles.statusBadgeText, { color: badgeColor }]}>
              {condition.toUpperCase()}
            </Text>
          </View>

          {pond ? (
            <View style={styles.speciesPill}>
              <Sparkles size={11} color={Colors.primary} />
              <Text style={styles.speciesPillText}>{pond.species || pond.primarySpecies || 'Pond'}</Text>
            </View>
          ) : null}
        </View>

        {freshnessText ? (
          <View style={styles.freshnessRow}>
            <Clock size={11} color={isStale ? Colors.warning : Colors.textMuted} />
            <Text style={[styles.freshnessText, isStale && { color: Colors.warning, fontWeight: '600' }]}>
              {freshnessText}
            </Text>
          </View>
        ) : null}
      </View>

      {/* ── Body: text + Aqua avatar ── */}
      <View style={styles.bodyRow}>
        <View style={styles.textCol}>
          <Text style={[
            styles.title,
            { color: isCritical ? Colors.critical : isWarning ? '#B86F00' : Colors.textPrimary },
          ]}>
            {title}
          </Text>

          <Text style={styles.message} numberOfLines={compact ? 2 : 4}>
            {message}
          </Text>

          {action ? (
            <View style={[styles.actionBox, isCritical && styles.actionBoxCritical]}>
              <Lightbulb size={13} color={isCritical ? Colors.critical : Colors.primary} />
              <Text style={[styles.actionText, isCritical && { color: Colors.critical }]}>
                {action}
              </Text>
            </View>
          ) : null}
        </View>

        {/* Aqua — sits at right edge, overlaps card bottom, NO circle container */}
        <Image
          source={avatarSource}
          style={styles.avatarImage}
          resizeMode="contain"
        />
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingTop: 14,
    paddingLeft: 16,
    paddingBottom: 0,
    paddingRight: 0,
    marginVertical: 6,
    borderWidth: 1,
    borderColor: '#E1EBF5',
    shadowColor: '#103B66',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.07,
    shadowRadius: 12,
    elevation: 4,
    overflow: 'hidden',
  },
  cardWarning: {
    borderColor: '#FEEBC8',
    backgroundColor: '#FFFCF7',
  },
  cardCritical: {
    borderColor: '#FED7D7',
    backgroundColor: '#FFF8F8',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  speciesPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EAF5FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  speciesPillText: {
    fontSize: 12,
    color: Colors.primary,
    fontWeight: '700',
  },
  freshnessRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  freshnessText: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '600',
  },
  bodyRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  textCol: {
    flex: 1,
    paddingRight: 6,
    paddingBottom: 14,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 4,
  },
  message: {
    fontSize: 14,
    color: '#334155',
    lineHeight: 20,
    marginBottom: 8,
    fontWeight: '500',
  },
  actionBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    backgroundColor: '#F0F7FF',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    marginTop: 2,
    borderWidth: 1,
    borderColor: '#D8E8F8',
  },
  actionBoxCritical: {
    backgroundColor: '#FFF0F0',
    borderColor: '#FECACA',
  },
  actionText: {
    fontSize: 13,
    color: Colors.primaryDark,
    fontWeight: '700',
    flex: 1,
    lineHeight: 18,
  },
  // Avatar — no wrapper, no circle, just image
  avatarImage: {
    width: 108,
    height: 120,
    marginBottom: 0,
    marginRight: -2,
    flexShrink: 0,
  },
});
