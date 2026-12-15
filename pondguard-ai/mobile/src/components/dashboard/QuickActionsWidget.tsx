import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { RefreshCw, BarChart2, Calendar, Cpu } from 'lucide-react-native';
import { Fonts } from '../../theme/typography';

interface Props {
  onRefresh: () => void;
  onForecast: () => void;
  onHistory: () => void;
  onDevice: () => void;
}

export const QuickActionsWidget: React.FC<Props> = ({
  onRefresh,
  onForecast,
  onHistory,
  onDevice,
}) => {
  return (
    <View style={styles.container}>
      {/* 1. Refresh */}
      <TouchableOpacity
        style={styles.actionBtn}
        onPress={onRefresh}
        activeOpacity={0.8}
      >
        <View style={styles.iconCircle}>
          <RefreshCw size={17} color="#20B8D4" strokeWidth={2.4} />
        </View>
        <Text style={styles.btnLabel}>Refresh</Text>
      </TouchableOpacity>

      {/* 2. Forecast */}
      <TouchableOpacity
        style={styles.actionBtn}
        onPress={onForecast}
        activeOpacity={0.8}
      >
        <View style={styles.iconCircle}>
          <BarChart2 size={17} color="#20B8D4" strokeWidth={2.4} />
        </View>
        <Text style={styles.btnLabel}>AI Forecast</Text>
      </TouchableOpacity>

      {/* 3. History */}
      <TouchableOpacity
        style={styles.actionBtn}
        onPress={onHistory}
        activeOpacity={0.8}
      >
        <View style={styles.iconCircle}>
          <Calendar size={17} color="#20B8D4" strokeWidth={2.4} />
        </View>
        <Text style={styles.btnLabel}>History</Text>
      </TouchableOpacity>

      {/* 4. Device */}
      <TouchableOpacity
        style={styles.actionBtn}
        onPress={onDevice}
        activeOpacity={0.8}
      >
        <View style={styles.iconCircle}>
          <Cpu size={17} color="#20B8D4" strokeWidth={2.4} />
        </View>
        <Text style={styles.btnLabel}>Sensors</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
    gap: 8,
  },
  actionBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5EBEF',
    shadowColor: '#202B35',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#E8F8FA',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  btnLabel: {
    fontFamily: Fonts.medium,
    fontSize: 11.5,
    color: '#202B35',
  },
});
