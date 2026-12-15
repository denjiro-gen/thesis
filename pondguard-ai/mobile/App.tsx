import { Buffer } from 'buffer';
declare const global: any;
if (typeof global !== 'undefined' && typeof global.Buffer === 'undefined') {
  global.Buffer = Buffer;
}

import React, { useState, useEffect } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, ActivityIndicator } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Home, Waves, Cpu, Bell, User, Plus, Fish, Calendar, History as HistoryIcon, Settings as SettingsIcon } from 'lucide-react-native';
import {
  useFonts,
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
} from '@expo-google-fonts/poppins';
import { Colors } from './src/theme/colors';
import { Fonts } from './src/theme/typography';
import { PondProfile, DeviceInfo, UserProfile } from './src/types';
import { apiService } from './src/services/apiService';
import {
  saveSession,
  loadSession,
  clearSession,
  loadCachedPonds,
  addOrUpdateCachedPond,
  loadBaseUrl,
} from './src/services/offlineCache';
import { clearWidget } from './src/services/widget/widgetBridge';

// Import all 16 screens
import { AuthScreen } from './src/screens/AuthScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { QRScannerScreen } from './src/screens/QRScannerScreen';
import { DevicePairingScreen } from './src/screens/DevicePairingScreen';
import { PondWizardScreen } from './src/screens/PondWizardScreen';
import { LiveMonitoringScreen } from './src/screens/LiveMonitoringScreen';
import { ForecastDashboardScreen } from './src/screens/ForecastDashboardScreen';
import { HistoricalChartsScreen } from './src/screens/HistoricalChartsScreen';
import { RiskAlertDetailsScreen } from './src/screens/RiskAlertDetailsScreen';
import { NotificationHistoryScreen } from './src/screens/NotificationHistoryScreen';
import { SensorCalibrationScreen } from './src/screens/SensorCalibrationScreen';
import { PowerTelemetryScreen } from './src/screens/PowerTelemetryScreen';
import { SyncStatusScreen } from './src/screens/SyncStatusScreen';
import { ModelPerformanceScreen } from './src/screens/ModelPerformanceScreen';
import { PondsListScreen } from './src/screens/PondsListScreen';
import { DevicesListScreen } from './src/screens/DevicesListScreen';
import { DeviceConfigScreen } from './src/screens/DeviceConfigScreen';
import { SettingsProfileScreen } from './src/screens/SettingsProfileScreen';
import { WifiProvisioningScreen } from './src/screens/WifiProvisioningScreen';
import QRConnectScreen from './src/screens/QRConnectScreen';
import { autoConnect } from './src/services/autoConnect';
import { LanguageProvider, useLanguage } from './src/services/languageContext';
import { pushReadingToWidget } from './src/services/widget/widgetBridge';

type ScreenName =
  | 'AUTH'
  | 'HOME'
  | 'PONDS'
  | 'DEVICES'
  | 'QR_SCANNER'
  | 'DEVICE_PAIRING'
  | 'POND_WIZARD'
  | 'LIVE_MONITORING'
  | 'FORECAST_DASHBOARD'
  | 'HISTORICAL_CHARTS'
  | 'RISK_ALERTS'
  | 'NOTIFICATION_HISTORY'
  | 'SENSOR_CALIBRATION'
  | 'POWER_TELEMETRY'
  | 'SYNC_STATUS'
  | 'MODEL_PERFORMANCE'
  | 'DEVICE_CONFIG'
  | 'SETTINGS_PROFILE'
  | 'WIFI_PROVISION'
  | 'QR_CONNECT';

