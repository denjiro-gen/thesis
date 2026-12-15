import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Image,
  Modal
} from 'react-native';
import {
  Bell,
  ChevronDown,
  ChevronRight,
  Droplets,
  Wind,
  ShieldAlert,
  Activity,
  History as HistoryIcon,
  Plus,
  Check,
  Cpu,
  Sparkles,
  Fish,
  TrendingUp,
  WifiOff,
  Wifi,
} from 'lucide-react-native';
import { Colors } from '../theme/colors';
import { PondProfile, WaterReading, PondAlert, PondForecastData } from '../types';
import { apiService } from '../services/apiService';
import { AquaInsight } from '../components/AquaInsight';
import { AquaSpeechBubble } from '../components/AquaAvatar';
import { evaluatePondStatus, getEmergencyProtocol } from '../services/conditionEvaluator';
import { EmergencyProtocolCard } from '../components/EmergencyProtocolCard';
import { useLanguage } from '../services/languageContext';
import { pushReadingToWidget } from '../services/widget/widgetBridge';

interface Props {
  userId?: string;
  userEmail?: string;
  userFullName?: string;
  isNewUser?: boolean;
  initialPonds?: PondProfile[];
  onPondsUpdated?: (ponds: PondProfile[]) => void;
  onSelectPond: (pond: PondProfile) => void;
  onNavigateAddDevice: () => void;
  onNavigateQR?: () => void;
  onNavigateSyncStatus: () => void;
  onNavigateAlerts: () => void;
  onNavigateProfile?: () => void;
  onNavigateHistory?: (pond: PondProfile) => void;
  onNavigateForecast?: (pond: PondProfile) => void;
}

