import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Wifi, CheckCircle2 } from 'lucide-react-native';
import { Fonts } from '../../theme/typography';
import { WaterReading } from '../../types';

interface Props {
  reading?: WaterReading | null;
}

export const SensorCompletenessWidget: React.FC<Props> = ({ reading }) => {
  // Check completeness of 3 core sensors (DO, pH, NH3)
  const hasDo = reading?.doMgL !== undefined && reading?.doMgL !== null;
  const hasPh = reading?.ph !== undefined && reading?.ph !== null;
  const hasNh3 = reading?.ammoniaMgL !== undefined && reading?.ammoniaMgL !== null;

  const validCount = [hasDo, hasPh, hasNh3].filter(Boolean).length;
  const percent = reading ? Math.round((validCount / 3) * 100) : 0;

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.leftRow}>
          <Wifi size={14} color="#20B8D4" strokeWidth={2.4} />
          <Text style={styles.title}>Sensor Telemetry Completeness</Text>
        </View>
        <Text style={styles.percentText}>{percent}%</Text>
      </View>

      {/* Horizontal Gradient Progress Bar (Reference Image Style) */}
      <View style={styles.track}>
        <View style={[styles.progressBar, { width: `${percent}%` }]} />
      </View>

      <View style={styles.footerRow}>
        <Text style={styles.subText}>
          {validCount} of 3 probes active (DO, pH, NH₃)
        </Text>
        <View style={styles.badgeRow}>
          <CheckCircle2 size={12} color="#28B87A" />
          <Text style={styles.badgeText}>Valid Packet</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E5EBEF',
    shadowColor: '#202B35',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontFamily: Fonts.medium,
    fontSize: 12.5,
    color: '#202B35',
  },
  percentText: {
    fontFamily: Fonts.bold,
    fontSize: 13,
    color: '#20B8D4',
  },
  track: {
    height: 7,
    backgroundColor: '#F4F7F9',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#20B8D4',
    borderRadius: 4,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  subText: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: '#84929E',
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  badgeText: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    color: '#28B87A',
  },
});
