import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { Colors } from '../theme/colors';
import { Fonts } from '../theme/typography';
import { PondAlert } from '../types';
import { apiService } from '../services/apiService';

interface Props {
  onBack: () => void;
}

export const NotificationHistoryScreen: React.FC<Props> = ({ onBack }) => {
  const [alerts, setAlerts] = useState<PondAlert[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = async () => {
    setRefreshing(true);
    try {
      const data = await apiService.getAlerts();
      setAlerts(data);
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadData} />}
    >
      <View style={styles.topNav}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <Text style={styles.backText}>← Back to Risk Screen</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.header}>
        <Text style={styles.title}>Notification & Alert Log</Text>
        <Text style={styles.subtitle}>
          Immutable chronological audit trail of all triggered hazards and farmer acknowledgements
        </Text>
      </View>

      {alerts.map(a => (
        <View key={a.id} style={styles.logCard}>
          <View style={styles.cardHeader}>
            <View style={[styles.badge, a.severity === 'CRITICAL' ? styles.badgeCrit : styles.badgeWarn]}>
              <Text style={styles.badgeText}>{a.severity}</Text>
            </View>
            <Text style={styles.dateText}>{new Date(a.createdAt).toLocaleString()}</Text>
          </View>

          <Text style={styles.pondTitle}>{a.pondName} — {a.parameter}</Text>
          <Text style={styles.reasonText}>{a.triggerReason}</Text>

          <View style={styles.auditRow}>
            <Text style={styles.auditLabel}>STATUS: {a.status}</Text>
            {a.acknowledgedAt && (
              <Text style={styles.auditVal}>Ack: {new Date(a.acknowledgedAt).toLocaleTimeString()}</Text>
            )}
            {a.resolvedAt && (
              <Text style={styles.auditVal}>Resolved: {new Date(a.resolvedAt).toLocaleTimeString()}</Text>
            )}
          </View>
        </View>
      ))}

      <View style={{ height: 30 }} />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    padding: 16
  },
  topNav: {
    marginBottom: 12
  },
  backBtn: {
    paddingVertical: 4
  },
  backText: {
    color: Colors.primaryDark,
    fontSize: 13,
    fontWeight: '700'
  },
  header: {
    marginBottom: 16
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.textPrimary
  },
  subtitle: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2
  },
  logCard: {
    backgroundColor: Colors.card,
    borderRadius: 10,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: Colors.border
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6
  },
  badge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4
  },
  badgeCrit: {
    backgroundColor: Colors.dangerLight
  },
  badgeWarn: {
    backgroundColor: Colors.warningLight
  },
  badgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: Colors.textPrimary
  },
  dateText: {
    fontSize: 11,
    color: Colors.textMuted
  },
  pondTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textPrimary
  },
  reasonText: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginVertical: 4
  },
  auditRow: {
    flexDirection: 'row',
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: 6,
    marginTop: 4
  },
  auditLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.textMuted
  },
  auditVal: {
    fontSize: 10,
    color: Colors.teal,
    fontWeight: '600'
  }
});
