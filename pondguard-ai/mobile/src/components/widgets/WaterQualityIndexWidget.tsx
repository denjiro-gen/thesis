import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Shield } from 'lucide-react-native';
import Svg, { Path, Defs, LinearGradient, Stop } from 'react-native-svg';
import { Fonts } from '../../theme/typography';
import { Colors } from '../../theme/colors';

interface Props {
  score?: number; // 0 - 100
  grade?: string; // Excellent, Good, Fair, Poor
  onPress?: () => void;
}

export const WaterQualityIndexWidget: React.FC<Props> = ({
  score = 92,
  grade = 'Excellent',
  onPress,
}) => {
  // Arc calculation for semi-circular gauge: 180 degrees arc (from 180 deg to 0 deg)
  const size = 120;
  const strokeWidth = 10;
  const radius = (size - strokeWidth) / 2;
  const cx = size / 2;
  const cy = size / 2 + 10;

  // Background track path: semi-circle from left (cx - radius, cy) to right (cx + radius, cy)
  const trackPath = `M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`;

  // Progress arc angle based on score (clamped 0 to 100)
  const clampedScore = Math.max(0, Math.min(100, score));
  const angle = Math.PI - (clampedScore / 100) * Math.PI;
  const progressX = cx + radius * Math.cos(angle);
  const progressY = cy - radius * Math.sin(angle);
  const largeArcFlag = clampedScore > 50 ? 1 : 0;
  const progressPath = `M ${cx - radius} ${cy} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${progressX} ${progressY}`;

  const gradeColor =
    grade === 'Excellent' || grade === 'Good'
      ? '#10B981'
      : grade === 'Fair'
        ? '#F59E0B'
        : '#EF4444';

  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.88}
      onPress={onPress}
    >
      <Text style={styles.title}>Water Quality Index</Text>

      {/* Circular Gauge */}
      <View style={styles.gaugeContainer}>
        <Svg width={size} height={size * 0.65} style={styles.svg}>
          <Defs>
            <LinearGradient id="wqiGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <Stop offset="0%" stopColor="#1677E8" />
              <Stop offset="60%" stopColor="#0EA5E9" />
              <Stop offset="100%" stopColor="#10B981" />
            </LinearGradient>
          </Defs>

          {/* Background track */}
          <Path
            d={trackPath}
            fill="none"
            stroke="#E2E8F0"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />

          {/* Value Progress */}
          {clampedScore > 0 && (
            <Path
              d={progressPath}
              fill="none"
              stroke="url(#wqiGrad)"
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
          )}
        </Svg>

        {/* Text Inside Gauge */}
        <View style={styles.centerTextWrap}>
          <Text style={styles.scoreText}>{Math.round(clampedScore)}%</Text>
          <Text style={[styles.gradeText, { color: gradeColor }]}>{grade}</Text>
          <Text style={styles.subText}>Pond Health</Text>
        </View>
      </View>

      {/* Bottom Brand Row */}
      <View style={styles.brandRow}>
        <Shield size={16} color="#1677E8" strokeWidth={2.2} />
        <Text style={styles.brandText}>PondGuard AI</Text>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    justifyContent: 'space-between',
    minHeight: 140,
  },
  title: {
    fontFamily: Fonts.bold,
    fontSize: 13,
    color: '#0F172A',
    textAlign: 'center',
  },
  gaugeContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginVertical: 4,
    height: 75,
  },
  svg: {
    position: 'absolute',
    top: -5,
  },
  centerTextWrap: {
    alignItems: 'center',
    marginTop: 14,
  },
  scoreText: {
    fontFamily: Fonts.bold,
    fontSize: 18,
    color: '#0F172A',
    lineHeight: 22,
  },
  gradeText: {
    fontFamily: Fonts.bold,
    fontSize: 11,
    marginTop: 1,
  },
  subText: {
    fontFamily: Fonts.regular,
    fontSize: 9,
    color: '#94A3B8',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: '#F8FAFC',
  },
  brandText: {
    fontFamily: Fonts.semiBold,
    fontSize: 11,
    color: '#1677E8',
  },
});
