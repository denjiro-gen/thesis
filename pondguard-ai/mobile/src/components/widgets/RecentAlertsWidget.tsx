import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Bell, AlertOctagon, AlertTriangle, CheckCircle2, ChevronRight } from 'lucide-react-native';
import { Fonts } from '../../theme/typography';
import { Colors } from '../../theme/colors';
import { PondAlert } from '../../types';

interface Props {
  alerts?: PondAlert[];
  onPressAlert?: (alert: PondAlert) => void;
  onPressViewAll?: () => void;
}

export const RecentAlertsWidget: React.FC<Props> = ({
  alerts = [],
  onPressAlert,
  onPressViewAll,
}) => {
  const activeAlerts = alerts.filter((a) => a.status !== 'ACKNOWLEDGED').slice(0, 2);

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Bell size={15} color="#1677E8" strokeWidth={2.4} />
          <Text style={styles.title}>Recent Alerts</Text>
          {activeAlerts.length > 0 && (
            <View style={styles.countBadge}>
              <Text style={styles.countBadgeText}>{activeAlerts.length}</Text>
            </View>
          )}
        </View>

        <TouchableOpacity onPress={onPressViewAll} activeOpacity={0.7}>
          <Text style={styles.viewAllText}>View All</Text>
        </TouchableOpacity>
      </View>

      {activeAlerts.length === 0 ? (
        <View style={styles.allClearRow}>
          <CheckCircle2 size={16} color="#10B981" />
          <Text style={styles.allClearText}>No active warnings · All parameters normal</Text>
        </View>
      ) : (
        <View style={styles.alertsList}>
          {activeAlerts.map((a, i) => {
            const isCrit = a.severity === 'CRITICAL';
            return (
              <TouchableOpacity
                key={a.alertId || a.id || i}
                style={[styles.alertItem, isCrit ? styles.critBorder : styles.warnBorder]}
                activeOpacity={0.8}
                onPress={() => onPressAlert && onPressAlert(a)}
              >
                {isCrit ? (
                  <AlertOctagon size={16} color="#EF4444" />
                ) : (
                  <AlertTriangle size={16} color="#F59E0B" />
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.alertMsg} numberOfLines={1}>
                    {a.recommendedAction || a.triggerReason || `${a.parameter} threshold notice`}
                  </Text>
                  <Text style={styles.alertTime}>
                    {new Date(a.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </Text>
                </View>
                <ChevronRight size={14} color="#94A3B8" />
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </View>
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
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontFamily: Fonts.bold,
    fontSize: 13,
    color: '#0F172A',
  },
  countBadge: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 10,
  },
  countBadgeText: {
    fontFamily: Fonts.bold,
    fontSize: 10,
    color: '#EF4444',
  },
  viewAllText: {
    fontFamily: Fonts.semiBold,
    fontSize: 11,
    color: '#1677E8',
  },
  allClearRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
  },
  allClearText: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: '#10B981',
  },
  alertsList: {
    gap: 6,
  },
  alertItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 8,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderLeftWidth: 3,
  },
  critBorder: {
    borderLeftColor: '#EF4444',
  },
  warnBorder: {
    borderLeftColor: '#F59E0B',
  },
  alertMsg: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    color: '#0F172A',
  },
  alertTime: {
    fontFamily: Fonts.regular,
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 1,
  },
});
