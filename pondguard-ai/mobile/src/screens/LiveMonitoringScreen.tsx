import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Modal,
  Alert,
  TextInput,
  Image,
  Dimensions,
  NativeModules,
  Platform,
} from 'react-native';
import {
  ArrowLeft,
  Fish,
  ChevronDown,
  Cpu,
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  Clock,
  RefreshCw,
} from 'lucide-react-native';
import { Colors } from '../theme/colors';
import { Fonts } from '../theme/typography';
import { PondProfile, WaterReading, SpeciesType, DeviceInfo } from '../types';
import { apiService } from '../services/apiService';
import { CircularGauge } from '../components/CircularGauge';
import { AquaInsight } from '../components/AquaInsight';
import {
  SCIENTIFIC_SPECIES_THRESHOLDS,
  getSpeciesThreshold,
  evaluatePondStatus,
  getEmergencyProtocol,
  evaluateAquaCondition,
} from '../services/conditionEvaluator';
import { EmergencyProtocolCard } from '../components/EmergencyProtocolCard';
import { useLanguage } from '../services/languageContext';
import { pushReadingToWidget } from '../services/widget/widgetBridge';

const { width: SCREEN_W } = Dimensions.get('window');
const GAUGE_SIZE = Math.floor((SCREEN_W - 32 - 12) / 2); // 2 columns, 16px side padding + 12px gap

interface Props {
  pond: PondProfile;
  onNavigateForecast: (pond: PondProfile) => void;
  onNavigateHistory: (pond: PondProfile) => void;
  onBack: () => void;
}

