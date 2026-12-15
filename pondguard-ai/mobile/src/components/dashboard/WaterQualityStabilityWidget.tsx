import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Activity } from 'lucide-react-native';
import Svg, { Path, Defs, LinearGradient, Stop } from 'react-native-svg';
import { Fonts } from '../../theme/typography';
import { WaterReading } from '../../types';

interface Props {
  reading?: WaterReading | null;
}

export const WaterQualityStabilityWidget: React.FC<Props> = ({ reading }) => {
  // Stability Score 0 - 100%
  // Calculated from deviation from nominal midpoints:
  // Nominal pH: 7.5 (tolerance +-1.0)
  // Nominal DO: 6.5 (tolerance +-1.5)
  // Nominal NH3: 0.02 (tolerance +-0.03)
  let stability = 95;

  if (reading) {
    if (reading.ph !== undefined && reading.ph !== null) {
      const phDiff = Math.abs(reading.ph - 7.5);
      stability -= Math.min(30, phDiff * 15);
    }
    if (reading.doMgL !== undefined && reading.doMgL !== null) {
      const doDiff = Math.max(0, 6.0 - reading.doMgL);
      stability -= Math.min(35, doDiff * 10);
    }
    if (reading.ammoniaMgL !== undefined && reading.ammoniaMgL !== null) {
      const nh3Diff = Math.max(0, reading.ammoniaMgL - 0.02);
      stability -= Math.min(35, nh3Diff * 400);
    }
  }

  const clampedScore = Math.max(0, Math.min(100, Math.round(stability)));

  // Half-circle arc
  const size = 80;
  const strokeWidth = 7;
  const radius = (size - strokeWidth) / 2;
  const cx = size / 2;
  const cy = size / 2 + 6;

  const trackPath = `M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`;

  const angle = Math.PI - (clampedScore / 100) * Math.PI;
  const progressX = cx + radius * Math.cos(angle);
  const progressY = cy - radius * Math.sin(angle);
  const progressPath = `M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${progressX} ${progressY}`;

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Activity size={14} color="#62D8E8" strokeWidth={2.4} />
        <Text style={styles.title}>Water Stability</Text>
      </View>

      <View style={styles.contentRow}>
        <View style={styles.svgWrap}>
          <Svg width={size} height={size * 0.6}>
            <Defs>
              <LinearGradient id="stabGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <Stop offset="0%" stopColor="#20B8D4" />
                <Stop offset="100%" stopColor="#28B87A" />
              </LinearGradient>
            </Defs>
            <Path
              d={trackPath}
              fill="none"
              stroke="#E5EBEF"
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
            {clampedScore > 0 && (
              <Path
                d={progressPath}
                fill="none"
                stroke="url(#stabGrad)"
                strokeWidth={strokeWidth}
                strokeLinecap="round"
              />
            )}
          </Svg>
        </View>

        <View style={styles.infoCol}>
          <Text style={styles.scoreVal}>{clampedScore}%</Text>
          <Text style={styles.scoreLabel}>
            {clampedScore >= 85 ? 'High Stability' : clampedScore >= 65 ? 'Moderate Flux' : 'High Drift'}
          </Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E5EBEF',
    shadowColor: '#202B35',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  title: {
    fontFamily: Fonts.semiBold,
    fontSize: 12.5,
    color: '#202B35',
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  svgWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoCol: {
    alignItems: 'flex-end',
  },
  scoreVal: {
    fontFamily: Fonts.bold,
    fontSize: 18,
    color: '#202B35',
    letterSpacing: -0.5,
  },
  scoreLabel: {
    fontFamily: Fonts.medium,
    fontSize: 10.5,
    color: '#28B87A',
  },
});
