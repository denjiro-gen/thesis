import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Colors } from '../theme/colors';

interface CircularGaugeProps {
  label: string;
  value: number | string;
  unit?: string;
  statusText: string;
  statusType?: 'good' | 'warning' | 'critical' | 'neutral';
  minVal?: number;
  maxVal?: number;
  currentNum?: number;
  gaugeColor?: string;
  size?: number;
}

export const CircularGauge: React.FC<CircularGaugeProps> = ({
  label,
  value,
  unit,
  statusText,
  statusType = 'good',
  minVal = 0,
  maxVal = 10,
  currentNum,
  gaugeColor = Colors.primary,
  size = 145,
}) => {
  const strokeWidth = 10;
  const radius = (size - strokeWidth * 2) / 2;
  const cx = size / 2;
  const cy = size / 2 + 5;

  // Arc angles (in degrees): from 140° to 400° (260 degree arc)
  const startAngle = 140;
  const totalArc = 260;

  // Calculate percentage (0 to 1)
  const num = typeof currentNum === 'number' ? currentNum : typeof value === 'number' ? value : parseFloat(String(value)) || 0;
  const ratio = Math.max(0, Math.min(1, (num - minVal) / Math.max(maxVal - minVal, 1)));
  const progressAngle = startAngle + ratio * totalArc;

  const polarToCartesian = (centerX: number, centerY: number, r: number, angleInDegrees: number) => {
    const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180.0;
    return {
      x: centerX + r * Math.cos(angleInRadians),
      y: centerY + r * Math.sin(angleInRadians),
    };
  };

  const describeArc = (x: number, y: number, r: number, startAng: number, endAng: number) => {
    const start = polarToCartesian(x, y, r, endAng);
    const end = polarToCartesian(x, y, r, startAng);
    const largeArcFlag = endAng - startAng <= 180 ? '0' : '1';
    return ['M', start.x, start.y, 'A', r, r, 0, largeArcFlag, 0, end.x, end.y].join(' ');
  };

  const bgPath = describeArc(cx, cy, radius, startAngle, startAngle + totalArc);
  const fgPath = ratio > 0.01 ? describeArc(cx, cy, radius, startAngle, progressAngle) : '';

  const statusBg =
    statusType === 'good'
      ? Colors.goodBg
      : statusType === 'warning'
      ? Colors.warningBg
      : statusType === 'critical'
      ? Colors.criticalBg
      : '#F1F5F9';

  const statusColor =
    statusType === 'good'
      ? Colors.good
      : statusType === 'warning'
      ? Colors.warning
      : statusType === 'critical'
      ? Colors.critical
      : Colors.textSecondary;

  return (
    <View style={styles.card}>
      <Text style={styles.label}>{label}</Text>

      <View style={[styles.gaugeWrap, { width: size, height: size * 0.85 }]}>
        <Svg width={size} height={size}>
          {/* Background Track */}
          <Path
            d={bgPath}
            fill="none"
            stroke="#EAF2FA"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />
          {/* Active Value Arc */}
          {fgPath ? (
            <Path
              d={fgPath}
              fill="none"
              stroke={gaugeColor}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
          ) : null}
        </Svg>

        {/* Center Value */}
        <View style={styles.centerTextWrap}>
          <Text style={styles.valText}>{value}</Text>
          {unit ? <Text style={styles.unitText}>{unit}</Text> : null}
        </View>

        {/* Arc Ends Labels */}
        <Text style={[styles.limitText, styles.minLimit]}>{minVal}</Text>
        <Text style={[styles.limitText, styles.maxLimit]}>{maxVal}</Text>
      </View>

      {/* Status Pill Badge */}
      <View style={[styles.pillBadge, { backgroundColor: statusBg }]}>
        <Text style={[styles.pillBadgeText, { color: statusColor }]}>{statusText}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#718096',
    marginBottom: 4,
  },
  gaugeWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerTextWrap: {
    position: 'absolute',
    top: '36%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  valText: {
    fontSize: 24,
    fontWeight: '800',
    color: '#172B43',
    letterSpacing: -0.5,
  },
  unitText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#718096',
  },
  limitText: {
    position: 'absolute',
    bottom: 2,
    fontSize: 10,
    color: '#A0AEC0',
    fontWeight: '600',
  },
  minLimit: {
    left: 14,
  },
  maxLimit: {
    right: 14,
  },
  pillBadge: {
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderRadius: 12,
    marginTop: 6,
  },
  pillBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
});
