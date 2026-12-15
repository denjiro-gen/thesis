import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors } from '../theme/colors';

interface Props {
  title: string;
  value: number | string;
  unit: string;
  status: 'NORMAL' | 'WARNING' | 'CRITICAL';
  optimalRange: string;
  lastUpdated?: string;
  isStale?: boolean;
}

export const MetricCard: React.FC<Props> = ({
  title,
  value,
  unit,
  status,
  optimalRange,
  lastUpdated,
  isStale = false
}) => {
  const getStatusColor = () => {
    switch (status) {
      case 'CRITICAL': return Colors.danger;
      case 'WARNING': return Colors.warning;
      default: return Colors.success;
    }
  };

  const getStatusBg = () => {
    switch (status) {
      case 'CRITICAL': return Colors.dangerLight;
      case 'WARNING': return Colors.warningLight;
      default: return Colors.successLight;
    }
  };

  const color = getStatusColor();
  const bg = getStatusBg();

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>{title}</Text>
        <View style={[styles.statusPill, { backgroundColor: bg }]}>
          <Text style={[styles.statusText, { color }]}>{status}</Text>
        </View>
      </View>

      <View style={styles.valueRow}>
        <Text style={[styles.value, isStale && styles.staleValue]}>
          {typeof value === 'number' ? value.toFixed(2) : value}
        </Text>
        <Text style={styles.unit}>{unit}</Text>
      </View>

      <View style={styles.footerRow}>
        <Text style={styles.rangeText}>Optimal: {optimalRange}</Text>
        {isStale && (
          <View style={styles.staleBadge}>
            <Text style={styles.staleText}>STALE SIGNAL</Text>
          </View>
        )}
      </View>
      
      {lastUpdated && (
        <Text style={styles.timestampText}>Updated: {lastUpdated}</Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6
  },
  title: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8
  },
  statusText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 8
  },
  value: {
    fontSize: 28,
    fontWeight: '800',
    color: Colors.textPrimary
  },
  staleValue: {
    color: Colors.textMuted
  },
  unit: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginLeft: 6
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  rangeText: {
    fontSize: 11,
    color: Colors.textMuted
  },
  staleBadge: {
    backgroundColor: Colors.dangerLight,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4
  },
  staleText: {
    color: Colors.danger,
    fontSize: 9,
    fontWeight: '800'
  },
  timestampText: {
    fontSize: 10,
    color: Colors.textMuted,
    marginTop: 6
  }
});
