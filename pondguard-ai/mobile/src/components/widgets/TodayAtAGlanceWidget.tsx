import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Droplets, Wind, ShieldAlert, Sparkles } from 'lucide-react-native';
import Svg, { Path, Defs, LinearGradient, Stop } from 'react-native-svg';
import { Fonts } from '../../theme/typography';
import { Colors } from '../../theme/colors';
import { WaterReading } from '../../types';

interface Props {
  reading?: WaterReading | null;
  confidenceScore?: number; // 0 - 100
  confidenceLabel?: string;
  onPress?: () => void;
}

export const TodayAtAGlanceWidget: React.FC<Props> = ({
  reading,
  confidenceScore = 90,
  confidenceLabel = 'Confidence',
  onPress,
}) => {
  const ph = reading?.ph !== undefined && reading?.ph !== null ? reading.ph.toFixed(2) : '7.25';
  const doMgL = reading?.doMgL !== undefined && reading?.doMgL !== null ? reading.doMgL.toFixed(1) : '5.8';
  const nh3 = reading?.ammoniaMgL !== undefined && reading?.ammoniaMgL !== null ? reading.ammoniaMgL.toFixed(2) : '0.02';

  const phStatus = reading?.ph ? (reading.ph >= 6.5 && reading.ph <= 8.5 ? 'Good' : 'Warning') : 'Good';
  const doStatus = reading?.doMgL ? (reading.doMgL >= 5.0 ? 'Good' : 'Warning') : 'Good';
  const nh3Status = reading?.ammoniaMgL ? (reading.ammoniaMgL <= 0.05 ? 'Good' : 'Warning') : 'Good';

  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.88}
      onPress={onPress}
    >
      <Text style={styles.title}>Today at a Glance</Text>

      <View style={styles.contentRow}>
        {/* Left Side: 3 Sensor Columns */}
        <View style={styles.leftGrid}>
          {/* pH */}
          <View style={styles.paramItem}>
            <View style={[styles.iconCircle, { backgroundColor: '#EFF6FF' }]}>
              <Droplets size={16} color="#1677E8" strokeWidth={2.4} />
            </View>
            <Text style={styles.paramLabel}>pH</Text>
            <Text style={styles.paramValue}>{ph}</Text>
            <View style={styles.statusRow}>
              <View style={[styles.statusDot, { backgroundColor: phStatus === 'Good' ? '#10B981' : '#F59E0B' }]} />
              <Text style={styles.statusText}>{phStatus}</Text>
            </View>
          </View>

          {/* DO */}
          <View style={styles.paramItem}>
            <View style={[styles.iconCircle, { backgroundColor: '#E0F2FE' }]}>
              <Wind size={16} color="#0284C7" strokeWidth={2.4} />
            </View>
            <Text style={styles.paramLabel}>DO (mg/L)</Text>
            <Text style={styles.paramValue}>{doMgL}</Text>
            <View style={styles.statusRow}>
              <View style={[styles.statusDot, { backgroundColor: doStatus === 'Good' ? '#10B981' : '#F59E0B' }]} />
              <Text style={styles.statusText}>{doStatus}</Text>
            </View>
          </View>

          {/* NH3 */}
          <View style={styles.paramItem}>
            <View style={[styles.iconCircle, { backgroundColor: '#EFF6FF' }]}>
              <ShieldAlert size={16} color="#1677E8" strokeWidth={2.4} />
            </View>
            <Text style={styles.paramLabel}>NH₃ (mg/L)</Text>
            <Text style={styles.paramValue}>{nh3}</Text>
            <View style={styles.statusRow}>
              <View style={[styles.statusDot, { backgroundColor: nh3Status === 'Good' ? '#10B981' : '#F59E0B' }]} />
              <Text style={styles.statusText}>{nh3Status}</Text>
            </View>
          </View>
        </View>

        {/* Right Side: AI Wave Graphic & Confidence */}
        <View style={styles.rightCard}>
          <View style={styles.aiBadgeRow}>
            <Sparkles size={11} color="#1677E8" />
            <Text style={styles.aiBadgeText}>AI Predicted</Text>
          </View>

          <Text style={styles.confNumber}>{confidenceScore}%</Text>
          <Text style={styles.confSub}>{confidenceLabel}</Text>

          {/* Flowing Water Wave Art (SVG) */}
          <View style={styles.waveSvgWrap}>
            <Svg width={110} height={50} viewBox="0 0 110 50">
              <Defs>
                <LinearGradient id="waveGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <Stop offset="0%" stopColor="#38BDF8" stopOpacity={0.8} />
                  <Stop offset="50%" stopColor="#1677E8" stopOpacity={0.9} />
                  <Stop offset="100%" stopColor="#1D4ED8" stopOpacity={1} />
                </LinearGradient>
              </Defs>
              <Path
                d="M 0 35 Q 25 15, 55 30 T 110 25 L 110 50 L 0 50 Z"
                fill="url(#waveGrad)"
              />
              <Path
                d="M 0 42 Q 30 28, 65 38 T 110 32 L 110 50 L 0 50 Z"
                fill="#0284C7"
                opacity={0.4}
              />
            </Svg>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    overflow: 'hidden',
  },
  title: {
    fontFamily: Fonts.bold,
    fontSize: 14,
    color: '#0F172A',
    marginBottom: 12,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  leftGrid: {
    flexDirection: 'row',
    flex: 1,
    justifyContent: 'space-between',
    paddingRight: 8,
  },
  paramItem: {
    alignItems: 'center',
    flex: 1,
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  paramLabel: {
    fontFamily: Fonts.medium,
    fontSize: 10,
    color: '#64748B',
    marginBottom: 2,
  },
  paramValue: {
    fontFamily: Fonts.bold,
    fontSize: 15,
    color: '#0F172A',
    marginBottom: 2,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  statusDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  statusText: {
    fontFamily: Fonts.semiBold,
    fontSize: 9,
    color: '#10B981',
  },

  /* Right Side Wave Card */
  rightCard: {
    width: 100,
    height: 90,
    backgroundColor: '#F0F9FF',
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: 8,
    position: 'relative',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  aiBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  aiBadgeText: {
    fontFamily: Fonts.bold,
    fontSize: 9,
    color: '#0369A1',
  },
  confNumber: {
    fontFamily: Fonts.bold,
    fontSize: 18,
    color: '#10B981',
    marginTop: 2,
  },
  confSub: {
    fontFamily: Fonts.regular,
    fontSize: 8,
    color: '#64748B',
    textTransform: 'uppercase',
  },
  waveSvgWrap: {
    position: 'absolute',
    bottom: -5,
    left: 0,
    right: 0,
  },
});