export const HomeScreen: React.FC<Props> = ({
  userId,
  userEmail,
  userFullName,
  initialPonds,
  onPondsUpdated,
  onSelectPond,
  onNavigateAddDevice,
  onNavigateAlerts,
  onNavigateProfile,
  onNavigateHistory,
  onNavigateForecast
}) => {
  const [ponds, setPonds] = useState<PondProfile[]>(initialPonds || []);

  useEffect(() => {
    if (initialPonds) setPonds(initialPonds);
  }, [initialPonds]);
  const { language } = useLanguage();
  const [selectedPondIndex, setSelectedPondIndex] = useState(0);
  const [latestReading, setLatestReading] = useState<WaterReading | null>(null);
  const [forecastData, setForecastData] = useState<PondForecastData | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [showPondPicker, setShowPondPicker] = useState(false);
  const [alertsCount, setAlertsCount] = useState(0);
  const [isOffline, setIsOffline] = useState(false);

  const activePond: PondProfile | undefined = ponds[selectedPondIndex] || ponds[0];
  const species = activePond?.primarySpecies || activePond?.species || 'Tilapia';

  const pollLatestSilent = async () => {
    try {
      const current = ponds[selectedPondIndex] || ponds[0];
      let readings = current?.pondId ? await apiService.getReadings(current.pondId, 1) : [];
      if (!readings || readings.length === 0) {
        readings = await apiService.getReadings(undefined, 1).catch(() => []);
      }
      setIsOffline(!apiService.wasLastReadingsFetchOnline());
      if (readings && readings.length > 0) {
        setLatestReading((prev) => {
          if (!prev || prev.timestamp !== readings[0].timestamp || prev.doMgL !== readings[0].doMgL || prev.ph !== readings[0].ph) {
            return readings[0];
          }
          return prev;
        });
      }
    } catch {
      setIsOffline(true);
    }
  };

  const loadData = async () => {
    setRefreshing(true);
    try {
      // Check/auto-discover gateway BEFORE fetching ponds/readings so a stale IP never causes a false fetch failure
      const health = await apiService.checkGatewayHealth().catch(() => ({ ok: false }));
      setIsOffline(!health.ok);

      const [fetchedPonds, alertsList] = await Promise.all([
        apiService.getPonds(userId),
        apiService.getAlerts()
      ]);

      if (fetchedPonds) {
        setPonds(fetchedPonds);
        if (onPondsUpdated) onPondsUpdated(fetchedPonds);
      }

      const activeAlerts = (alertsList || []).filter(a => a.status !== 'ACKNOWLEDGED');
      setAlertsCount(activeAlerts.length);

      const current = (fetchedPonds && fetchedPonds.length > 0)
        ? (fetchedPonds[selectedPondIndex] || fetchedPonds[0])
        : activePond;

      if (current?.pondId) {
        const [readings, forecast] = await Promise.all([
          apiService.getReadings(current.pondId, 1),
          apiService.getForecasts(current.pondId, 24).catch(() => null),
        ]);
        if (readings && readings.length > 0) {
          setLatestReading(readings[0]);
        } else {
          // Fallback to edge gateway's latest reading across farm
          const fallback = await apiService.getReadings(undefined, 1).catch(() => []);
          setLatestReading(fallback.length > 0 ? fallback[0] : null);
        }
        setForecastData(forecast);
      } else {
        const readings = await apiService.getReadings(undefined, 1).catch(() => []);
        if (readings && readings.length > 0) {
          setLatestReading(readings[0]);
        } else {
          setLatestReading(null);
        }
        setForecastData(null);
      }
    } catch (e) {
      console.warn('Error refreshing dashboard', e);
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
    const pollInterval = setInterval(() => {
      pollLatestSilent();
    }, 5000);
    return () => clearInterval(pollInterval);
  }, [selectedPondIndex, initialPonds?.length]);

  useEffect(() => {
    if (activePond || latestReading) {
      pushReadingToWidget(activePond, latestReading);
    }
  }, [activePond, latestReading]);

  // Unified shared water quality status & emergency instructions
  const pondStatus = evaluatePondStatus({ pond: activePond, reading: latestReading, language });
  const emergencyProtocol = getEmergencyProtocol({ pond: activePond, reading: latestReading, language });

  const hasReading = Boolean(latestReading);
  const phVal = pondStatus.parameters.ph.displayValue;
  const doVal = pondStatus.parameters.do.displayValue;
  // Show raw TAN (total ammonia nitrogen) from sensor — matches serial monitor readout
  const nh3Val = pondStatus.parameters.ammonia.displayTanValue ?? pondStatus.parameters.ammonia.displayValue;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadData} colors={[Colors.primary]} />}
    >
      {/* ── 1. Top Header ────────────────────────────────────────── */}
      <View style={styles.topHeader}>
        <TouchableOpacity
          style={styles.profileBtn}
          onPress={onNavigateProfile}
          activeOpacity={0.75}
        >
          <View style={styles.profileAvatarCircle}>
            <Text style={styles.profileAvatarText}>
              {(userFullName || 'Farmer').slice(0, 1).toUpperCase()}
            </Text>
          </View>
        </TouchableOpacity>

        <View style={styles.greetingCol}>
          <Text style={styles.greetingTitle}>
            Hello, {(userFullName || 'Farmer').split(' ')[0]}!
          </Text>
          <Text style={styles.greetingSubtitle}>Here's your pond overview</Text>
        </View>

        <TouchableOpacity
          style={styles.bellBtn}
          onPress={onNavigateAlerts}
          activeOpacity={0.75}
        >
          <Bell size={20} color={Colors.textPrimary} />
          {alertsCount > 0 && <View style={styles.bellBadge} />}
        </TouchableOpacity>
      </View>

      {/* ── 2. Empty State: Farmer Has No Ponds Yet ───────────────── */}
      {ponds.length === 0 ? (
        <View style={styles.noPondsCard}>
          <Image
            source={require('../../assets/aqua-happy-new.png')}
            style={styles.onboardingAqua}
            resizeMode="contain"
          />
          <Text style={styles.noPondsTitle}>Welcome to PondGuard AI</Text>
          <Text style={styles.noPondsText}>
            You haven't set up any fish ponds yet. Add your first pond so Aqua can start watching over your water quality.
          </Text>

          <TouchableOpacity
            style={styles.createFirstPondBtn}
            onPress={onNavigateAddDevice}
            activeOpacity={0.85}
          >
            <Plus size={18} color="#FFFFFF" strokeWidth={2.5} />
            <Text style={styles.createFirstPondBtnText}>Add My First Pond</Text>
          </TouchableOpacity>

          <View style={styles.infoPillRow}>
            <Sparkles size={14} color={Colors.primary} />
            <Text style={styles.infoPillText}>
              Aqua tracks safe water targets for Tilapia, Bangus, Catfish & Shrimp.
            </Text>
          </View>
        </View>
      ) : (
        <>
          {/* ── Connectivity & Offline Adaptation Banner ────────────────── */}
          {isOffline ? (
            <View style={styles.offlineBanner}>
              <View style={styles.offlineIconWrap}>
                <WifiOff size={18} color="#B45309" strokeWidth={2.4} />
              </View>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={styles.offlineTitle}>Offline Mode (Local Cache Active)</Text>
                <Text style={styles.offlineSub}>
                  Showing saved pond telemetry. All calculations and monitoring work without internet.
                </Text>
              </View>
              <TouchableOpacity
                style={styles.retryBtn}
                onPress={loadData}
                activeOpacity={0.8}
              >
                <Text style={styles.retryBtnText}>Retry</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.onlineBanner}>
              <View style={styles.onlineDot} />
              <Text style={styles.onlineBannerText}>Live Telemetry • Edge Gateway Connected</Text>
            </View>
          )}

          {/* ── 3. Selected Pond Selector Card ────────────────────────── */}
          <TouchableOpacity
            style={styles.selectedPondCard}
            onPress={() => setShowPondPicker(true)}
            activeOpacity={0.88}
          >
            <View style={styles.pondSelectorCol}>
              <Text style={styles.selectedPondLabel}>Active Pond</Text>
              <Text style={styles.selectedPondName} numberOfLines={1}>
                {activePond?.name || 'My Pond'}
              </Text>
              <View style={styles.speciesRow}>
                <View style={styles.speciesDot} />
                <Text style={styles.speciesText}>{species}</Text>
                {activePond?.deviceId ? (
                  <Text style={styles.deviceLinkedText}>· Sensor Linked</Text>
                ) : (
                  <Text style={styles.deviceUnlinkedText}>· No Sensor Linked</Text>
                )}
              </View>
            </View>

            <View style={styles.pondThumbWrap}>
              <Image
                source={require('../../assets/pond_banner.jpg')}
                style={styles.pondThumb}
                resizeMode="cover"
              />
              <View style={styles.chevronBubble}>
                <ChevronDown size={14} color="#FFFFFF" strokeWidth={2.5} />
              </View>
            </View>
          </TouchableOpacity>

          {/* ── 4. Aqua AI Contextual Insight Card ───────────────────── */}
          <AquaInsight
            pond={activePond}
            reading={latestReading}
            onPress={() => activePond && onSelectPond(activePond)}
          />

          {/* ── 4b. Emergency Action Protocol (High Priority When Dangerous) ── */}
          {emergencyProtocol && (
            <View style={{ marginBottom: 12 }}>
              <EmergencyProtocolCard protocol={emergencyProtocol} initiallyExpanded={true} />
            </View>
          )}

          {/* ── 5. Live Readings Grid ────────────────────────────────── */}
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Water Readings</Text>
            <Text style={styles.sectionMeta} numberOfLines={1}>
              {pondStatus.summaryReason || (hasReading ? 'Live from sensor' : activePond?.deviceId ? 'Waiting for readings...' : 'Sensor not linked')}
            </Text>
          </View>

          <View style={styles.readingsRow}>
            {/* pH Card */}
            <TouchableOpacity
              style={styles.readingCard}
              onPress={() => activePond && onSelectPond(activePond)}
              activeOpacity={0.85}
            >
              <View style={[styles.readingIconWrap, { backgroundColor: '#F0FDFA' }]}>
                <Droplets size={20} color={Colors.phTeal} strokeWidth={2.4} />
              </View>
              <Text style={styles.readingLabel}>pH Level</Text>
              <Text style={styles.readingValue}>{phVal}</Text>
              <View style={[styles.readingPill, { backgroundColor: pondStatus.parameters.ph.badgeBg }]}>
                <Text style={[styles.readingPillText, { color: pondStatus.parameters.ph.badgeColor }]}>
                  {pondStatus.parameters.ph.badgeLabel}
                </Text>
              </View>
              <Text style={styles.readingRangeText}>6.5 - 8.5</Text>
            </TouchableOpacity>

            {/* DO Card */}
            <TouchableOpacity
              style={styles.readingCard}
              onPress={() => activePond && onSelectPond(activePond)}
              activeOpacity={0.85}
            >
              <View style={[styles.readingIconWrap, { backgroundColor: '#EBF5FF' }]}>
                <Wind size={20} color={Colors.primary} strokeWidth={2.4} />
              </View>
              <Text style={styles.readingLabel}>Dissolved O₂</Text>
              <Text style={styles.readingValue}>
                {doVal} {hasReading && <Text style={styles.unitText}>mg/L</Text>}
              </Text>
              <View style={[styles.readingPill, { backgroundColor: pondStatus.parameters.do.badgeBg }]}>
                <Text style={[styles.readingPillText, { color: pondStatus.parameters.do.badgeColor }]}>
                  {pondStatus.parameters.do.badgeLabel}
                </Text>
              </View>
              <Text style={styles.readingRangeText}>&gt; 5.0 mg/L</Text>
            </TouchableOpacity>

            {/* Ammonia Card */}
            <TouchableOpacity
              style={styles.readingCard}
              onPress={() => activePond && onSelectPond(activePond)}
              activeOpacity={0.85}
            >
              <View style={[styles.readingIconWrap, { backgroundColor: '#FFFBEB' }]}>
                <ShieldAlert size={20} color={Colors.ammoniaAmber} strokeWidth={2.4} />
              </View>
              <Text style={styles.readingLabel}>Ammonia</Text>
              <Text style={styles.readingValue}>
                {nh3Val} {hasReading && <Text style={styles.unitText}>mg/L</Text>}
              </Text>
              <View style={[styles.readingPill, { backgroundColor: pondStatus.parameters.ammonia.badgeBg }]}>
                <Text style={[styles.readingPillText, { color: pondStatus.parameters.ammonia.badgeColor }]}>
                  {pondStatus.parameters.ammonia.badgeLabel}
                </Text>
              </View>
              <Text style={styles.readingRangeText}>&lt; 0.05 mg/L</Text>
            </TouchableOpacity>
          </View>

          {/* Quick Connect Sensor Banner (if pond has no device) */}
          {!activePond?.deviceId && (
            <TouchableOpacity
              style={styles.connectSensorBanner}
              onPress={() => activePond && onSelectPond(activePond)}
              activeOpacity={0.85}
            >
              <Cpu size={20} color={Colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.connectSensorTitle}>Connect a Pond Sensor</Text>
                <Text style={styles.connectSensorSub}>
                  Link a floating solar probe to see live water quality for this pond.
                </Text>
              </View>
              <Text style={styles.connectSensorBtnText}>Link Node →</Text>
            </TouchableOpacity>
          )}

          {/* ── 6. 24-Hour AI Forecast Overview Card ───────────────────── */}
          <TouchableOpacity
            style={styles.forecastCard}
            onPress={() => activePond && onNavigateForecast && onNavigateForecast(activePond)}
            activeOpacity={0.88}
          >
            <View style={styles.forecastHeader}>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <TrendingUp size={18} color={Colors.primary} />
                  <Text style={styles.forecastTitle}>24-Hour AI Forecast</Text>
                </View>
                <Text style={styles.forecastSub}>
                  {forecastData?.predictions && forecastData.predictions.length > 0
                    ? `Projected trends across ${forecastData.predictions.length} future checkpoints`
                    : 'Scheduled daily prediction for pH, DO, & Ammonia'}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View
                  style={[
                    styles.forecastBadge,
                    {
                      backgroundColor:
                        forecastData?.overallRiskLevel === 'CRITICAL'
                          ? Colors.criticalBg
                          : forecastData?.overallRiskLevel === 'WARNING'
                            ? Colors.warningBg
                            : forecastData?.isReliable === false
                              ? '#F1F5F9'
                              : Colors.goodBg,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.forecastBadgeText,
                      {
                        color:
                          forecastData?.overallRiskLevel === 'CRITICAL'
                            ? Colors.critical
                            : forecastData?.overallRiskLevel === 'WARNING'
                              ? Colors.warning
                              : forecastData?.isReliable === false
                                ? Colors.textMuted
                                : Colors.good,
                      },
                    ]}
                  >
                    {forecastData?.isReliable === false
                      ? 'Collecting'
                      : forecastData?.overallRiskLevel || 'Normal'}
                  </Text>
                </View>
                <ChevronRight size={18} color="#94A3B8" />
              </View>
            </View>

            {forecastData?.predictions && forecastData.predictions.length > 0 ? (
              <View style={{ marginTop: 12 }}>
                <View style={styles.forecastMetricsGrid}>
                  <View style={styles.forecastMetricCol}>
                    <Text style={styles.forecastMetricLabel}>DO (mg/L)</Text>
                    <Text style={[styles.forecastMetricValue, { color: Colors.good }]}>
                      {Math.min(...forecastData.predictions.map(p => p.predictedDo ?? p.doMgL ?? 0)).toFixed(1)} - {Math.max(...forecastData.predictions.map(p => p.predictedDo ?? p.doMgL ?? 0)).toFixed(1)}
                    </Text>
                  </View>
                  <View style={styles.forecastMetricDivider} />
                  <View style={styles.forecastMetricCol}>
                    <Text style={styles.forecastMetricLabel}>pH Level</Text>
                    <Text style={[styles.forecastMetricValue, { color: Colors.phTeal }]}>
                      {Math.min(...forecastData.predictions.map(p => p.predictedPh ?? p.ph ?? 7.0)).toFixed(1)} - {Math.max(...forecastData.predictions.map(p => p.predictedPh ?? p.ph ?? 7.0)).toFixed(1)}
                    </Text>
                  </View>
                  <View style={styles.forecastMetricDivider} />
                  <View style={styles.forecastMetricCol}>
                    <Text style={styles.forecastMetricLabel}>NH₃ (mg/L)</Text>
                    <Text style={[styles.forecastMetricValue, { color: Colors.ammoniaAmber }]}>
                      {Math.min(...forecastData.predictions.map(p => p.predictedAmmonia ?? p.ammoniaMgL ?? 0)).toFixed(2)} - {Math.max(...forecastData.predictions.map(p => p.predictedAmmonia ?? p.ammoniaMgL ?? 0)).toFixed(2)}
                    </Text>
                  </View>
                </View>
                <Text style={styles.forecastTapPrompt}>
                  Tap to view 24-hour predictive curves →
                </Text>
              </View>
            ) : (
              <View style={styles.forecastEmptyBox}>
                <Text style={styles.forecastEmptyText}>
                  {forecastData?.unreliableReason || 'Telemetry buffer recording 4 hourly data points for reliable 24h AI prediction.'}
                </Text>
                <Text style={styles.forecastTapPrompt}>
                  Tap to view forecast details →
                </Text>
              </View>
            )}
          </TouchableOpacity>

          {/* ── 8. Aqua Assistant Guidance ─────────────────── */}
          <AquaSpeechBubble
            type="tip"
            message={
              activePond?.deviceId
                ? `Aqua is tracking ideal water targets for your ${species}. Oxygen is predicted to stay in the safe zone throughout the night.`
                : `Aqua is ready to protect "${activePond?.name}". Connect your water sensor to view live parameters.`
            }
            style={{ marginBottom: 30 }}
          />

          {/* ── Pond Selector Modal ────────────────────────────────────── */}
          <Modal visible={showPondPicker} transparent animationType="fade">
            <TouchableOpacity
              style={styles.modalOverlay}
              activeOpacity={1}
              onPress={() => setShowPondPicker(false)}
            >
              <View style={styles.pickerModalCard}>
                <Text style={styles.pickerModalTitle}>Select Active Pond</Text>
                {ponds.map((p, idx) => (
                  <TouchableOpacity
                    key={p.pondId}
                    style={[
                      styles.pickerPondItem,
                      idx === selectedPondIndex && styles.pickerPondItemSelected
                    ]}
                    onPress={() => {
                      setSelectedPondIndex(idx);
                      setShowPondPicker(false);
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.pickerItemName}>{p.name}</Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
                        <Fish size={12} color={Colors.primary} style={{ marginRight: 4 }} />
                        <Text style={styles.pickerItemSpecies}>
                          {p.primarySpecies || p.species || 'Tilapia'}
                        </Text>
                      </View>
                    </View>
                    {idx === selectedPondIndex && (
                      <Check size={18} color={Colors.primary} strokeWidth={2.5} />
                    )}
                  </TouchableOpacity>
                ))}
                <TouchableOpacity
                  style={styles.addPondModalBtn}
                  onPress={() => {
                    setShowPondPicker(false);
                    onNavigateAddDevice();
                  }}
                >
                  <Plus size={16} color={Colors.primary} />
                  <Text style={styles.addPondModalBtnText}>Create New Pond</Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          </Modal>
        </>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 120
  },

  /* Top Header */
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16
  },
  profileBtn: {
    marginRight: 10
  },
  profileAvatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.primaryLight,
    borderWidth: 1.5,
    borderColor: '#BFDBFE',
    alignItems: 'center',
    justifyContent: 'center'
  },
  profileAvatarText: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.primary
  },
  greetingCol: {
    flex: 1
  },
  greetingTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: Colors.textPrimary,
    letterSpacing: -0.3
  },
  greetingSubtitle: {
    fontSize: 12,
    color: Colors.textMuted,
    fontWeight: '500'
  },
  bellBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative'
  },
  bellBadge: {
    position: 'absolute',
    top: 9,
    right: 9,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.critical
  },

  /* Empty State When No Ponds */
  noPondsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
    marginTop: 10,
  },
  onboardingAqua: {
    width: 130,
    height: 140,
    marginBottom: 12,
  },
  noPondsTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
    marginBottom: 8,
  },
  noPondsText: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
    paddingHorizontal: 8,
  },
  createFirstPondBtn: {
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 14,
    width: '100%',
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  createFirstPondBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  infoPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    marginTop: 16,
  },
  infoPillText: {
    fontSize: 12,
    color: Colors.primaryDark,
    flex: 1,
    lineHeight: 16,
  },

  /* Selected Pond Selector Card */
  selectedPondCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    marginBottom: 8,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3
  },
  pondSelectorCol: {
    flex: 1,
    paddingRight: 10
  },
  selectedPondLabel: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 2
  },
  selectedPondName: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.3,
    marginBottom: 4
  },
  speciesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  speciesDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: Colors.primary
  },
  speciesText: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.primaryDark
  },
  deviceLinkedText: {
    fontSize: 12.5,
    color: '#047857',
    fontWeight: '700',
  },
  deviceUnlinkedText: {
    fontSize: 12.5,
    color: '#B45309',
    fontWeight: '700',
  },
  pondThumbWrap: {
    position: 'relative'
  },
  pondThumb: {
    width: 64,
    height: 64,
    borderRadius: 16
  },
  chevronBubble: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF'
  },

  /* Offline Adaptation Banner */
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    borderWidth: 1.5,
    borderColor: '#F59E0B',
    borderRadius: 16,
    padding: 12,
    marginBottom: 12,
    shadowColor: '#92400E',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2
  },
  offlineIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FDE68A',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10
  },
  offlineTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#92400E',
    marginBottom: 2
  },
  offlineSub: {
    fontSize: 12,
    color: '#78350F',
    fontWeight: '600',
    lineHeight: 16
  },
  retryBtn: {
    backgroundColor: '#D97706',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800'
  },
  onlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#ECFDF5',
    borderWidth: 1.5,
    borderColor: '#A7F3D0',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 10
  },
  onlineDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#10B981',
    marginRight: 6
  },
  onlineBannerText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#065F46'
  },

  /* Live Readings Grid */
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
    marginBottom: 10
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0F172A'
  },
  sectionMeta: {
    fontSize: 13,
    color: '#334155',
    fontWeight: '600'
  },
  readingsRow: {
    flexDirection: 'row',
    gap: 8
  },
  readingCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 3
  },
  readingIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6
  },
  readingLabel: {
    fontSize: 12.5,
    color: '#334155',
    fontWeight: '700',
    marginBottom: 4,
    textAlign: 'center'
  },
  readingValue: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 6,
    textAlign: 'center'
  },
  unitText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569'
  },
  readingPill: {
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 8,
    marginBottom: 5
  },
  readingPillText: {
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase'
  },
  readingRangeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#475569',
    textAlign: 'center'
  },

  /* Connect Sensor Banner */
  connectSensorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 16,
    padding: 14,
    marginTop: 12,
  },
  connectSensorTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E40AF',
  },
  connectSensorSub: {
    fontSize: 11,
    color: '#3B82F6',
    marginTop: 2,
    lineHeight: 15,
  },
  connectSensorBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
  },

  /* Quick Actions Row */
  quickActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
    marginBottom: 6
  },
  actionPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    paddingVertical: 12,
    borderRadius: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2
  },
  actionPillText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0F172A'
  },

  /* Forecast Mini-Card */
  forecastCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    marginTop: 12,
    marginBottom: 14,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3
  },
  forecastHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8
  },
  forecastTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0F172A'
  },
  forecastSub: {
    fontSize: 12.5,
    color: '#475569',
    fontWeight: '600',
    marginTop: 2
  },
  forecastBadge: {
    backgroundColor: Colors.goodBg,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10
  },
  forecastBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.good
  },
  sparklineWrap: {
    height: 70,
    position: 'relative',
    justifyContent: 'flex-end',
    marginTop: 8
  },
  sparklineGridLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 20,
    height: 1,
    backgroundColor: '#F1F5F9'
  },
  forecastMetricsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 12,
    marginBottom: 10
  },
  forecastMetricCol: {
    alignItems: 'center',
    flex: 1
  },
  forecastMetricDivider: {
    width: 1,
    backgroundColor: '#E2E8F0',
    marginVertical: 2
  },
  forecastMetricLabel: {
    fontSize: 11,
    color: '#475569',
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.2
  },
  forecastMetricValue: {
    fontSize: 14.5,
    fontWeight: '800',
    marginTop: 3
  },
  forecastTapPrompt: {
    fontSize: 12.5,
    color: Colors.primary,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 2
  },
  forecastEmptyBox: {
    marginTop: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    borderRadius: 12
  },
  forecastEmptyText: {
    fontSize: 12.5,
    color: '#475569',
    fontWeight: '500',
    lineHeight: 18,
    marginBottom: 6
  },

  /* Pond Selector Modal */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24
  },
  pickerModalCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 8
  },
  pickerModalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginBottom: 14
  },
  pickerPondItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 14,
    marginBottom: 6,
    backgroundColor: '#F8FAFC'
  },
  pickerPondItemSelected: {
    backgroundColor: Colors.primaryLight,
    borderWidth: 1,
    borderColor: '#BFDBFE'
  },
  pickerItemName: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 2
  },
  pickerItemSpecies: {
    fontSize: 12,
    color: Colors.textMuted,
    fontWeight: '500'
  },
  addPondModalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    borderStyle: 'dashed',
    marginTop: 10
  },
  addPondModalBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.primary
  }
});
