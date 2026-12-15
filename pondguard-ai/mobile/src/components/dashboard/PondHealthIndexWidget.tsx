import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { ShieldCheck, ArrowUpRight } from 'lucide-react-native';
import Svg, { Path, Defs, LinearGradient, Stop } from 'react-native-svg';
import { Fonts } from '../../theme/typography';
import { WaterReading, PondProfile } from '../../types';

interface Props {
  pond?: PondProfile | null;
  reading?: WaterReading | null;
  onPress?: () => void;
}

export const PondHealthIndexWidget: React.FC<Props> = ({ pond, reading, onPress }) => {
  // Score calculation:
  // Base 100.
  // DO: deduct up to 40 if DO < 5.0
  // pH: deduct up to 35 if pH outside 6.5 - 8.5
  // NH3: deduct up to 25 if NH3 > 0.05
  let score = 100;

  if (reading) {
    if (reading.doMgL !== undefined && reading.doMgL !== null) {
      if (reading.doMgL < 3.0) score -= 40;
      else if (reading.doMgL < 5.0) score -= 20;
    }

    if (reading.ph !== undefined && reading.ph !== null) {
      if (reading.ph < 6.0 || reading.ph > 9.5) score -= 35;
      else if (reading.ph < 6.5 || reading.ph > 8.5) score -= 18;
    }

    if (reading.ammoniaMgL !== undefined && reading.ammoniaMgL !== null) {
      if (reading.ammoniaMgL > 0.10) score -= 25;
      else if (reading.ammoniaMgL > 0.05) score -= 15;
    }
  } else {
    score = 92; // Default baseline when waiting
  }

  const clampedScore = Math.max(0, Math.min(100, score));

  // Circular gauge setup (Reference image 75% dial style)
  const size = 110;
  const strokeWidth = 9;
  const radius = (size - strokeWidth) / 2;
  const cx = size / 2;
  const cy = size / 2;

  const startAngle = 135;
  const sweepAngle = 270;
  const currentAngle = startAngle + (clampedScore / 100) * sweepAngle;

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
  const largeArcFlag = (clampedScore / 100) * sweepAngle > 180 ? 1 : 0;
  const progressPath = `M ${startPt.x} ${startPt.y} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${progressEndPt.x} ${progressEndPt.y}`;

  const statusLabel =
    clampedScore >= 80 ? 'Optimal' : clampedScore >= 60 ? 'Moderate' : 'Critical';
  const statusColor =
    clampedScore >= 80 ? '#28B87A' : clampedScore >= 60 ? '#F5A623' : '#F04452';

  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.88}
      onPress={onPress}
    >
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <ShieldCheck size={16} color="#20B8D4" strokeWidth={2.4} />
          <Text style={styles.title}>Pond Health Index</Text>
        </View>
        <ArrowUpRight size={16} color="#84929E" />
      </View>

      <View style={styles.bodyRow}>
        {/* Neumorphic Dial */}
        <View style={[styles.dialWrap, { width: size, height: size }]}>
          <Svg width={size} height={size}>
            <Defs>
              <LinearGradient id="phiGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <Stop offset="0%" stopColor="#62D8E8" />
                <Stop offset="100%" stopColor="#20B8D4" />
              </LinearGradient>
            </Defs>

            {/* Track */}
            <Path
              d={trackPath}
              fill="none"
              stroke="#2D3748"
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />

            {/* Progress Arc */}
            <Path
              d={progressPath}
              fill="none"
              stroke="url(#phiGrad)"
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
          </Svg>

          {/* Dark Inner Core */}
          <View style={styles.innerCore}>
            <Text style={styles.scoreText}>{clampedScore}%</Text>
            <Text style={styles.scoreSub}>Score</Text>
          </View>
        </View>

        {/* Status Details */}
        <View style={styles.detailsCol}>
          <View style={[styles.statusBadge, { backgroundColor: `${statusColor}18` }]}>
            <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
            <Text style={[styles.statusText, { color: statusColor }]}>{statusLabel}</Text>
          </View>

          <Text style={styles.descText}>
            {clampedScore >= 80
              ? 'Water chemistry supports high biological growth and fish immunity.'
              : clampedScore >= 60
              ? 'Slight variance detected. Routine monitoring advised.'
              : 'Immediate intervention required to prevent fish mortality.'}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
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
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  titleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: '#202B35',
  },
  bodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  dialWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  innerCore: {
    position: 'absolute',
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: '#202832',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreText: {
    fontFamily: Fonts.bold,
    fontSize: 20,
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  scoreSub: {
    fontFamily: Fonts.regular,
    fontSize: 10,
    color: '#84929E',
    marginTop: -2,
  },
  detailsCol: {
    flex: 1,
    gap: 8,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 6,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontFamily: Fonts.semiBold,
    fontSize: 12,
  },
  descText: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    lineHeight: 17,
    color: '#84929E',
  },
});
