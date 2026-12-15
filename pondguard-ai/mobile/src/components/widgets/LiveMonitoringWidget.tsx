import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { ChevronDown, Shield } from 'lucide-react-native';
import { Colors } from '../../theme/colors';
import { Fonts } from '../../theme/typography';
import { PondProfile, WaterReading } from '../../types';

interface Props {
  pond?: PondProfile;
  reading?: WaterReading | null;
  onPressPondPicker?: () => void;
  onPress?: () => void;
}

export const LiveMonitoringWidget: React.FC<Props> = ({
  pond,
  reading,
  onPressPondPicker,
  onPress,
}) => {
  const ph = reading?.ph !== undefined && reading?.ph !== null ? reading.ph.toFixed(2) : '--';
  const doMgL = reading?.doMgL !== undefined && reading?.doMgL !== null ? reading.doMgL.toFixed(1) : '--';
  const nh3 = reading?.ammoniaMgL !== undefined && reading?.ammoniaMgL !== null ? reading.ammoniaMgL.toFixed(2) : '--';

  const isNormal = reading ? (reading.doMgL >= 5.0 && reading.ph >= 6.5 && reading.ph <= 8.5) : true;
  const statusLabel = isNormal ? 'Normal' : 'Attention';
  const statusColor = isNormal ? '#10B981' : '#F59E0B';

  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.88}
      onPress={onPress}
    >
      {/* Top Row: Pond Name + Status */}
      <View style={styles.topRow}>
        <TouchableOpacity
          style={styles.pondSelector}
          onPress={onPressPondPicker}
          activeOpacity={0.7}
        >
          <Text style={styles.pondName} numberOfLines={1}>
            {pond?.name || 'Main Pond'}
          </Text>
          <ChevronDown size={14} color="#0F172A" strokeWidth={2.5} />
        </TouchableOpacity>

        <View style={styles.statusWrap}>
          <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
          <Text style={[styles.statusText, { color: statusColor }]}>{statusLabel}</Text>
        </View>
      </View>

      {/* 3 Metrics Row */}
      <View style={styles.metricsRow}>
        <View style={styles.metricCol}>
          <Text style={styles.metricVal}>{ph}</Text>
          <Text style={styles.metricLabel}>pH</Text>
        </View>

        <View style={styles.metricDivider} />

        <View style={styles.metricCol}>
          <Text style={styles.metricVal}>{doMgL}</Text>
          <Text style={styles.metricLabel}>DO (mg/L)</Text>
        </View>

        <View style={styles.metricDivider} />

        <View style={styles.metricCol}>
          <Text style={styles.metricVal}>{nh3}</Text>
          <Text style={styles.metricLabel}>NH₃ (mg/L)</Text>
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
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pondSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: '65%',
  },
  pondName: {
    fontFamily: Fonts.bold,
    fontSize: 14,
    color: '#0F172A',
  },
  statusWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  statusText: {
    fontFamily: Fonts.semiBold,
    fontSize: 12,
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    marginVertical: 12,
  },
  metricCol: {
    alignItems: 'center',
    flex: 1,
  },
  metricDivider: {
    width: 1,
    height: 24,
    backgroundColor: '#F1F5F9',
  },
  metricVal: {
    fontFamily: Fonts.bold,
    fontSize: 18,
    color: '#0F172A',
  },
  metricLabel: {
    fontFamily: Fonts.medium,
    fontSize: 10,
    color: '#64748B',
    marginTop: 2,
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