function MainApp() {
  const { t } = useLanguage();
  const [fontsLoaded] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
  });

  // Start on AUTH — session is restored from AsyncStorage on mount
  const [currentScreen, setCurrentScreen] = useState<ScreenName>('AUTH');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [ponds, setPonds] = useState<PondProfile[]>([]);
  const [selectedPond, setSelectedPond] = useState<PondProfile | null>(null);
  const [selectedDevice, setSelectedDevice] = useState<DeviceInfo | null>(null);
  const [scannedClaimData, setScannedClaimData] = useState<{ deviceId: string; claimToken: string } | null>(null);

  // --- Restore session & cached ponds on app startup ---
  useEffect(() => {
    (async () => {
      // 1. Restore saved base URL first (fastest path — user already configured)
      const savedUrl = await loadBaseUrl();
      if (savedUrl && !savedUrl.includes('trycloudflare.com') && !savedUrl.includes('192.168.1.5')) {
        apiService.setBasePiUrl(savedUrl);
      } else {
        // Default to Pi AP gateway — will be verified/updated by autoConnect below
        apiService.setBasePiUrl('http://192.168.4.1:8000');
      }

      // 2. Restore saved session first so we know user ID
      const session = await loadSession();
      if (session && session.user && session.token) {
        apiService.setAuthToken(session.token);
        const restoredUser: UserProfile = {
          id: session.user.id,
          username: session.user.username,
          fullName: session.user.full_name || session.user.fullName || '',
          role: session.user.role || 'farmer',
        };
        setUser(restoredUser);
        // Load this user's cached ponds immediately (offline-first)
        const cachedPonds = await loadCachedPonds(session.user.id);
        if (cachedPonds.length > 0) {
          setPonds(cachedPonds);
          setSelectedPond(cachedPonds[0]);
          syncWidgetWithPond(cachedPonds[0]);
        }
        setCurrentScreen('HOME');
        // Fetch fresh authoritative ponds from edge server/Supabase
        refreshPonds(session.user.id);
      }

      // 3. Run QR-first auto-connect in background and refresh ponds once Pi is found
      autoConnect().then((res) => {
        if (res?.url) {
          apiService.setBasePiUrl(res.url);
          if (session?.user?.id) {
            refreshPonds(session.user.id);
          }
        } else {
          apiService.runBackgroundDiscovery();
        }
      });
    })();
  }, []);

  // Centralized pond refresher (syncs database -> state -> AsyncStorage)
  const syncWidgetWithPond = async (p?: PondProfile | null) => {
    if (!p?.pondId) return;
    try {
      const reads = await apiService.getReadings(p.pondId, 1);
      if (reads && reads.length > 0) {
        pushReadingToWidget(p, reads[0]);
      }
    } catch {}
  };

  const refreshPonds = async (targetUserId?: string): Promise<PondProfile[]> => {
    const uid = targetUserId || user?.id;
    if (!uid) return [];
    try {
      const fetched = await apiService.getPonds(uid);
      if (fetched && Array.isArray(fetched)) {
        setPonds(fetched);
        setSelectedPond(prev => {
          if (!prev) return fetched[0] || null;
          const found = fetched.find(p => p.pondId === prev.pondId);
          return found || fetched[0] || null;
        });
        if (fetched.length > 0) {
          syncWidgetWithPond(fetched[0]);
        }
        return fetched;
      }
    } catch (e) {
      console.warn('[App] refreshPonds error:', e);
    }
    return ponds;
  };

  // Helper: called after successful login or register
  const handleLoginSuccess = async (loggedInUser: UserProfile) => {
    setUser(loggedInUser);
    // Run auto-discovery again after login (network might have changed)
    apiService.runBackgroundDiscovery();
    // Load this user's cached ponds immediately (offline-first)
    const cached = await loadCachedPonds(loggedInUser.id);
    if (cached.length > 0) {
      setPonds(cached);
      setSelectedPond(cached[0]);
      syncWidgetWithPond(cached[0]);
    } else {
      setPonds([]);
      setSelectedPond(null);
    }
    setCurrentScreen('HOME');
    // Fetch authoritative ponds from server/Supabase
    await refreshPonds(loggedInUser.id);
  };

  // Helper: logout clears session and resets all user-specific data
  const handleLogout = async () => {
    clearWidget();
    if (user) await clearSession();
    apiService.setAuthToken(null);
    setUser(null);
    setPonds([]);
    setSelectedPond(null);
    setSelectedDevice(null);
    setScannedClaimData(null);
    setCurrentScreen('AUTH');
  };

  if (!fontsLoaded) {
    return (
      <View style={{ flex: 1, backgroundColor: '#F8FAFC', justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  // Root Navigation Router
  const renderScreen = () => {
    if (!user || currentScreen === 'AUTH') {
      return (
        <AuthScreen
          onLoginSuccess={async (u) => {
            await handleLoginSuccess(u);
          }}
        />
      );
    }

    switch (currentScreen) {
      case 'HOME':
        return (
          <HomeScreen
            userId={user.id}
            userEmail={user.username}
            userFullName={user.fullName}
            initialPonds={ponds}
            onPondsUpdated={(updated) => setPonds(updated)}
            onSelectPond={(p) => {
              setSelectedPond(p);
              setCurrentScreen('LIVE_MONITORING');
            }}
            onNavigateAddDevice={() => setCurrentScreen('POND_WIZARD')}
            onNavigateQR={() => setCurrentScreen('QR_SCANNER')}
            onNavigateSyncStatus={() => setCurrentScreen('SYNC_STATUS')}
            onNavigateAlerts={() => setCurrentScreen('RISK_ALERTS')}
            onNavigateProfile={() => setCurrentScreen('SETTINGS_PROFILE')}
            onNavigateHistory={(p) => {
              setSelectedPond(p);
              setCurrentScreen('HISTORICAL_CHARTS');
            }}
            onNavigateForecast={(p) => {
              setSelectedPond(p);
              setCurrentScreen('FORECAST_DASHBOARD');
            }}
          />
        );

      case 'PONDS':
        return (
          <PondsListScreen
            ponds={ponds}
            userId={user.id}
            onSelectPond={(p) => {
              setSelectedPond(p);
              setCurrentScreen('LIVE_MONITORING');
            }}
            onNavigateForecast={(p) => {
              setSelectedPond(p);
              setCurrentScreen('FORECAST_DASHBOARD');
            }}
            onNavigateHistory={(p) => {
              setSelectedPond(p);
              setCurrentScreen('HISTORICAL_CHARTS');
            }}
            onAddPond={() => setCurrentScreen('POND_WIZARD')}
            onRefresh={() => refreshPonds(user.id)}
          />
        );

      case 'DEVICES':
        return (
          <DevicesListScreen
            ponds={ponds}
            onAddDevice={() => setCurrentScreen('QR_SCANNER')}
            onScanQR={() => setCurrentScreen('QR_SCANNER')}
            onSelectDevice={(d) => {
              setSelectedDevice(d);
              setCurrentScreen('DEVICE_CONFIG');
            }}
          />
        );

      case 'QR_SCANNER':
        return (
          <QRScannerScreen
            onScanComplete={(payload) => {
              setScannedClaimData(payload);
              setCurrentScreen('DEVICE_PAIRING');
            }}
            onCancel={() => setCurrentScreen('DEVICES')}
          />
        );

      case 'DEVICE_PAIRING':
        if (!scannedClaimData) return null;
        return (
          <DevicePairingScreen
            deviceId={scannedClaimData.deviceId}
            claimToken={scannedClaimData.claimToken}
            existingPonds={ponds}
            onPairingComplete={async (deviceId, pondId, createdPond) => {
              await refreshPonds(user.id);
              if (createdPond) {
                setSelectedPond(createdPond);
                setCurrentScreen('LIVE_MONITORING');
              } else if (pondId) {
                const found = ponds.find(p => p.pondId === pondId);
                if (found) setSelectedPond(found);
                setCurrentScreen('LIVE_MONITORING');
              } else {
                setCurrentScreen('HOME');
              }
            }}
            onLaunchPondWizard={() => setCurrentScreen('POND_WIZARD')}
            onCancel={() => setCurrentScreen('QR_SCANNER')}
          />
        );

      case 'POND_WIZARD':
        return (
          <PondWizardScreen
            userId={user.id}
            deviceId={scannedClaimData?.deviceId || ''}
            onFinish={async (p) => {
              await refreshPonds(user.id);
              setSelectedPond(p);
              setCurrentScreen('LIVE_MONITORING');
            }}
            onCancel={() => setCurrentScreen('HOME')}
          />
        );

      case 'LIVE_MONITORING':
        if (!selectedPond) { setCurrentScreen('HOME'); return null; }
        return (
          <LiveMonitoringScreen
            pond={selectedPond}
            onNavigateForecast={() => setCurrentScreen('FORECAST_DASHBOARD')}
            onNavigateHistory={() => setCurrentScreen('HISTORICAL_CHARTS')}
            onBack={() => setCurrentScreen('HOME')}
          />
        );

      case 'FORECAST_DASHBOARD':
        if (!selectedPond) { setCurrentScreen('HOME'); return null; }
        return (
          <ForecastDashboardScreen
            pond={selectedPond}
            onBack={() => setCurrentScreen('LIVE_MONITORING')}
            onNavigateModelPerf={() => setCurrentScreen('MODEL_PERFORMANCE')}
          />
        );

      case 'HISTORICAL_CHARTS':
        const histPond = selectedPond || ponds[0];
        if (!histPond) { setCurrentScreen('HOME'); return null; }
        return (
          <HistoricalChartsScreen
            pond={histPond}
            allPonds={ponds}
            onSelectPond={(p) => setSelectedPond(p)}
            onBack={() => setCurrentScreen('HOME')}
          />
        );

      case 'RISK_ALERTS':
        return (
          <RiskAlertDetailsScreen
            onBack={() => setCurrentScreen('HOME')}
            onNavigateHistory={() => setCurrentScreen('NOTIFICATION_HISTORY')}
          />
        );

      case 'NOTIFICATION_HISTORY':
        return (
          <NotificationHistoryScreen
            onBack={() => setCurrentScreen('RISK_ALERTS')}
          />
        );

      case 'SENSOR_CALIBRATION':
        if (!selectedPond) { setCurrentScreen('HOME'); return null; }
        return (
          <SensorCalibrationScreen
            pond={selectedPond}
            onBack={() => setCurrentScreen('LIVE_MONITORING')}
          />
        );

      case 'POWER_TELEMETRY':
        if (!selectedPond) { setCurrentScreen('HOME'); return null; }
        return (
          <PowerTelemetryScreen
            pond={selectedPond}
            onBack={() => setCurrentScreen('LIVE_MONITORING')}
          />
        );

      case 'SYNC_STATUS':
        return (
          <SyncStatusScreen
            onBack={() => setCurrentScreen('HOME')}
          />
        );

      case 'MODEL_PERFORMANCE':
        if (!selectedPond) { setCurrentScreen('HOME'); return null; }
        return (
          <ModelPerformanceScreen
            pond={selectedPond}
            onBack={() => setCurrentScreen('FORECAST_DASHBOARD')}
          />
        );

      case 'DEVICE_CONFIG':
        if (!selectedDevice) { setCurrentScreen('HOME'); return null; }
        return (
          <DeviceConfigScreen
            device={selectedDevice}
            onBack={() => setCurrentScreen('HOME')}
          />
        );

      case 'SETTINGS_PROFILE':
        return (
          <SettingsProfileScreen
            userEmail={user.username}
            userFullName={user.fullName}
            userRole={user.role}
            onLogout={handleLogout}
            onBack={() => setCurrentScreen('HOME')}
            onNavigateSync={() => setCurrentScreen('SYNC_STATUS')}
            onNavigateQRConnect={() => setCurrentScreen('QR_CONNECT')}
          />
        );

      case 'QR_CONNECT':
        return (
          <QRConnectScreen
            onConnected={(url) => {
              apiService.setBasePiUrl(url);
              if (user?.id) refreshPonds(user.id);
              setCurrentScreen('HOME');
            }}
            onBack={() => setCurrentScreen('SETTINGS_PROFILE')}
          />
        );

      case 'WIFI_PROVISION':
        return (
          <WifiProvisioningScreen
            onBack={() => setCurrentScreen('DEVICES')}
          />
        );

      default:
        return (
          <HomeScreen
            userEmail={user?.username}
            userFullName={user?.fullName}
            onSelectPond={() => { }}
            onNavigateAddDevice={() => { }}
            onNavigateSyncStatus={() => { }}
            onNavigateAlerts={() => { }}
          />
        );
    }
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style="dark" />

        {/* Screen Container */}
        <View style={styles.content}>{renderScreen()}</View>

        {/* Modern Minimalist Ocean Blue Bottom Navigation Bar */}
        {user && currentScreen !== 'AUTH' && (
          <View style={styles.navBarWrapper}>
            <View style={styles.navBar}>
              {/* 1. Home Tab */}
              <TouchableOpacity
                style={styles.navItem}
                onPress={() => setCurrentScreen('HOME')}
                activeOpacity={0.7}
              >
                <Home
                  size={22}
                  color={currentScreen === 'HOME' ? Colors.primary : Colors.textMuted}
                  strokeWidth={currentScreen === 'HOME' ? 2.5 : 1.8}
                />
                <Text style={[styles.navText, currentScreen === 'HOME' && styles.navTextActive]}>
                  {t.home}
                </Text>
              </TouchableOpacity>

              {/* 2. Ponds Tab */}
              <TouchableOpacity
                style={styles.navItem}
                onPress={() => setCurrentScreen('PONDS')}
                activeOpacity={0.7}
              >
                <Fish
                  size={22}
                  color={currentScreen === 'PONDS' ? Colors.primary : Colors.textMuted}
                  strokeWidth={currentScreen === 'PONDS' ? 2.5 : 1.8}
                />
                <Text style={[styles.navText, currentScreen === 'PONDS' && styles.navTextActive]}>
                  {t.ponds}
                </Text>
              </TouchableOpacity>

              {/* 3. Alerts Tab */}
              <TouchableOpacity
                style={styles.navItem}
                onPress={() => setCurrentScreen('RISK_ALERTS')}
                activeOpacity={0.7}
              >
                <Bell
                  size={22}
                  color={currentScreen === 'RISK_ALERTS' ? Colors.primary : Colors.textMuted}
                  strokeWidth={currentScreen === 'RISK_ALERTS' ? 2.5 : 1.8}
                />
                <Text style={[styles.navText, currentScreen === 'RISK_ALERTS' && styles.navTextActive]}>
                  {t.alerts}
                </Text>
              </TouchableOpacity>

              {/* 4. History Tab */}
              <TouchableOpacity
                style={styles.navItem}
                onPress={() => setCurrentScreen('HISTORICAL_CHARTS')}
                activeOpacity={0.7}
              >
                <Calendar
                  size={22}
                  color={currentScreen === 'HISTORICAL_CHARTS' ? Colors.primary : Colors.textMuted}
                  strokeWidth={currentScreen === 'HISTORICAL_CHARTS' ? 2.5 : 1.8}
                />
                <Text style={[styles.navText, currentScreen === 'HISTORICAL_CHARTS' && styles.navTextActive]}>
                  {(t as any).history || 'History'}
                </Text>
              </TouchableOpacity>

              {/* 5. Settings Tab */}
              <TouchableOpacity
                style={styles.navItem}
                onPress={() => setCurrentScreen('SETTINGS_PROFILE')}
                activeOpacity={0.7}
              >
                <SettingsIcon
                  size={22}
                  color={currentScreen === 'SETTINGS_PROFILE' ? Colors.primary : Colors.textMuted}
                  strokeWidth={currentScreen === 'SETTINGS_PROFILE' ? 2.5 : 1.8}
                />
                <Text style={[styles.navText, currentScreen === 'SETTINGS_PROFILE' && styles.navTextActive]}>
                  {t.settings}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <MainApp />
    </LanguageProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background
  },
  content: {
    flex: 1,
    backgroundColor: Colors.background
  },
  navBarWrapper: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 8,
    paddingBottom: 28,
    paddingTop: 10
  },
  navBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingHorizontal: 10
  },
  navItem: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 5,
    minWidth: 52,
    flex: 1,
  },
  navText: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 4
  },
  navTextActive: {
    fontFamily: Fonts.bold,
    color: Colors.primary,
  },
  centerFab: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: -20,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
    borderWidth: 3,
    borderColor: '#FFFFFF'
  }
});
