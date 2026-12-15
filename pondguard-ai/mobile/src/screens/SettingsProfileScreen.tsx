import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  Switch,
  ActivityIndicator,
  Animated,
  Platform,
} from 'react-native';
import {
  ArrowLeft,
  Sliders,
  Bell,
  RefreshCw,
  HelpCircle,
  Info,
  LogOut,
  ChevronRight,
  ChevronDown,
  Server,
  Sparkles,
  Check,
  Globe,
  Wifi,
  WifiOff,
  Loader,
  Shield,
  Database,
  Droplets,
  Zap,
  BookOpen,
  QrCode,
} from 'lucide-react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Colors } from '../theme/colors';
import { Fonts } from '../theme/typography';
import { apiService } from '../services/apiService';
import { saveBaseUrl, loadBaseUrl } from '../services/offlineCache';
import { AquaAvatar } from '../components/AquaAvatar';
import { useLanguage } from '../services/languageContext';

// ─────────────────────────────────────────────────────────────────────────────
// Types & Constants
// ─────────────────────────────────────────────────────────────────────────────

interface Props {
  userEmail: string;
  userFullName?: string;
  userRole?: string;
  onLogout: () => void;
  onBack: () => void;
  onNavigateSync?: () => void;
  onNavigateQRConnect?: () => void;
}

type ConnectionState = 'connected' | 'disconnected' | 'connecting';

const PRIMARY = '#1677E8';
const ALERTS_KEY = 'alerts_enabled';

// ─────────────────────────────────────────────────────────────────────────────
// Expandable Section Component
// ─────────────────────────────────────────────────────────────────────────────

interface ExpandableCardProps {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  accentColor?: string;
}

