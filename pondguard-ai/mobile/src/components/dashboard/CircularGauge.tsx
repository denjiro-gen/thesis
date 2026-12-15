import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Path, Defs, LinearGradient, Stop, Circle } from 'react-native-svg';
import { Fonts } from '../../theme/typography';

interface Props {
  value: string | number;
  label: string;
  unit: string;
  status: 'Good' | 'Warning' | 'Critical';
  percent: number; // 0 - 100 progress around the circular gauge
  rangeLabel: string;
  icon?: React.ReactNode;
  size?: number;
}

export const CircularGauge: React.FC<Props> = ({
  value,
  label,
  unit,
  status,
  percent,
  rangeLabel,
  icon,
  size = 104,
}) => {
  const strokeWidth = 8;
  const radius = (size - strokeWidth) / 2;
  const cx = size / 2;
  const cy = size / 2;

  // 270 degree circular meter starting from -225 deg (bottom left) to 45 deg (bottom right)
  const startAngle = 135; // degrees from positive x-axis clockwise
  const sweepAngle = 270;
  const clampedPercent = Math.max(0, Math.min(100, percent));
  const currentAngle = startAngle + (clampedPercent / 100) * sweepAngle;

  // Polar to Cartesian coordinate converter
  const polarToCartesian = (centerX: number, centerY: number, r: number, angleInDegrees: number) => {
    const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180.0;
    return {
      x: centerX + r * Math.cos(angleInRadians),
      y: centerY + r * Math.sin(angleInRadians),
    };
  };

  const startPt = polarToCartesian(cx, cy, radius, startAngle);
  const endPt = polarToCartesian(cx, cy, radius, startAngle + sweepAngle);
  const trackPath = `M ${startPt.x} ${startPt.y} A ${radius} ${radius} 0 1 1 ${endPt.x} ${endPt.y}`;

  const progressEndPt = polarToCartesian(cx, cy, radius, currentAngle);
  const largeArcFlag = (clampedPercent / 100) * sweepAngle > 180 ? 1 : 0;
  const progressPath = `M ${startPt.x} ${startPt.y} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${progressEndPt.x} ${progressEndPt.y}`;

  // Palette mapped to status
  const statusColor =
    status === 'Good' ? '#28B87A' : status === 'Warning' ? '#F5A623' : '#F04452';
  const gradStart =
    status === 'Good' ? '#62D8E8' : status === 'Warning' ? '#FBBF24' : '#F87171';
  const gradEnd =
    status === 'Good' ? '#20B8D4' : status === 'Warning' ? '#F5A623' : '#F04452';

  const gradId = `gaugeGrad_${label.replace(/[^a-zA-Z0-9]/g, '')}`;

  return (
    <View style={styles.card}>
      {/* Parameter Label Header */}
      <View style={styles.headerRow}>
        <Text style={styles.paramLabel} numberOfLines={1}>
          {label}
        </Text>
      </View>

      {/* Neumorphic Dark Dial (Matching Reference Image) */}
      <View style={[styles.dialWrap, { width: size, height: size }]}>
        <Svg width={size} height={size}>
          <Defs>
            <LinearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor={gradStart} />
              <Stop offset="100%" stopColor={gradEnd} />
            </LinearGradient>
          </Defs>

          {/* Background track circle */}
          <Path
            d={trackPath}
            fill="none"
            stroke="#2D3748"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />

          {/* Dynamic Progress Arc */}
          {clampedPercent > 0 && (
            <Path
              d={progressPath}
              fill="none"
              stroke={`url(#${gradId})`}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
          )}
        </Svg>

        {/* Dark Inner Core with Large Bold Number */}
        <View style={styles.innerCore}>
          {icon && <View style={styles.iconWrap}>{icon}</View>}
          <Text style={styles.readingValue} numberOfLines={1}>
            {value}
          </Text>
          <Text style={styles.readingUnit}>{unit}</Text>
        </View>
      </View>

      {/* Status Pill Badge & Recommended Range */}
      <View style={styles.bottomMeta}>
        <View style={styles.statusPill}>
          <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
          <Text style={[styles.statusText, { color: statusColor }]}>{status}</Text>
        </View>
        <Text style={styles.rangeText}>{rangeLabel}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5EBEF',
    shadowColor: '#202B35',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  headerRow: {
    marginBottom: 8,
    alignItems: 'center',
  },
  paramLabel: {
    fontFamily: Fonts.semiBold,
    fontSize: 12.5,
    color: '#202B35',
    textAlign: 'center',
  },
  dialWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  innerCore: {
    position: 'absolute',
    width: 74,
    height: 74,
    borderRadius: 37,
    backgroundColor: '#202832', // Dark inner core matching reference image
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  iconWrap: {
    marginBottom: -2,
  },
  readingValue: {
    fontFamily: Fonts.bold,
    fontSize: 17,
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  readingUnit: {
    fontFamily: Fonts.medium,
    fontSize: 9.5,
    color: '#84929E',
    marginTop: -2,
  },
  bottomMeta: {
    alignItems: 'center',
    gap: 3,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statusDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  statusText: {
    fontFamily: Fonts.medium,
    fontSize: 11,
  },
  rangeText: {
    fontFamily: Fonts.regular,
    fontSize: 10,
    color: '#84929E',
  },
});
