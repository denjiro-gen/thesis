import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Calendar, ChevronRight, History } from 'lucide-react-native';
import { Fonts } from '../../theme/typography';
import { Colors } from '../../theme/colors';
import { PondProfile } from '../../types';

interface Props {
  pond?: PondProfile;
  latestDate?: string;
  onPress: () => void;
}

export const HistoricalDataShortcutWidget: React.FC<Props> = ({
  pond,
  latestDate,
  onPress,
}) => {
  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.85}
      onPress={onPress}
    >
      <View style={styles.leftCol}>
        <View style={styles.iconCircle}>
          <History size={18} color="#1677E8" strokeWidth={2.4} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Historical Telemetry Calendar</Text>
          <Text style={styles.subTitle}>
            {pond?.name || 'Selected pond'} · {latestDate ? `Latest: ${latestDate}` : 'View past daily logs'}
          </Text>
        </View>
      </View>

      <View style={styles.btnPill}>
        <Text style={styles.btnText}>Open</Text>
        <ChevronRight size={14} color="#1677E8" strokeWidth={2.5} />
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  leftCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    paddingRight: 8,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: Fonts.bold,
    fontSize: 13,
    color: '#0F172A',
  },
  subTitle: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  btnPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  btnText: {
    fontFamily: Fonts.bold,
    fontSize: 11,
    color: '#1677E8',
  },
});