const ExpandableCard: React.FC<ExpandableCardProps> = ({
  title,
  subtitle,
  icon,
  children,
  accentColor = PRIMARY,
}) => {
  const [expanded, setExpanded] = useState(false);

  return (
    <View>
      <TouchableOpacity
        style={styles.menuRow}
        onPress={() => setExpanded((v) => !v)}
        activeOpacity={0.7}
      >
        <View style={[styles.menuIconWrap, { backgroundColor: `${accentColor}14` }]}>
          {icon}
        </View>
        <View style={styles.menuTextCol}>
          <Text style={styles.menuItemTitle}>{title}</Text>
          <Text style={styles.menuItemSubtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        </View>
        {expanded ? (
          <ChevronDown size={18} color={Colors.textMuted} />
        ) : (
          <ChevronRight size={18} color={Colors.textMuted} />
        )}
      </TouchableOpacity>

      {expanded && (
        <View style={styles.expandedContent}>{children}</View>
      )}
    </View>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// Main Screen
// ─────────────────────────────────────────────────────────────────────────────

export const SettingsProfileScreen: React.FC<Props> = ({
  userEmail,
  userFullName,
  userRole,
  onLogout,
  onBack,
  onNavigateSync,
  onNavigateQRConnect,
}) => {
  const { language, setLanguage, t } = useLanguage();

  // ── Connection / Network state ──────────────────────────────────────────
  const [gatewayUrl, setGatewayUrl] = useState(apiService.getBasePiUrl());
  const [manualUrl, setManualUrl] = useState('');
  const [connectionState, setConnectionState] = useState<ConnectionState>('disconnected');
  const [pingResult, setPingResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [testingGateway, setTestingGateway] = useState(false);
  const [autoScanning, setAutoScanning] = useState(false);

  // ── Settings state ──────────────────────────────────────────────────────
  const [alertsEnabled, setAlertsEnabled] = useState(true);

  // ── Load persisted values ───────────────────────────────────────────────
  useEffect(() => {
    // Load saved URL
    loadBaseUrl().then((saved) => {
      const url = saved || apiService.getBasePiUrl();
      setGatewayUrl(url);
      setManualUrl(url);
    });

    // Load alerts pref
    AsyncStorage.getItem(ALERTS_KEY).then((val) => {
      if (val !== null) setAlertsEnabled(val === 'true');
    });

    // Initial connection check
    checkCurrentConnection();
  }, []);

  const checkCurrentConnection = useCallback(async () => {
    setConnectionState('connecting');
    const res = await apiService.checkGatewayHealth();
    setConnectionState(res.ok ? 'connected' : 'disconnected');
  }, []);

  // ── Auto-discover ───────────────────────────────────────────────────────
  const handleAutoScan = async () => {
    setAutoScanning(true);
    setConnectionState('connecting');
    setPingResult(null);
    try {
      const found = await apiService.autoDiscoverGateway();
      if (found) {
        setGatewayUrl(found);
        setManualUrl(found);
        setConnectionState('connected');
        setPingResult({ ok: true, message: `Auto-discovered: ${found}` });
      } else {
        setConnectionState('disconnected');
        setPingResult({ ok: false, message: 'No PondGuard server found on this network.' });
      }
    } catch {
      setConnectionState('disconnected');
      setPingResult({ ok: false, message: 'Scan failed. Check your Wi-Fi connection.' });
    } finally {
      setAutoScanning(false);
    }
  };

  // ── Test & Save ─────────────────────────────────────────────────────────
  const handleTestAndSave = async () => {
    const clean = manualUrl.trim();
    if (!clean) {
      Alert.alert('Required', 'Please enter a server URL.');
      return;
    }
    setTestingGateway(true);
    setConnectionState('connecting');
    setPingResult(null);
    try {
      const res = await apiService.checkGatewayHealth(clean);
      apiService.setBasePiUrl(clean);
      await saveBaseUrl(clean);
      setGatewayUrl(clean);
      if (res.ok) {
        setConnectionState('connected');
        setPingResult({ ok: true, message: `✓ Connected & verified — ${clean}` });
      } else {
        setConnectionState('disconnected');
        setPingResult({
          ok: false,
          message: `Saved, but health check failed: ${res.error ?? 'unknown'}`,
        });
      }
    } catch (e: any) {
      setConnectionState('disconnected');
      setPingResult({ ok: false, message: `Error: ${e?.message ?? 'Connection failed'}` });
    } finally {
      setTestingGateway(false);
    }
  };

  // ── Alerts toggle ───────────────────────────────────────────────────────
  const handleAlertsToggle = async (value: boolean) => {
    setAlertsEnabled(value);
    await AsyncStorage.setItem(ALERTS_KEY, value ? 'true' : 'false');
  };

  // ── Connection indicator dot ────────────────────────────────────────────
  const connDot =
    connectionState === 'connected'
      ? '🟢'
      : connectionState === 'connecting'
      ? '🟡'
      : '🔴';
  const connLabel =
    connectionState === 'connected'
      ? 'Connected'
      : connectionState === 'connecting'
      ? 'Connecting...'
      : 'Disconnected';
  const connColor =
    connectionState === 'connected'
      ? Colors.good
      : connectionState === 'connecting'
      ? Colors.warning
      : Colors.critical;

  // ── Avatar initial ──────────────────────────────────────────────────────
  const initial = (userFullName || userEmail || 'U').charAt(0).toUpperCase();

  // ─────────────────────────────────────────────────────────────────────────
  // Render
  // ─────────────────────────────────────────────────────────────────────────
  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {/* ── Header ───────────────────────────────────────────────────── */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack} activeOpacity={0.75}>
          <ArrowLeft size={20} color={Colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Profile & Settings</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* ── User Profile Card ─────────────────────────────────────────── */}
      <View style={styles.profileCard}>
        {/* Blue Avatar with Initial */}
        <View style={styles.avatarCircle}>
          <Text style={styles.avatarInitial}>{initial}</Text>
        </View>

        <View style={styles.userInfoCol}>
          <Text style={styles.userName}>{userFullName || 'Fish Farmer'}</Text>
          <Text style={styles.userRole}>
            {userRole ? `${userRole.toUpperCase()} · Pond Owner` : 'Pond Owner'}
          </Text>
          <Text style={styles.userEmail}>{userEmail}</Text>
        </View>
      </View>

      {/* ── Aqua Companion Badge ──────────────────────────────────────── */}
      <View style={styles.aquaBadgeCard}>
        <AquaAvatar size={46} status="good" />
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.aquaBadgeTitle}>AQUA AI COMPANION</Text>
          <Text style={styles.aquaBadgeSubtitle}>Active · Watching your ponds 24/7</Text>
        </View>
        <View style={styles.aquaStatusDot} />
      </View>

      {/* ═══════════════════════════════════════════════════════════════
          CONNECTION / NETWORK STATUS CARD  (most important section)
      ═══════════════════════════════════════════════════════════════ */}
      <View style={styles.menuSection}>
        <Text style={styles.sectionHeader}>Connection & Network</Text>

        <View style={styles.connectionCard}>
          {/* Card header row */}
          <View style={styles.connCardHeader}>
            <View style={[styles.connIconBg, { backgroundColor: `${PRIMARY}18` }]}>
              <Server size={20} color={PRIMARY} />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.connCardTitle}>Raspberry Pi Gateway</Text>
              <Text style={styles.connCurrentUrl} numberOfLines={1}>
                {gatewayUrl}
              </Text>
            </View>
            {/* Live status pill */}
            <View style={[styles.statusPill, { backgroundColor: `${connColor}18` }]}>
              <Text style={[styles.statusPillText, { color: connColor }]}>
                {connDot} {connLabel}
              </Text>
            </View>
          </View>

          {/* Description */}
          <Text style={styles.connDesc}>
            PondGuard AI automatically finds your Raspberry Pi on the same Wi-Fi network. If it
            fails, enter the IP address manually below.
          </Text>

          {/* Auto-scan button */}
          <TouchableOpacity
            style={[styles.autoScanBtn, autoScanning && { opacity: 0.75 }]}
            onPress={handleAutoScan}
            disabled={autoScanning || testingGateway}
            activeOpacity={0.85}
          >
            {autoScanning ? (
              <ActivityIndicator size="small" color={PRIMARY} />
            ) : (
              <Wifi size={15} color={PRIMARY} />
            )}
            <Text style={styles.autoScanText}>
              {autoScanning ? 'Scanning network...' : 'Find Server Automatically'}
            </Text>
          </TouchableOpacity>

          {/* Scan Hotspot QR button */}
          {onNavigateQRConnect && (
            <TouchableOpacity
              style={[styles.autoScanBtn, { marginTop: 8 }]}
              onPress={onNavigateQRConnect}
              disabled={autoScanning || testingGateway}
              activeOpacity={0.85}
            >
              <QrCode size={15} color={PRIMARY} />
              <Text style={styles.autoScanText}>Scan Device Hotspot QR Code</Text>
            </TouchableOpacity>
          )}

          {/* Divider */}
          <View style={styles.connDivider}>
            <View style={styles.connDividerLine} />
            <Text style={styles.connDividerText}>or enter manually</Text>
            <View style={styles.connDividerLine} />
          </View>

          {/* Manual URL input */}
          <Text style={styles.inputLabel}>Server URL</Text>
          <TextInput
            style={styles.urlInput}
            value={manualUrl}
            onChangeText={setManualUrl}
            placeholder="http://192.168.1.50:8000"
            placeholderTextColor={Colors.textLight}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            selectTextOnFocus
          />

          {/* Ping / status result */}
          {pingResult && (
            <View
              style={[
                styles.pingBanner,
                { backgroundColor: pingResult.ok ? '#F0FDF4' : '#FFF5F5' },
              ]}
            >
              <Text
                style={[
                  styles.pingBannerText,
                  { color: pingResult.ok ? Colors.good : Colors.critical },
                ]}
              >
                {pingResult.message}
              </Text>
            </View>
          )}

          {/* Test & Save button */}
          <TouchableOpacity
            style={[styles.testSaveBtn, testingGateway && { opacity: 0.75 }]}
            onPress={handleTestAndSave}
            disabled={testingGateway || autoScanning}
            activeOpacity={0.88}
          >
            {testingGateway ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Shield size={15} color="#FFFFFF" />
                <Text style={styles.testSaveBtnText}>Test & Save</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* ── Language Toggle ───────────────────────────────────────────── */}
      <View style={styles.menuSection}>
        <Text style={styles.sectionHeader}>{t.language}</Text>
        <View style={styles.sectionCard}>
          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => setLanguage('en')}
            activeOpacity={0.8}
          >
            <View style={[styles.menuIconWrap, { backgroundColor: `${PRIMARY}14` }]}>
              <Globe size={18} color={PRIMARY} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={styles.menuItemTitle}>{t.langEn}</Text>
              <Text style={styles.menuItemSubtitle}>English</Text>
            </View>
            {language === 'en' && <Check size={18} color={Colors.good} />}
          </TouchableOpacity>

          <View style={styles.menuDivider} />

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => setLanguage('tl')}
            activeOpacity={0.8}
          >
            <View style={[styles.menuIconWrap, { backgroundColor: `${Colors.phTeal}14` }]}>
              <Globe size={18} color={Colors.phTeal} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={styles.menuItemTitle}>{t.langTl}</Text>
              <Text style={styles.menuItemSubtitle}>Filipino (Tagalog)</Text>
            </View>
            {language === 'tl' && <Check size={18} color={Colors.good} />}
          </TouchableOpacity>
        </View>
      </View>

      {/* ── Pond & Sensor Settings ────────────────────────────────────── */}
      <View style={styles.menuSection}>
        <Text style={styles.sectionHeader}>Pond & Sensor Settings</Text>
        <View style={styles.sectionCard}>

          {/* Water Quality Thresholds — expandable */}
          <ExpandableCard
            title="Water Quality Thresholds"
            subtitle="Safe ranges for pH, DO, Ammonia"
            icon={<Sliders size={18} color={PRIMARY} />}
            accentColor={PRIMARY}
          >
            <View style={styles.thresholdTable}>
              <Text style={styles.thresholdNote}>
                These are standard safe ranges. Per-pond thresholds can be adjusted in the Pond
                Details screen.
              </Text>
              {[
                { param: 'pH', range: '6.5 – 8.5', icon: '🔵', color: Colors.phTeal },
                {
                  param: 'Dissolved Oxygen',
                  range: '≥ 5.0 mg/L',
                  icon: '💧',
                  color: Colors.doCyan,
                },
                {
                  param: 'Ammonia (NH₃)',
                  range: '< 0.5 mg/L',
                  icon: '⚗️',
                  color: Colors.ammoniaAmber,
                },
                {
                  param: 'Temperature',
                  range: '25 – 32 °C',
                  icon: '🌡️',
                  color: Colors.tempOrange,
                },
              ].map((row, i) => (
                <View key={i} style={styles.thresholdRow}>
                  <Text style={styles.thresholdIcon}>{row.icon}</Text>
                  <Text style={[styles.thresholdParam, { color: row.color }]}>{row.param}</Text>
                  <Text style={styles.thresholdRange}>{row.range}</Text>
                </View>
              ))}
            </View>
          </ExpandableCard>

          <View style={styles.menuDivider} />

          {/* Alert Notifications — Switch toggle */}
          <View style={styles.menuRow}>
            <View style={[styles.menuIconWrap, { backgroundColor: `${Colors.warning}14` }]}>
              <Bell size={18} color={Colors.warning} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={styles.menuItemTitle}>Alert Notifications</Text>
              <Text style={styles.menuItemSubtitle}>
                {alertsEnabled
                  ? "Alerts active — you will be notified of issues"
                  : 'Alerts disabled'}
              </Text>
            </View>
            <Switch
              value={alertsEnabled}
              onValueChange={handleAlertsToggle}
              trackColor={{ false: Colors.border, true: `${PRIMARY}60` }}
              thumbColor={alertsEnabled ? PRIMARY : '#CBD5E1'}
            />
          </View>

          <View style={styles.menuDivider} />

          {/* Farm Records & Backup */}
          <TouchableOpacity
            style={styles.menuRow}
            onPress={() =>
              onNavigateSync
                ? onNavigateSync()
                : Alert.alert(
                    'Farm Records',
                    'Your pond records are stored on this device and backed up automatically.',
                  )
            }
            activeOpacity={0.7}
          >
            <View style={[styles.menuIconWrap, { backgroundColor: `${Colors.good}14` }]}>
              <Database size={18} color={Colors.good} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={styles.menuItemTitle}>Farm Records & Backup</Text>
              <Text style={styles.menuItemSubtitle}>Saved history & automatic sync</Text>
            </View>
            <ChevronRight size={18} color={Colors.textMuted} />
          </TouchableOpacity>
        </View>
      </View>

      {/* ── Help & System ─────────────────────────────────────────────── */}
      <View style={styles.menuSection}>
        <Text style={styles.sectionHeader}>Help & System</Text>
        <View style={styles.sectionCard}>

          {/* Water Quality Guide — expandable */}
          <ExpandableCard
            title="Water Quality Guide"
            subtitle="Safe ranges & aeration tips for farmers"
            icon={<BookOpen size={18} color={Colors.doCyan} />}
            accentColor={Colors.doCyan}
          >
            <View style={styles.guideContent}>
              <Text style={styles.guideTitle}>🌊 Fish Farmer's Quick Reference</Text>
              {[
                {
                  tip: 'Dissolved Oxygen',
                  detail: 'Keep DO above 5.0 mg/L at all times. Run aerators during early morning (3–6 AM) when DO naturally drops.',
                },
                {
                  tip: 'pH Balance',
                  detail: 'Optimal pH is 6.5–8.5. Lime application helps stabilize pH in acidic ponds.',
                },
                {
                  tip: 'Ammonia Control',
                  detail: 'Ammonia above 0.5 mg/L is toxic. Reduce stocking density and feeding if levels rise.',
                },
                {
                  tip: 'Temperature',
                  detail: 'Tilapia and Bangus thrive at 25–32°C. Extreme heat reduces oxygen capacity.',
                },
              ].map((item, i) => (
                <View key={i} style={styles.guideTip}>
                  <Text style={styles.guideTipTitle}>{item.tip}</Text>
                  <Text style={styles.guideTipText}>{item.detail}</Text>
                </View>
              ))}
            </View>
          </ExpandableCard>

          <View style={styles.menuDivider} />

          {/* About PondGuard AI — expandable */}
          <ExpandableCard
            title="About PondGuard AI"
            subtitle="Version 2.0.0 · Powered by Aqua AI"
            icon={<Sparkles size={18} color={PRIMARY} />}
            accentColor={PRIMARY}
          >
            <View style={styles.aboutContent}>
              <View style={styles.aboutRow}>
                <Text style={styles.aboutLabel}>App Name</Text>
                <Text style={styles.aboutValue}>PondGuard AI</Text>
              </View>
              <View style={styles.aboutRow}>
                <Text style={styles.aboutLabel}>Version</Text>
                <Text style={styles.aboutValue}>2.0.0</Text>
              </View>
              <View style={styles.aboutRow}>
                <Text style={styles.aboutLabel}>AI Assistant</Text>
                <Text style={styles.aboutValue}>Aqua AI v2</Text>
              </View>
              <View style={styles.aboutRow}>
                <Text style={styles.aboutLabel}>Platform</Text>
                <Text style={styles.aboutValue}>{Platform.OS === 'ios' ? 'iOS' : 'Android'}</Text>
              </View>
              <View style={styles.aboutRow}>
                <Text style={styles.aboutLabel}>Backend</Text>
                <Text style={styles.aboutValue} numberOfLines={1}>
                  {gatewayUrl}
                </Text>
              </View>
              <Text style={styles.aboutFooter}>
                Smart Aquaculture Monitoring System for Filipino fish farmers. 🐟
              </Text>
            </View>
          </ExpandableCard>
        </View>
      </View>

      {/* ── Sign Out ──────────────────────────────────────────────────── */}
      <TouchableOpacity
        style={styles.logoutBtn}
        onPress={() =>
          Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Sign Out', style: 'destructive', onPress: onLogout },
          ])
        }
        activeOpacity={0.85}
      >
        <LogOut size={17} color={Colors.critical} style={{ marginRight: 8 }} />
        <Text style={styles.logoutText}>Sign Out</Text>
      </TouchableOpacity>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 100,
  },

  // ── Header ──────────────────────────────────────────────────────────────
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: Fonts.bold,
    fontSize: 19,
    color: Colors.textPrimary,
    letterSpacing: -0.3,
  },

  // ── Profile Card ─────────────────────────────────────────────────────────
  profileCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 3,
  },
  avatarCircle: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
    shadowColor: PRIMARY,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  avatarInitial: {
    fontFamily: Fonts.bold,
    fontSize: 26,
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  userInfoCol: {
    flex: 1,
  },
  userName: {
    fontFamily: Fonts.bold,
    fontSize: 17,
    color: Colors.textPrimary,
    marginBottom: 2,
  },
  userRole: {
    fontFamily: Fonts.semiBold,
    fontSize: 12,
    color: PRIMARY,
    marginBottom: 3,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  userEmail: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: Colors.textMuted,
  },

  // ── Aqua Badge ───────────────────────────────────────────────────────────
  aquaBadgeCard: {
    backgroundColor: '#EBF5FF',
    borderRadius: 16,
    padding: 13,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    marginBottom: 20,
  },
  aquaBadgeTitle: {
    fontFamily: Fonts.bold,
    fontSize: 12,
    color: Colors.primaryDark,
    marginBottom: 2,
    letterSpacing: 0.5,
  },
  aquaBadgeSubtitle: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  aquaStatusDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: Colors.good,
    marginLeft: 8,
    shadowColor: Colors.good,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 4,
  },

  // ── Section Headers & Wrappers ────────────────────────────────────────────
  menuSection: {
    marginBottom: 20,
  },
  sectionHeader: {
    fontFamily: Fonts.bold,
    fontSize: 11,
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 8,
    marginLeft: 4,
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },

  // ── Menu Row ─────────────────────────────────────────────────────────────
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    paddingHorizontal: 14,
  },
  menuIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  menuTextCol: {
    flex: 1,
    marginRight: 8,
  },
  menuItemTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: Colors.textPrimary,
    marginBottom: 2,
  },
  menuItemSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: Colors.textMuted,
  },
  menuDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginLeft: 62,
  },

  // ── Expandable Content ───────────────────────────────────────────────────
  expandedContent: {
    backgroundColor: '#F8FAFC',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },

  // ── Threshold Table ───────────────────────────────────────────────────────
  thresholdTable: {
    gap: 6,
  },
  thresholdNote: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: Colors.textMuted,
    marginBottom: 10,
    lineHeight: 16,
  },
  thresholdRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  thresholdIcon: {
    fontSize: 16,
    marginRight: 8,
  },
  thresholdParam: {
    fontFamily: Fonts.semiBold,
    fontSize: 12,
    flex: 1,
  },
  thresholdRange: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: Colors.textSecondary,
  },

  // ── Water Quality Guide ───────────────────────────────────────────────────
  guideContent: {
    gap: 8,
  },
  guideTitle: {
    fontFamily: Fonts.bold,
    fontSize: 13,
    color: Colors.textPrimary,
    marginBottom: 4,
  },
  guideTip: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  guideTipTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: 12,
    color: Colors.doCyan,
    marginBottom: 3,
  },
  guideTipText: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: Colors.textSecondary,
    lineHeight: 16,
  },

  // ── About Content ─────────────────────────────────────────────────────────
  aboutContent: {
    gap: 6,
  },
  aboutRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 5,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  aboutLabel: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: Colors.textMuted,
  },
  aboutValue: {
    fontFamily: Fonts.semiBold,
    fontSize: 12,
    color: Colors.textPrimary,
    maxWidth: '60%',
    textAlign: 'right',
  },
  aboutFooter: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: Colors.textMuted,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 16,
  },

  // ── Connection Card ───────────────────────────────────────────────────────
  connectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: `${PRIMARY}30`,
    padding: 16,
    shadowColor: PRIMARY,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  connCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  connIconBg: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  connCardTitle: {
    fontFamily: Fonts.bold,
    fontSize: 15,
    color: Colors.textPrimary,
    marginBottom: 2,
  },
  connCurrentUrl: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: Colors.textMuted,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  statusPillText: {
    fontFamily: Fonts.semiBold,
    fontSize: 11,
  },
  connDesc: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: Colors.textSecondary,
    lineHeight: 18,
    marginBottom: 14,
    backgroundColor: '#F8FAFC',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  autoScanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: `${PRIMARY}10`,
    borderWidth: 1.5,
    borderColor: `${PRIMARY}30`,
    paddingVertical: 11,
    borderRadius: 12,
    marginBottom: 16,
  },
  autoScanText: {
    fontFamily: Fonts.semiBold,
    fontSize: 13,
    color: PRIMARY,
  },
  connDivider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
    gap: 8,
  },
  connDividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.border,
  },
  connDividerText: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: Colors.textMuted,
  },
  inputLabel: {
    fontFamily: Fonts.semiBold,
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: 6,
    marginLeft: 2,
  },
  urlInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: Colors.textPrimary,
    marginBottom: 10,
  },
  pingBanner: {
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  pingBannerText: {
    fontFamily: Fonts.semiBold,
    fontSize: 12,
    lineHeight: 17,
  },
  testSaveBtn: {
    backgroundColor: PRIMARY,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 12,
    shadowColor: PRIMARY,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  testSaveBtnText: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: '#FFFFFF',
  },

  // ── Logout ────────────────────────────────────────────────────────────────
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEE2E2',
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FECACA',
    marginTop: 4,
  },
  logoutText: {
    fontFamily: Fonts.bold,
    fontSize: 14,
    color: Colors.critical,
  },
});
