import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  Image
} from 'react-native';
import {
  Plus,
  Search,
  Filter,
  Cpu,
  Battery,
  Wifi,
  Sliders,
  CheckCircle2,
  AlertCircle,
  QrCode,
  Layers,
  MapPin,
  ChevronRight
} from 'lucide-react-native';
import { Colors } from '../theme/colors';
import { Fonts } from '../theme/typography';
import { DeviceInfo, PondProfile } from '../types';
import { apiService } from '../services/apiService';

interface Props {
  ponds: PondProfile[];
  onAddDevice: () => void;   // opens QR scanner
  onScanQR?: () => void;
  onSelectDevice?: (device: DeviceInfo) => void;
  // onSetupWifi removed — Pi manages its own Wi-Fi; BLE not supported in Expo Go
}

export const DevicesListScreen: React.FC<Props> = ({
  ponds,
  onAddDevice,
  onScanQR,
  onSelectDevice,
}) => {
  const [devices, setDevices] = useState<DeviceInfo[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const loadDevices = async () => {
    setRefreshing(true);
    try {
      // apiService.getDevices() now sends auth token — backend only returns this user's devices
      const data = await apiService.getDevices();
      setDevices(data || []);
    } catch {
      setDevices([]);
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadDevices();
  }, []);

  // Map pond IDs for reverse-lookup (pondId -> pond name)
  const myPondIds = new Set(ponds.map(p => p.pondId));
  const pondById = new Map(ponds.map(p => [p.pondId, p]));

  // Backend already filters by user — just apply local search
  const filteredDevices = devices.filter(d =>
    (d.deviceName || d.deviceId || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Pond Sensors</Text>
        <TouchableOpacity style={styles.addBtn} onPress={onAddDevice} activeOpacity={0.8}>
          <QrCode size={20} color="#FFFFFF" strokeWidth={2.5} />
        </TouchableOpacity>
      </View>

      {/* Search & Filter */}
      <View style={styles.searchRow}>
        <View style={styles.searchWrap}>
          <Search size={18} color={Colors.textMuted} style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search sensors..."
            placeholderTextColor={Colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>
        <TouchableOpacity style={styles.filterBtn} activeOpacity={0.7}>
          <Filter size={18} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadDevices} />}
      >
        {/* Scan QR Action Banner */}
        <TouchableOpacity
          style={styles.wifiBanner}
          onPress={onAddDevice}
          activeOpacity={0.85}
        >
          <View style={styles.wifiBannerIcon}>
            <QrCode size={20} color="#FFFFFF" />
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={styles.wifiBannerTitle}>Add a New Sensor</Text>
            <Text style={styles.wifiBannerSub}>
              Scan your ESP32 sensor's QR code to link it to a pond
            </Text>
          </View>
          <ChevronRight size={18} color={Colors.primary} />
        </TouchableOpacity>

        <Text style={styles.sectionHeader}>My Sensors</Text>

        {filteredDevices.length === 0 ? (
          <View style={styles.emptyCard}>
            <QrCode size={40} color={Colors.primary} style={{ marginBottom: 12 }} />
            <Text style={styles.emptyTitle}>No Sensor Connected Yet</Text>
            <Text style={styles.emptySubtitle}>
              Scan your ESP32 sensor's QR code to link it to a pond and start monitoring water quality.
            </Text>
            <TouchableOpacity style={styles.emptyAddBtn} onPress={onAddDevice} activeOpacity={0.85}>
              <QrCode size={14} color="#FFFFFF" />
              <Text style={styles.emptyAddBtnText}>Scan QR Code to Add Sensor</Text>
            </TouchableOpacity>
            <Text style={styles.emptyTip}>
              💡 No QR code? Tap the button above and type your device ID (e.g. PG-DEV-8F2A109B) manually.
            </Text>
          </View>
        ) : (
          filteredDevices.map((dev, idx) => {
            const isOnline = dev.status === 'ONLINE';
            const isAwaiting = dev.status === 'AWAITING_SETUP' || dev.claimStatus === 'UNCLAIMED';
            // Look up pond name from the pond list using the device's pond_id from backend
            const matchedPond = pondById.get(dev.assignedPondId || '') ||
              ponds.find(p => p.deviceId === dev.deviceId);
            const pondName = matchedPond ? matchedPond.name :
              isAwaiting ? 'Waiting for first reading...' : 'Not assigned to a pond';

            // Status label
            const statusLabel = isOnline ? 'Online' : isAwaiting ? 'Awaiting Setup' : 'Offline';
            const statusStyle = isOnline ? styles.statusBadgeOnline : isAwaiting ? styles.statusBadgeAwaiting : styles.statusBadgeOffline;
            const statusDotStyle = isOnline ? styles.statusDotOnline : isAwaiting ? styles.statusDotAwaiting : styles.statusDotOffline;
            const statusTextStyle = isOnline ? styles.statusTextOnline : isAwaiting ? styles.statusTextAwaiting : styles.statusTextOffline;

            return (
              <TouchableOpacity
                key={`${dev.deviceId}-${idx}`}
                style={styles.deviceCard}
                onPress={() => onSelectDevice && onSelectDevice(dev)}
                activeOpacity={0.88}
              >
                <View style={styles.cardTopRow}>
                  <View style={styles.deviceIconWrap}>
                    <Cpu size={20} color={Colors.primary} />
                  </View>
                  <View style={styles.deviceTitleCol}>
                    <Text style={styles.deviceName}>{dev.deviceName || dev.deviceId}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
                      <MapPin size={11} color={Colors.textMuted} style={{ marginRight: 4 }} />
                      <Text style={styles.pondSubText}>{pondName}</Text>
                    </View>
                  </View>
                  <View style={[styles.statusBadge, statusStyle]}>
                    <View style={[styles.statusDot, statusDotStyle]} />
                    <Text style={[styles.statusText, statusTextStyle]}>{statusLabel}</Text>
                  </View>
                </View>

                {/* Stats Row — only show real values */}
                <View style={styles.statsRow}>
                  <View style={styles.statCol}>
                    <View style={styles.statLabelRow}>
                      <Battery size={13} color={Colors.good} />
                      <Text style={styles.statLabel}>Battery</Text>
                    </View>
                    <Text style={styles.statValue}>
                      {dev.batteryVoltageV !== undefined ? `${dev.batteryVoltageV.toFixed(1)}V` : '--'}
                    </Text>
                  </View>

                  <View style={styles.statCol}>
                    <View style={styles.statLabelRow}>
                      <Layers size={13} color={Colors.primary} />
                      <Text style={styles.statLabel}>Status</Text>
                    </View>
                    <Text style={styles.statValue}>{statusLabel}</Text>
                  </View>

                  <View style={styles.statCol}>
                    <View style={styles.statLabelRow}>
                      <Sliders size={13} color={Colors.textMuted} />
                      <Text style={styles.statLabel}>Firmware</Text>
                    </View>
                    <Text style={styles.statValue}>
                      {dev.firmwareVersion || '--'}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })
        )}

        {/* ── Bottom Aqua Helper Card ────────────────────────────── */}
        <View style={styles.aquaHelperCard}>
          <View style={styles.aquaHelperTextCol}>
            <Text style={styles.aquaHelperTitle}>Need to add a device?</Text>
            <Text style={styles.aquaHelperSubtitle}>
              Scan ESP32 node QR tag or enter Device ID to stream water quality telemetry.
            </Text>
            <TouchableOpacity
              style={styles.aquaHelperActionBtn}
              onPress={onScanQR || onAddDevice}
              activeOpacity={0.85}
            >
              <QrCode size={15} color="#FFFFFF" />
              <Text style={styles.aquaHelperActionText}>Scan QR Tag</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.aquaHelperMascotWrap}>
            <Image
              source={require('../../assets/aqua-wink-nobg.png')}
              style={styles.aquaHelperMascot}
              resizeMode="contain"
            />
          </View>
        </View>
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
  headerTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: Colors.textPrimary,
    letterSpacing: -0.5
  },
  addBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 3
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    gap: 10,
    marginBottom: 16
  },
  searchWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    height: 44
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: Colors.textPrimary
  },
  filterBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center'
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 120
  },
  sectionHeader: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginBottom: 10
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 16
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginBottom: 4
  },
  emptySubtitle: {
    fontSize: 12,
    color: Colors.textMuted,
    textAlign: 'center',
    lineHeight: 16,
    marginBottom: 14
  },
  emptyAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.primary,
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 12
  },
  emptyAddBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800'
  },
  emptyTip: {
    fontSize: 11,
    color: Colors.textMuted,
    textAlign: 'center',
    marginTop: 12,
    lineHeight: 16,
    fontStyle: 'italic',
    paddingHorizontal: 8,
  },
  deviceCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14
  },
  deviceIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12
  },
  deviceTitleCol: {
    flex: 1
  },
  deviceName: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginBottom: 2
  },
  pondSubText: {
    fontSize: 11,
    color: Colors.textMuted,
    fontWeight: '600'
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8
  },
  statusBadgeOnline: {
    backgroundColor: Colors.goodBg
  },
  statusBadgeOffline: {
    backgroundColor: Colors.offlineBg
  },
  statusBadgeAwaiting: {
    backgroundColor: '#FFF7ED'
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3
  },
  statusDotOnline: {
    backgroundColor: Colors.good
  },
  statusDotOffline: {
    backgroundColor: Colors.offline
  },
  statusDotAwaiting: {
    backgroundColor: '#F59E0B'
  },
  statusText: {
    fontSize: 11,
    fontWeight: '800'
  },
  statusTextOnline: {
    color: Colors.good
  },
  statusTextOffline: {
    color: Colors.offline
  },
  statusTextAwaiting: {
    color: '#B45309'
  },
  statsRow: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 12
  },
  statCol: {
    flex: 1
  },
  statLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 2
  },
  statLabel: {
    fontSize: 10,
    color: Colors.textMuted,
    fontWeight: '600'
  },
  statValue: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.textPrimary
  },

  /* Bottom Aqua Helper Card */
  aquaHelperCard: {
    backgroundColor: '#EBF5FF',
    borderRadius: 20,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#BFDBFE',
    marginTop: 8,
    marginBottom: 20
  },
  aquaHelperTextCol: {
    flex: 1,
    paddingRight: 10
  },
  aquaHelperTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginBottom: 4
  },
  aquaHelperSubtitle: {
    fontSize: 11,
    color: Colors.textSecondary,
    lineHeight: 15,
    marginBottom: 10
  },
  aquaHelperActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.primary,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
    alignSelf: 'flex-start'
  },
  aquaHelperActionText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800'
  },
  aquaHelperMascotWrap: {
    width: 80,
    height: 80,
    borderRadius: 40,
    overflow: 'hidden',
    backgroundColor: '#EBF5FF'
  },
  aquaHelperMascot: {
    width: '100%',
    height: '100%'
  },
  wifiBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primaryLight,
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1.5,
    borderColor: Colors.borderActive,
  },
  wifiBannerIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wifiBannerTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  wifiBannerSub: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 2,
  },
});