export const LiveMonitoringScreen: React.FC<Props> = ({
  pond,
  onNavigateForecast,
  onNavigateHistory,
  onBack,
}) => {
  const [activeSpecies, setActiveSpecies] = useState<SpeciesType>(pond.species || pond.primarySpecies || 'Tilapia');
  const [currentDeviceId, setCurrentDeviceId] = useState<string>(pond.deviceId || '');
  const [readings, setReadings] = useState<WaterReading[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [speciesModalVisible, setSpeciesModalVisible] = useState(false);
  const [registerModalVisible, setRegisterModalVisible] = useState(false);
  const [inputNodeId, setInputNodeId] = useState(pond.deviceId || '');
  const [availableDevices, setAvailableDevices] = useState<DeviceInfo[]>([]);
  const [registering, setRegistering] = useState(false);
  const pollTimerRef = useRef<any>(null);

  const threshold = getSpeciesThreshold(activeSpecies);

  const loadTelemetry = async (silent = false) => {
    if (!silent) setRefreshing(true);
    try {
      const devId = currentDeviceId || pond.deviceId;
      const data = await apiService.getReadings(pond.pondId, devId, 50);
      setReadings(data || []);

      // Push latest reading & AI advice to Android home-screen widget
      if (Platform.OS === 'android' && data && data.length > 0) {
        try {
          const sp: string = activeSpecies || pond.species || pond.primarySpecies || 'Tilapia';
          const aiInsight = evaluateAquaCondition({
            pond: { ...pond, species: sp as any },
            reading: data[0],
            device: currentDeviceId ? ({ deviceId: currentDeviceId, status: 'ONLINE' } as any) : null,
          });
          pushReadingToWidget(
            { ...pond, species: sp as any },
            data[0],
            { title: aiInsight.title, message: aiInsight.message }
          );
        } catch { /* widget push is best-effort */ }
      }
    } finally {
      if (!silent) setRefreshing(false);
    }
  };

  const handleRegisterDeviceToPond = async (customId?: string) => {
    const targetId = (customId || inputNodeId).trim();
    if (!targetId) {
      Alert.alert('Required', 'Enter or select a hardware node ID.');
      return;
    }
    setRegistering(true);
    try {
      const result = await apiService.registerDeviceToPond(targetId, pond.pondId);
      if (!result.success) {
        Alert.alert('Registration Failed', result.message || 'Could not bind device.');
        return;
      }
      await apiService.updateDeviceSpecies(targetId, activeSpecies).catch(() => { });
      pond.deviceId = targetId;
      setCurrentDeviceId(targetId);
      try {
        const { loadSession, addOrUpdateCachedPond } = await import('../services/offlineCache');
        const session = await loadSession();
        if (session?.user?.id) await addOrUpdateCachedPond(session.user.id, { ...pond, deviceId: targetId });
      } catch { }
      setRegisterModalVisible(false);
      Alert.alert('Device Registered', `Node [${targetId}] bound to "${pond.name}" for ${activeSpecies}.`);
      loadTelemetry(false);
    } catch (err: any) {
      Alert.alert('Registration Failed', err.message || 'Could not bind device.');
    } finally {
      setRegistering(false);
    }
  };

  useEffect(() => {
    apiService.getDevices().then((devs) => { if (devs?.length) setAvailableDevices(devs); });
  }, []);

  useEffect(() => { loadTelemetry(false); }, [pond.pondId, currentDeviceId]);

  useEffect(() => {
    pollTimerRef.current = setInterval(() => loadTelemetry(true), 5000);
    return () => { if (pollTimerRef.current) clearInterval(pollTimerRef.current); };
  }, [pond.pondId, currentDeviceId]);

  const { language } = useLanguage();
  const latest = readings.length > 0 ? readings[0] : undefined;
  const hasDevice = Boolean(currentDeviceId || pond.deviceId || latest?.deviceId);
  const hasReading = Boolean(latest);

  const currentPond: PondProfile = {
    ...pond,
    species: activeSpecies,
    primarySpecies: activeSpecies,
    deviceId: currentDeviceId || pond.deviceId,
  };

  // Shared single-source-of-truth status evaluation & emergency instructions
  const pondStatus = evaluatePondStatus({ pond: currentPond, reading: latest || null, language });
  const emergencyProtocol = getEmergencyProtocol({ pond: currentPond, reading: latest || null, language });

  const doVal = hasReading && latest ? latest.doMgL : 0;
  const phVal = hasReading && latest ? latest.ph : 0;
  const tempVal = hasReading && latest ? latest.waterTempC : 0;
  // Show raw TAN (total ammonia nitrogen) in the gauge — matches what serial monitor reports
  // Badge/status evaluation still uses calculated free toxic NH3 (see conditionEvaluator)
  const nh3Val = hasReading && latest
    ? (pondStatus.parameters.ammonia.rawTanValue ?? latest.ammoniaMgL)
    : 0;

  // ── Unified Gauge statuses ─────────────────────────────────────────────────────────
  const doStatus = pondStatus.parameters.do.badgeLabel;
  const doType = pondStatus.parameters.do.statusType;

  const phStatus = pondStatus.parameters.ph.badgeLabel;
  const phType = pondStatus.parameters.ph.statusType;

  const nh3Status = pondStatus.parameters.ammonia.badgeLabel;
  const nh3Type = pondStatus.parameters.ammonia.statusType;

  const systemStatusText = pondStatus.overallTitle;
  const systemStatusColor = pondStatus.statusColor;
  const systemStatusBg = pondStatus.statusBg;
  const SystemIcon = pondStatus.overallRisk === 'CRITICAL'
    ? AlertOctagon
    : pondStatus.overallRisk === 'WARNING'
      ? AlertTriangle
      : !hasReading || pondStatus.overallRisk === 'UNKNOWN'
        ? Cpu
        : CheckCircle2;

  const handleSelectSpecies = async (newSpecies: SpeciesType) => {
    setActiveSpecies(newSpecies);
    setSpeciesModalVisible(false);
    if (pond.deviceId) {
      try {
        await apiService.updateDeviceSpecies(pond.deviceId, newSpecies);
      } catch { }
    }
  };

  const formattedTime = latest
    ? new Date(latest.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : '--:--:--';

  return (
    <View style={styles.root}>
      {/* ── HEADER ──────────────────────────────────────────────────────────── */}
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <TouchableOpacity onPress={onBack} style={styles.backBtn} activeOpacity={0.75}>
            <ArrowLeft size={20} color={Colors.textPrimary} />
          </TouchableOpacity>

          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>Live Monitoring</Text>
            <Text style={styles.headerSub} numberOfLines={1}>{pond.name}</Text>
          </View>

          {/* Always-on Live status pill */}
          <View style={[styles.livePill, styles.livePillActive]}>
            <View style={[styles.liveDot, { backgroundColor: '#fff' }]} />
            <Text style={[styles.liveText, { color: '#fff' }]}>LIVE</Text>
          </View>
        </View>

        {/* Status & Species row */}
        <View style={styles.statusSpeciesRow}>
          <View style={[styles.systemStatusPill, { backgroundColor: systemStatusBg }]}>
            <SystemIcon size={13} color={systemStatusColor} />
            <Text style={[styles.systemStatusText, { color: systemStatusColor }]}>{systemStatusText}</Text>
          </View>

          <TouchableOpacity style={styles.speciesPill} onPress={() => setSpeciesModalVisible(true)} activeOpacity={0.85}>
            <Fish size={13} color={Colors.primary} />
            <Text style={styles.speciesText} numberOfLines={1}>{activeSpecies}</Text>
            <ChevronDown size={13} color={Colors.primary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* ── SCROLLABLE BODY ─────────────────────────────────────────────────── */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => loadTelemetry(false)} colors={[Colors.primary]} />
        }
      >
        {/* ── 1. Timestamp strip ─────────────────────────────────────────── */}
        <View style={styles.timestampStrip}>
          <Clock size={12} color={Colors.textMuted} />
          <Text style={styles.timestampText}>Last updated: {formattedTime}</Text>
          <TouchableOpacity onPress={() => loadTelemetry(false)} style={styles.refreshIconBtn} activeOpacity={0.7}>
            <RefreshCw size={13} color={Colors.primary} />
          </TouchableOpacity>
        </View>

        {/* ── 1b. Step-by-Step Emergency Action Protocol (High Priority) ── */}
        {emergencyProtocol && (
          <View style={{ marginBottom: 12 }}>
            <EmergencyProtocolCard protocol={emergencyProtocol} initiallyExpanded={true} />
          </View>
        )}

        {/* ── 2. 3-Gauge Row (pH, DO, Ammonia) ─────────────────────────── */}
        <View style={styles.gaugeGrid}>
          <View style={styles.gaugeRow}>
            <View style={[styles.gaugeCell, { width: GAUGE_SIZE }]}>
              <CircularGauge
                label="pH Level"
                value={phVal.toFixed(1)}
                statusText={phStatus}
                statusType={phType}
                minVal={0}
                maxVal={14}
                currentNum={phVal}
                gaugeColor={Colors.phTeal}
                size={GAUGE_SIZE - 16}
              />
            </View>
            <View style={[styles.gaugeCell, { width: GAUGE_SIZE }]}>
              <CircularGauge
                label="Dissolved O₂"
                value={doVal.toFixed(1)}
                unit="mg/L"
                statusText={doStatus}
                statusType={doType}
                minVal={0}
                maxVal={10}
                currentNum={doVal}
                gaugeColor={Colors.good}
                size={GAUGE_SIZE - 16}
              />
            </View>
          </View>

          {/* Row 2: Ammonia only (no temperature sensor) */}
          <View style={styles.gaugeRow}>
            <View style={[styles.gaugeCell, { flex: 1 }]}>
              <CircularGauge
                label="Ammonia (TAN)"
                value={nh3Val.toFixed(3)}
                unit="mg/L"
                statusText={nh3Status}
                statusType={nh3Type}
                minVal={0}
                maxVal={1.0}
                currentNum={nh3Val}
                gaugeColor={Colors.ammoniaAmber}
                size={GAUGE_SIZE - 16}
              />
            </View>
          </View>
        </View>

        {/* ── 2b. Emergency Protocol Card (Visible on Dangerous Conditions) ── */}
        {emergencyProtocol && (
          <View style={{ marginBottom: 16 }}>
            <EmergencyProtocolCard protocol={emergencyProtocol} initiallyExpanded={true} />
          </View>
        )}

        {/* ── 3. Aqua AI Insight card ────────────────────────────────────── */}
        <AquaInsight
          pond={{ ...pond, species: activeSpecies }}
          reading={latest || null}
          device={currentDeviceId ? ({ deviceId: currentDeviceId, status: 'ONLINE' } as any) : null}
        />

        {/* ── 4. Hardware Node Strip ─────────────────────────────────────── */}
        <View style={styles.nodeStrip}>
          <View style={styles.nodeIconWrap}>
            <Cpu size={16} color={Colors.primary} />
          </View>
          <View style={styles.nodeTextCol}>
            <Text style={styles.nodeIdText} numberOfLines={1}>
              {currentDeviceId || pond.deviceId || 'No Sensor Connected'}
            </Text>
            <Text style={styles.nodeSubText}>
              {hasReading
                ? (latest?.isSimulated ? 'Simulation Telemetry' : 'Live ESP32 Node')
                : (hasDevice ? 'Waiting for readings...' : 'Sensor not yet linked to pond')}
            </Text>
          </View>
          <TouchableOpacity style={styles.changeNodeBtn} onPress={() => setRegisterModalVisible(true)} activeOpacity={0.8}>
            <Text style={styles.changeNodeBtnText}>
              {hasDevice ? 'Change' : 'Link Sensor'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.bottomSpacer} />
      </ScrollView>

      {/* ── SPECIES MODAL ───────────────────────────────────────────────────── */}
      <Modal visible={speciesModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Target Aquatic Species</Text>
            <Text style={styles.modalSub}>
              Sets biological thresholds for Aqua AI alerts and evaluations.
            </Text>

            <ScrollView showsVerticalScrollIndicator={false}>
              {Object.keys(SCIENTIFIC_SPECIES_THRESHOLDS).map((sp) => {
                const spData = SCIENTIFIC_SPECIES_THRESHOLDS[sp];
                const isSelected = activeSpecies.toLowerCase() === sp.toLowerCase();
                return (
                  <TouchableOpacity
                    key={sp}
                    style={[styles.speciesRow, isSelected && styles.speciesRowSelected]}
                    onPress={() => handleSelectSpecies(sp as SpeciesType)}
                    activeOpacity={0.8}
                  >
                    <View style={styles.speciesRowText}>
                      <Text style={[styles.speciesName, isSelected && { color: Colors.primary }]}>
                        {spData.commonName}
                      </Text>
                      <Text style={styles.speciesSci}>{spData.scientificName}</Text>
                      <Text style={styles.speciesLimits}>
                        DO ≥ {spData.doOptimalMin} • pH {spData.phOptimalMin}–{spData.phOptimalMax} • NH₃ &lt; {spData.nh3Critical} mg/L
                      </Text>
                    </View>
                    {isSelected && <CheckCircle2 size={18} color={Colors.primary} />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <TouchableOpacity style={styles.closeBtn} onPress={() => setSpeciesModalVisible(false)}>
              <Text style={styles.closeBtnText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ── REGISTER DEVICE MODAL ───────────────────────────────────────────── */}
      <Modal visible={registerModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Bind Hardware Node</Text>
            <Text style={styles.modalSub}>
              Assign an ESP32 node to stream live water telemetry for {pond.name}.
            </Text>

            <TextInput
              style={styles.nodeInput}
              value={inputNodeId}
              onChangeText={setInputNodeId}
              placeholder="e.g. PG-DEV-8F2A109B"
              autoCapitalize="characters"
              placeholderTextColor="#A0AEC0"
            />

            {availableDevices.length > 0 && (
              <View style={{ marginBottom: 8 }}>
                <Text style={styles.detectedLabel}>Detected Nodes</Text>
                {availableDevices.map((d, idx) => (
                  <TouchableOpacity
                    key={`${d.deviceId}-${idx}`}
                    style={styles.detectedDevRow}
                    onPress={() => handleRegisterDeviceToPond(d.deviceId)}
                  >
                    <Cpu size={14} color={Colors.primary} />
                    <Text style={styles.detectedDevText}>{d.deviceId} ({d.firmwareVersion || 'ESP32'})</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <View style={styles.modalBtnsRow}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setRegisterModalVisible(false)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.submitBtn}
                onPress={() => handleRegisterDeviceToPond()}
                disabled={registering}
              >
                <Text style={styles.submitBtnText}>{registering ? 'Binding…' : 'Bind Node'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F4F8FC',
  },

  // ── Header ────────────────────────────────────────────────────────────────
  header: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingTop: 52,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E8EEF5',
    shadowColor: '#103B66',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 3,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 10,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F0F6FC',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  headerCenter: {
    flex: 1,
  },
  headerTitle: {
    fontFamily: Fonts.bold,
    fontSize: 18,
    color: '#172B43',
    letterSpacing: -0.3,
  },
  headerSub: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    flexShrink: 0,
  },
  livePillActive: {
    backgroundColor: Colors.good,
  },
  livePillPaused: {
    backgroundColor: '#F0F6FC',
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  liveText: {
    fontFamily: Fonts.bold,
    fontSize: 10,
    letterSpacing: 0.5,
  },
  statusSpeciesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  systemStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    flex: 1,
  },
  systemStatusText: {
    fontFamily: Fonts.semiBold,
    fontSize: 12,
    flexShrink: 1,
  },
  speciesPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#EAF5FF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    flexShrink: 0,
    maxWidth: 130,
  },
  speciesText: {
    fontFamily: Fonts.semiBold,
    fontSize: 12,
    color: Colors.primary,
    flexShrink: 1,
  },

  // ── Scroll ────────────────────────────────────────────────────────────────
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 24,
  },

  // ── Timestamp ────────────────────────────────────────────────────────────
  timestampStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E8EEF5',
    marginBottom: 10,
  },
  timestampText: {
    flex: 1,
    fontSize: 12,
    color: Colors.textMuted,
    fontWeight: '500',
  },
  refreshIconBtn: {
    padding: 4,
  },

  // ── Gauge grid ───────────────────────────────────────────────────────────
  gaugeGrid: {
    gap: 10,
    marginBottom: 10,
  },
  gaugeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  gaugeCell: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E1EBF5',
    padding: 12,
    alignItems: 'center',
    shadowColor: '#103B66',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },

  // ── Node Strip ───────────────────────────────────────────────────────────
  nodeStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginVertical: 8,
    borderWidth: 1,
    borderColor: '#E1EBF5',
    shadowColor: '#103B66',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  nodeIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EAF5FF',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  nodeTextCol: {
    flex: 1,
    minWidth: 0,
  },
  nodeIdText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#172B43',
    fontFamily: 'monospace',
  },
  nodeSubText: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  changeNodeBtn: {
    backgroundColor: '#EAF5FF',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    flexShrink: 0,
  },
  changeNodeBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
  },

  bottomSpacer: { height: 20 },

  // ── Modals ────────────────────────────────────────────────────────────────
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(16, 59, 102, 0.4)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 36,
    maxHeight: '82%',
  },
  modalHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D4E2F0',
    alignSelf: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#172B43',
    marginBottom: 4,
  },
  modalSub: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 18,
    marginBottom: 16,
  },
  speciesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  speciesRowSelected: {
    borderColor: Colors.primary,
    backgroundColor: '#F0F7FF',
  },
  speciesRowText: { flex: 1, paddingRight: 8 },
  speciesName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#172B43',
  },
  speciesSci: {
    fontSize: 12,
    fontStyle: 'italic',
    color: Colors.textSecondary,
  },
  speciesLimits: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 2,
  },
  closeBtn: {
    backgroundColor: Colors.primary,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  closeBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  nodeInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#D4E2F0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: '#172B43',
    fontFamily: 'monospace',
    marginBottom: 12,
  },
  detectedLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  detectedDevRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F0F7FF',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    marginBottom: 6,
  },
  detectedDevText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.primaryDark,
    fontFamily: 'monospace',
  },
  modalBtnsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    paddingVertical: 13,
    borderRadius: 13,
    alignItems: 'center',
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  submitBtn: {
    flex: 1,
    backgroundColor: Colors.primary,
    paddingVertical: 13,
    borderRadius: 13,
    alignItems: 'center',
  },
  submitBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
