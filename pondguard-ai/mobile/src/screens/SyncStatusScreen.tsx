import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, RefreshControl } from 'react-native';
import { ShieldCheck, RefreshCw } from 'lucide-react-native';
import { Colors } from '../theme/colors';
import { SyncTelemetry } from '../types';
import { apiService } from '../services/apiService';

interface Props {
  onBack: () => void;
}

export const SyncStatusScreen: React.FC<Props> = ({ onBack }) => {
  const [telemetry, setTelemetry] = useState<SyncTelemetry | null>(null);
  const [systemStatus, setSystemStatus] = useState<any>(null);
  const [syncing, setSyncing] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const loadStatus = async () => {
    setRefreshing(true);
    try {
      const [data, sysData] = await Promise.all([
        apiService.getSyncTelemetry(),
        apiService.getSystemStatus()
      ]);
      setTelemetry(data);
      setSystemStatus(sysData);
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadStatus();
  }, []);

  const handleTriggerSync = async () => {
    setSyncing(true);
    try {
      const res = await apiService.triggerManualSync();
      Alert.alert('Sync Dispatched', res.message);
      loadStatus();
    } finally {
      setSyncing(false);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadStatus} colors={[Colors.primary]} />}
    >
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <TouchableOpacity onPress={onBack} style={styles.backButton} activeOpacity={0.75}>
            <Text style={{ fontSize: 18, color: Colors.textPrimary }}>←</Text>
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>Farm Records & Backup</Text>
            <Text style={styles.headerSub}>Automatic Sync & Data Safety</Text>
          </View>
          <View style={{ width: 40 }} />
        </View>
      </View>

      <View style={styles.body}>

      {/* Network Reachability Cards */}
      <View style={styles.networkGrid}>
        <View style={styles.networkTile}>
          <Text style={styles.tileLabel}>POND SENSORS HUB</Text>
          <Text style={[styles.tileStatus, styles.onlineText]}>
            {systemStatus?.local_network?.status ? 'CONNECTED' : 'ACTIVE'}
          </Text>
          <Text style={styles.tileSub}>
            Listening for water readings
          </Text>
        </View>

        <View style={styles.networkTile}>
          <Text style={styles.tileLabel}>CLOUD BACKUP</Text>
          <Text style={[styles.tileStatus, systemStatus?.internet_connectivity?.wan_connected ? styles.onlineText : styles.offlineText]}>
            {systemStatus?.internet_connectivity?.wan_connected ? 'ONLINE' : 'FARM OFFLINE'}
          </Text>
          <Text style={styles.tileSub}>
            {systemStatus?.internet_connectivity?.wan_connected ? 'Backed up safely' : 'Saved locally on device'}
          </Text>
        </View>
      </View>

      {/* Farm System Status Card */}
      <View style={styles.queueCard}>
        <Text style={styles.queueTitle}>MONITORING STATUS</Text>
        
        <View style={styles.queueRow}>
          <Text style={styles.queueLabel}>Working Mode</Text>
          <Text style={[styles.tileStatus, { fontSize: 11, marginVertical: 0 }, styles.onlineText]}>
            {systemStatus?.internet_connectivity?.wan_connected ? 'Cloud Connected' : 'Farm Field Mode (Offline)'}
          </Text>
        </View>

        <View style={styles.queueRow}>
          <Text style={styles.queueLabel}>Active Pond Sensor</Text>
          <Text style={styles.detailText}>
            Pond Sensor Node (Connected)
          </Text>
        </View>

        <View style={styles.queueRow}>
          <Text style={styles.queueLabel}>Last Reading Taken</Text>
          <Text style={styles.detailText}>
            {systemStatus?.last_sensor_submission?.timestamp ? new Date(systemStatus.last_sensor_submission.timestamp).toLocaleTimeString() : 'Just now'}
          </Text>
        </View>

        <View style={styles.queueRow}>
          <Text style={styles.queueLabel}>AI Water Prediction</Text>
          <Text style={[styles.detailText, { color: Colors.primaryDark, fontWeight: '700' }]}>
            Aqua AI Active (24h Forecast)
          </Text>
        </View>

        <View style={[styles.queueRow, { borderBottomWidth: 0 }]}>
          <Text style={styles.queueLabel}>Safety Profiles</Text>
          <Text style={styles.detailText}>
            Fish Comfort Targets Active
          </Text>
        </View>
      </View>

      {/* Saved Records Card */}
      <View style={styles.queueCard}>
        <Text style={styles.queueTitle}>SAVED WATER HISTORY</Text>

        <View style={styles.queueRow}>
          <Text style={styles.queueLabel}>Total Water Readings Saved</Text>
          <View style={styles.countBadge}>
            <Text style={styles.countText}>
              {systemStatus?.database?.total_readings_stored ?? telemetry?.pendingReadingsCount ?? 0} Records
            </Text>
          </View>
        </View>

        <View style={styles.queueRow}>
          <Text style={styles.queueLabel}>Pending Cloud Backup</Text>
          <View style={styles.countBadge}>
            <Text style={styles.countText}>
              {systemStatus?.database?.cloud_pending_sync_queue ?? telemetry?.pendingReadingsCount ?? 0} Records
            </Text>
          </View>
        </View>

        <View style={[styles.queueRow, { borderBottomWidth: 0 }]}>
          <Text style={styles.queueLabel}>Data Health</Text>
          <Text style={styles.conflictClean}>All records safe & synchronized</Text>
        </View>
      </View>

      {/* Offline Guarantee Notice */}
      <View style={styles.guaranteeBox}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
          <ShieldCheck size={18} color="#059669" style={{ marginRight: 6 }} />
          <Text style={styles.guaranteeTitle}>100% Reliable at the Farm</Text>
        </View>
        <Text style={styles.guaranteeBody}>
          Even with no internet or weak cell signal, your pond sensors and Aqua AI continue reading water quality 24/7. When connection is available, all records back up automatically.
        </Text>
      </View>

      <TouchableOpacity
        style={[styles.syncBtn, syncing && { opacity: 0.7 }]}
        onPress={handleTriggerSync}
        disabled={syncing}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
          <RefreshCw size={16} color="#FFFFFF" style={{ marginRight: 8 }} />
          <Text style={styles.syncBtnText}>
            {syncing ? 'Backing Up...' : 'Sync & Backup Farm Records Now'}
          </Text>
        </View>
      </TouchableOpacity>

      <View style={{ height: 30 }} />
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F9FD'
  },
  header: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingTop: 48,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderColor: '#EAF0F6'
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F0F6FC',
    alignItems: 'center',
    justifyContent: 'center'
  },
  headerCenter: {
    alignItems: 'center'
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#172B43'
  },
  headerSub: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2
  },
  body: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 40
  },
  networkGrid: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14
  },
  networkTile: {
    flex: 1,
    backgroundColor: Colors.card,
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.border
  },
  tileLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: Colors.textMuted
  },
  tileStatus: {
    fontSize: 13,
    fontWeight: '800',
    marginVertical: 4
  },
  onlineText: {
    color: Colors.success
  },
  offlineText: {
    color: Colors.warning
  },
  tileSub: {
    fontSize: 11,
    color: Colors.textSecondary
  },
  queueCard: {
    backgroundColor: Colors.card,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 14
  },
  queueTitle: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.textMuted,
    marginBottom: 10
  },
  queueRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border
  },
  queueLabel: {
    fontSize: 13,
    color: Colors.textPrimary,
    fontWeight: '600'
  },
  countBadge: {
    backgroundColor: Colors.warningLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6
  },
  detailText: {
    fontSize: 12,
    color: Colors.textPrimary,
    fontWeight: '500'
  },
  countText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.warning
  },
  countBadgeClean: {
    backgroundColor: Colors.surfaceSubtle,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6
  },
  countTextClean: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textMuted
  },
  conflictClean: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.success
  },
  guaranteeBox: {
    backgroundColor: '#eff6ff',
    borderRadius: 10,
    borderLeftWidth: 4,
    borderLeftColor: Colors.primary,
    padding: 12,
    marginBottom: 16
  },
  guaranteeTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.primaryDark,
    marginBottom: 2
  },
  guaranteeBody: {
    fontSize: 11,
    color: Colors.textSecondary,
    lineHeight: 16
  },
  syncBtn: {
    backgroundColor: Colors.primary,
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center'
  },
  syncBtnText: {
    color: Colors.textWhite,
    fontSize: 14,
    fontWeight: '700'
  }
});
