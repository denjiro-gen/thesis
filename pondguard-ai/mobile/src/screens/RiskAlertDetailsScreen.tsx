import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  RefreshControl,
  TextInput
} from 'react-native';
import {
  ArrowLeft,
  AlertTriangle,
  AlertOctagon,
  Info,
  CheckCircle2,
  ChevronRight,
  ShieldAlert,
  Clock,
  Sparkles,
  Search,
  X
} from 'lucide-react-native';
import { Colors } from '../theme/colors';
import { Fonts } from '../theme/typography';
import { PondAlert } from '../types';
import { apiService } from '../services/apiService';
import { AquaEmptyState, AquaSpeechBubble } from '../components/AquaAvatar';

interface Props {
  onBack: () => void;
  onNavigateHistory?: () => void;
}

export const RiskAlertDetailsScreen: React.FC<Props> = ({ onBack, onNavigateHistory }) => {
  const [activeTab, setActiveTab] = useState<'ACTIVE' | 'HISTORY'>('ACTIVE');
  const [severityFilter, setSeverityFilter] = useState<'ALL' | 'CRITICAL' | 'WARNING'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [alerts, setAlerts] = useState<PondAlert[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadAlerts = async () => {
    setRefreshing(true);
    try {
      const data = await apiService.getAlerts();
      setAlerts(data || []);
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadAlerts();
  }, []);

  const handleAcknowledge = async (alertId: string) => {
    const success = await apiService.acknowledgeAlert(alertId);
    if (success) {
      Alert.alert('Alert Acknowledged', 'Corrective action logged. Aerators & parameters updated.');
      loadAlerts();
    }
  };

  const activeAlerts = alerts.filter(a => a.status === 'ACTIVE');
  const historyAlerts = alerts.filter(a => a.status === 'ACKNOWLEDGED' || a.status === 'RESOLVED');
  const criticalCount = activeAlerts.filter(a => a.severity === 'CRITICAL').length;
  const warningCount = activeAlerts.filter(a => a.severity === 'WARNING').length;

  const baseList = activeTab === 'ACTIVE' ? activeAlerts : (historyAlerts.length > 0 ? historyAlerts : alerts);
  const query = searchQuery.trim().toLowerCase();
  const displayedList = baseList.filter(a => {
    if (severityFilter !== 'ALL' && (a.severity || 'WARNING').toUpperCase() !== severityFilter) {
      return false;
    }
    if (!query) return true;
    const text = [
      (a as any).triggerParameter,
      a.parameter,
      a.severity,
      a.scientificRationale,
      a.recommendedAction,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return text.includes(query);
  });

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack} activeOpacity={0.75}>
          <ArrowLeft size={20} color={Colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Alerts</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Segmented Control: Active | History */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'ACTIVE' && styles.tabBtnActive]}
          onPress={() => setActiveTab('ACTIVE')}
          activeOpacity={0.8}
        >
          <Text style={[styles.tabText, activeTab === 'ACTIVE' && styles.tabTextActive]}>
            Active ({activeAlerts.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'HISTORY' && styles.tabBtnActive]}
          onPress={() => setActiveTab('HISTORY')}
          activeOpacity={0.8}
        >
          <Text style={[styles.tabText, activeTab === 'HISTORY' && styles.tabTextActive]}>
            Resolved ({historyAlerts.length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Counters, Keyword Search & Severity Filter Pills */}
      <View style={styles.counterRow}>
        <View style={[styles.counterPill, { backgroundColor: '#EFF6FF' }]}>
          <Text style={[styles.counterVal, { color: Colors.primary }]}>{activeAlerts.length}</Text>
          <Text style={styles.counterLbl}>Active</Text>
        </View>
        <View style={[styles.counterPill, { backgroundColor: Colors.criticalBg }]}>
          <Text style={[styles.counterVal, { color: Colors.critical }]}>{criticalCount}</Text>
          <Text style={styles.counterLbl}>Critical</Text>
        </View>
        <View style={[styles.counterPill, { backgroundColor: Colors.warningBg }]}>
          <Text style={[styles.counterVal, { color: Colors.warning }]}>{warningCount}</Text>
          <Text style={styles.counterLbl}>Warning</Text>
        </View>
        <View style={[styles.counterPill, { backgroundColor: Colors.goodBg }]}>
          <Text style={[styles.counterVal, { color: Colors.good }]}>{historyAlerts.length}</Text>
          <Text style={styles.counterLbl}>Resolved</Text>
        </View>
      </View>

      <View style={styles.searchWrap}>
        <Search size={16} color={Colors.textMuted} style={{ marginRight: 8 }} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search parameter, alert, or action..."
          placeholderTextColor={Colors.textMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <X size={16} color={Colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.filterRow}>
        {(['ALL', 'CRITICAL', 'WARNING'] as const).map((sev) => (
          <TouchableOpacity
            key={sev}
            style={[styles.filterPill, severityFilter === sev && styles.filterPillActive]}
            onPress={() => setSeverityFilter(sev)}
            activeOpacity={0.8}
          >
            <Text style={[styles.filterPillText, severityFilter === sev && styles.filterPillTextActive]}>
              {sev === 'ALL' ? 'All' : sev === 'CRITICAL' ? 'Critical' : 'Warning'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadAlerts} />}
      >
        {/* Aqua Assistant Summary Bubble */}
        <AquaSpeechBubble
          type={activeAlerts.length > 0 ? 'guidance' : 'success'}
          message={
            activeAlerts.length > 0
              ? `Aqua detected ${activeAlerts.length} hazard condition(s). Check aeration and water levels.`
              : 'All systems normal! Water parameters are within safe ranges for your species.'
          }
          style={{ marginBottom: 14 }}
        />

        {displayedList.length === 0 ? (
          <AquaEmptyState
            title="All Clear!"
            subtitle="No active risk alerts. Aqua will notify you if oxygen drops or water conditions become unsafe."
            style={{ marginTop: 20 }}
          />
        ) : (
          displayedList.map((alert, idx) => {
            const isCritical = alert.severity === 'CRITICAL';
            const isWarning = alert.severity === 'WARNING';
            const icon = isCritical ? (
              <AlertOctagon size={18} color={Colors.critical} />
            ) : isWarning ? (
              <AlertTriangle size={18} color={Colors.warning} />
            ) : (
              <Info size={18} color={Colors.primary} />
            );

            const badgeBg = isCritical ? Colors.criticalBg : isWarning ? Colors.warningBg : Colors.primaryLight;
            const badgeText = isCritical ? Colors.critical : isWarning ? Colors.warning : Colors.primary;

            return (
              <TouchableOpacity
                key={alert.alertId || idx}
                style={[
                  styles.alertCard,
                  isCritical && styles.alertCardCritical,
                  isWarning && styles.alertCardWarning
                ]}
                onPress={() => {
                  Alert.alert(
                    `${alert.severity || 'HAZARD'} ALERT`,
                    `${alert.scientificRationale || 'Water quality threshold breached.'}\n\nRecommended Action:\n${alert.recommendedAction || 'Activate aeration immediately.'}`,
                    [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Acknowledge', onPress: () => handleAcknowledge(alert.alertId || alert.id || '') }
                    ]
                  );
                }}
                activeOpacity={0.85}
              >
                <View style={[styles.iconWrap, { backgroundColor: badgeBg }]}>
                  {icon}
                </View>

                <View style={styles.alertContentCol}>
                  <View style={styles.alertHeaderRow}>
                    <Text style={[styles.severityLabel, { color: badgeText }]}>
                      {alert.severity || 'WARNING'}
                    </Text>
                    <Text style={styles.timeLabel}>
                      {alert.createdAt ? new Date(alert.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Just now'}
                    </Text>
                  </View>

                  <Text style={styles.alertTitle}>
                    {(alert as any).triggerParameter || alert.parameter || 'Water Quality Parameter'}
                  </Text>
                  <Text style={styles.alertDesc} numberOfLines={2}>
                    {alert.scientificRationale || 'Parameter is outside optimal species limits.'}
                  </Text>

                  {alert.recommendedAction && (
                    <Text style={styles.recActionText} numberOfLines={1}>
                      Action: {alert.recommendedAction}
                    </Text>
                  )}
                </View>

                <ChevronRight size={18} color={Colors.textMuted} style={{ marginLeft: 6 }} />
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    paddingTop: 12
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 14
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center'
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: Colors.textPrimary
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceSubtle,
    borderRadius: 14,
    marginHorizontal: 20,
    padding: 4,
    marginBottom: 14
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    borderRadius: 10
  },
  tabBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2
  },
  tabText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textMuted
  },
  tabTextActive: {
    color: Colors.primary,
    fontWeight: '800'
  },
  content: {
    paddingHorizontal: 20,
    paddingBottom: 120
  },
  alertCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1
  },
  alertCardCritical: {
    borderColor: '#FECACA',
    backgroundColor: '#FFF5F5'
  },
  alertCardWarning: {
    borderColor: '#FDE68A',
    backgroundColor: '#FFFDF5'
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12
  },
  alertContentCol: {
    flex: 1
  },
  alertHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2
  },
  severityLabel: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5
  },
  timeLabel: {
    fontSize: 10,
    color: Colors.textMuted,
    fontWeight: '500'
  },
  alertTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginBottom: 2
  },
  alertDesc: {
    fontSize: 11,
    color: Colors.textSecondary,
    lineHeight: 15,
    marginBottom: 4
  },
  recActionText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.primaryDark
  },
  counterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 20,
    marginBottom: 10
  },
  counterPill: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 8,
    alignItems: 'center'
  },
  counterVal: {
    fontSize: 15,
    fontWeight: '800'
  },
  counterLbl: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.textSecondary
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    marginHorizontal: 20,
    paddingHorizontal: 12,
    height: 40,
    marginBottom: 10
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: Colors.textPrimary
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 20,
    marginBottom: 12
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: Colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: Colors.border
  },
  filterPillActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary
  },
  filterPillTextActive: {
    color: '#FFFFFF'
  }
});
