import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Alert,
  ActivityIndicator, Linking, Platform, ScrollView,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { saveQRPayload, loadQRPayload, probeUrl, QRPayload } from '../services/autoConnect';
import { apiService } from '../services/apiService';

interface Props {
  onConnected?: (url: string) => void;
  onBack?: () => void;
  navigation?: any;
}

// ─────────────────────────────────────────────────────────────────────────────
export default function QRConnectScreen({ onConnected, onBack, navigation }: Props) {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanning, setScanning]         = useState(true);
  const [connecting, setConnecting]     = useState(false);
  const [lastPayload, setLastPayload]   = useState<QRPayload | null>(null);
  const scannedRef = useRef(false);

  useEffect(() => {
    scannedRef.current = false;
    setScanning(true);
    setConnecting(false);
    loadQRPayload().then(setLastPayload);
  }, []);

  // ── QR Scan Handler ───────────────────────────────────────────────────────
  async function handleBarCodeScanned({ data }: { data: string }) {
    if (scannedRef.current) return;
    scannedRef.current = true;
    setScanning(false);

    try {
      const payload: QRPayload = JSON.parse(data);

      // Validate required fields
      if (!payload.ssid || !payload.ip || !payload.port || !payload.api_base) {
        Alert.alert(
          'Invalid QR Code',
          'This QR code does not contain PondGuard Wi-Fi connection info.\nPlease scan the Hotspot QR code on your PondGuard enclosure.',
          [{ text: 'Try Again', onPress: resetScan }]
        );
        return;
      }

      // Persist payload & update active API base URL
      await saveQRPayload(payload);
      apiService.setBasePiUrl(payload.api_base);
      setLastPayload(payload);

      // Guide user to connect to the Pi's Wi-Fi hotspot
      showWiFiInstructions(payload);
    } catch {
      Alert.alert(
        'Scan Error',
        'Could not read this QR code. Please point the camera at the PondGuard QR code and try again.',
        [{ text: 'Try Again', onPress: resetScan }]
      );
    }
  }

  function resetScan() {
    scannedRef.current = false;
    setScanning(true);
  }

  // ── Show Wi-Fi Instructions ───────────────────────────────────────────────
  function showWiFiInstructions(payload: QRPayload) {
    Alert.alert(
      `Connect to ${payload.device_name}`,
      `Your phone needs to join the PondGuard Wi-Fi network:\n\n` +
      `  Network : ${payload.ssid}\n` +
      `  Password: ${payload.password}\n\n` +
      `After connecting, return to PondGuard and tap "Already Connected".`,
      [
        {
          text: 'Open Wi-Fi Settings',
          onPress: () => openWiFiSettings(),
        },
        {
          text: 'Already Connected',
          onPress: () => testConnection(payload),
        },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  }

  function openWiFiSettings() {
    if (Platform.OS === 'ios') {
      Linking.openURL('App-Prefs:WIFI').catch(() =>
        Linking.openURL('app-settings:')
      );
    } else {
      Linking.sendIntent('android.settings.WIFI_SETTINGS').catch(() =>
        Linking.openSettings()
      );
    }
  }

  // ── Test Connection ───────────────────────────────────────────────────────
  async function testConnection(payload: QRPayload) {
    setConnecting(true);
    try {
      const ok = await probeUrl(payload.api_base, 6000);
      if (ok) {
        apiService.setBasePiUrl(payload.api_base);
        Alert.alert(
          'Connected!',
          `Successfully connected to ${payload.device_name}.\n\nLive sensor data will now appear on your dashboard.`,
          [{
            text: 'Go to Dashboard',
            onPress: () => {
              if (onConnected) onConnected(payload.api_base);
              else if (navigation?.navigate) navigation.navigate('Home');
              else if (onBack) onBack();
            },
          }]
        );
      } else {
        Alert.alert(
          'Not Reachable',
          `Could not reach ${payload.device_name}.\n\nMake sure your phone's Wi-Fi is set to "${payload.ssid}" and try again.`,
          [
            { text: 'Open Wi-Fi Settings', onPress: openWiFiSettings },
            { text: 'Retry',  onPress: () => testConnection(payload) },
            { text: 'Cancel', style: 'cancel' },
          ]
        );
      }
    } finally {
      setConnecting(false);
    }
  }

  // ── Render: Permission denied ─────────────────────────────────────────────
  if (!permission) {
    return <View style={styles.center}><ActivityIndicator color="#0284c7" /></View>;
  }

  if (!permission.granted) {
    return (
      <View style={styles.center}>
        <Text style={styles.permTitle}>Camera Access Needed</Text>
        <Text style={styles.permText}>
          PondGuard needs camera access to scan the QR code on your monitoring device.
        </Text>
        <TouchableOpacity style={styles.btn} onPress={requestPermission}>
          <Text style={styles.btnText}>Grant Camera Access</Text>
        </TouchableOpacity>
        {onBack && (
          <TouchableOpacity style={styles.wifiBtn} onPress={onBack}>
            <Text style={styles.wifiBtnText}>Go Back</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  // ── Render: Main ──────────────────────────────────────────────────────────
  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll}>
      {onBack && (
        <TouchableOpacity style={styles.backLink} onPress={onBack}>
          <Text style={styles.backLinkText}>← Back</Text>
        </TouchableOpacity>
      )}

      {/* Header */}
      <Text style={styles.title}>Connect to Device</Text>
      <Text style={styles.subtitle}>
        Scan the QR code on your PondGuard monitor to connect your phone directly — no internet required.
      </Text>

      {/* Scanner */}
      {scanning && (
        <View style={styles.scannerWrap}>
          <CameraView
            style={styles.camera}
            facing="back"
            onBarcodeScanned={handleBarCodeScanned}
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          />
          {/* Corner guides */}
          <View style={[styles.corner, { top: 40, left: 40 }]} />
          <View style={[styles.corner, { top: 40, right: 40, transform: [{ scaleX: -1 }] }]} />
          <View style={[styles.corner, { bottom: 40, left: 40, transform: [{ scaleY: -1 }] }]} />
          <View style={[styles.corner, { bottom: 40, right: 40, transform: [{ scaleX: -1 }, { scaleY: -1 }] }]} />
          <Text style={styles.scanHint}>Point at the QR code</Text>
        </View>
      )}

      {/* Connecting spinner */}
      {connecting && (
        <View style={styles.connectingBox}>
          <ActivityIndicator size="large" color="#0284c7" />
          <Text style={styles.connectingText}>Testing connection to device…</Text>
        </View>
      )}

      {/* Last known device */}
      {lastPayload && !connecting && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Last Known Device</Text>
          <View style={styles.cardRow}>
            <Text style={styles.cardLabel}>Name</Text>
            <Text style={styles.cardValue}>{lastPayload.device_name}</Text>
          </View>
          <View style={styles.cardRow}>
            <Text style={styles.cardLabel}>Network</Text>
            <Text style={styles.cardValue}>{lastPayload.ssid}</Text>
          </View>
          <View style={styles.cardRow}>
            <Text style={styles.cardLabel}>Password</Text>
            <Text style={styles.cardValue}>{lastPayload.password}</Text>
          </View>
          <View style={styles.cardRow}>
            <Text style={styles.cardLabel}>Device IP</Text>
            <Text style={styles.cardValue}>{lastPayload.api_base}</Text>
          </View>
          <TouchableOpacity
            style={styles.btn}
            onPress={() => testConnection(lastPayload)}
          >
            <Text style={styles.btnText}>Reconnect to This Device</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.wifiBtn}
            onPress={openWiFiSettings}
          >
            <Text style={styles.wifiBtnText}>Open Wi-Fi Settings</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Scan Again */}
      {!scanning && !connecting && (
        <TouchableOpacity style={styles.scanAgainBtn} onPress={resetScan}>
          <Text style={styles.scanAgainText}>Scan a Different QR Code</Text>
        </TouchableOpacity>
      )}

      {/* How it works */}
      <View style={styles.infoBox}>
        <Text style={styles.infoTitle}>How it works</Text>
        <Text style={styles.infoText}>
          1. Scan the QR code on your PondGuard monitor{'\n'}
          2. Connect your phone to the {'"'}PondGuard-AP{'"'} Wi-Fi network{'\n'}
          3. PondGuard syncs live sensor data automatically{'\n'}
          4. No internet required — works anywhere
        </Text>
      </View>

    </ScrollView>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root:           { flex: 1, backgroundColor: '#f0f9ff' },
  scroll:         { padding: 20, alignItems: 'center', paddingBottom: 40 },
  center:         { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  backLink:       { alignSelf: 'flex-start', marginBottom: 8, paddingVertical: 4 },
  backLinkText:   { fontFamily: 'Poppins_600SemiBold', fontSize: 14, color: '#0284c7' },

  title:          { fontFamily: 'Poppins_700Bold',      fontSize: 22, color: '#0c4a6e', marginBottom: 6, textAlign: 'center' },
  subtitle:       { fontFamily: 'Poppins_400Regular',   fontSize: 14, color: '#475569', textAlign: 'center', marginBottom: 24, lineHeight: 22 },

  // Scanner
  scannerWrap:    { width: 280, height: 280, borderRadius: 20, overflow: 'hidden', marginBottom: 24, position: 'relative', backgroundColor: '#000' },
  camera:         { width: '100%', height: '100%' },
  corner:         { position: 'absolute', width: 28, height: 28, borderTopWidth: 3, borderLeftWidth: 3, borderColor: '#0ea5e9', borderTopLeftRadius: 4 },
  scanHint:       { position: 'absolute', bottom: 12, alignSelf: 'center', color: '#fff', fontFamily: 'Poppins_400Regular', fontSize: 12, backgroundColor: 'rgba(0,0,0,0.5)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },

  // Connecting
  connectingBox:  { alignItems: 'center', paddingVertical: 24 },
  connectingText: { fontFamily: 'Poppins_400Regular', fontSize: 14, color: '#475569', marginTop: 12 },

  // Card
  card:           { width: '100%', backgroundColor: '#fff', borderRadius: 16, padding: 18, marginBottom: 16, elevation: 3, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 8 },
  cardTitle:      { fontFamily: 'Poppins_600SemiBold', fontSize: 15, color: '#0c4a6e', marginBottom: 12 },
  cardRow:        { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  cardLabel:      { fontFamily: 'Poppins_400Regular', fontSize: 13, color: '#94a3b8' },
  cardValue:      { fontFamily: 'Poppins_600SemiBold', fontSize: 13, color: '#1e293b' },

  // Buttons
  btn:            { backgroundColor: '#0284c7', borderRadius: 12, paddingVertical: 13, paddingHorizontal: 24, marginTop: 14, alignItems: 'center' },
  btnText:        { fontFamily: 'Poppins_600SemiBold', color: '#fff', fontSize: 14 },
  wifiBtn:        { backgroundColor: '#f1f5f9', borderRadius: 12, paddingVertical: 11, paddingHorizontal: 24, marginTop: 8, alignItems: 'center' },
  wifiBtnText:    { fontFamily: 'Poppins_600SemiBold', color: '#0284c7', fontSize: 14 },
  scanAgainBtn:   { backgroundColor: '#e0f2fe', borderRadius: 12, paddingVertical: 12, paddingHorizontal: 24, marginBottom: 16 },
  scanAgainText:  { fontFamily: 'Poppins_600SemiBold', color: '#0284c7', fontSize: 14 },

  // Permission
  permTitle:      { fontFamily: 'Poppins_700Bold', fontSize: 18, color: '#0c4a6e', marginBottom: 8 },
  permText:       { fontFamily: 'Poppins_400Regular', fontSize: 14, color: '#475569', textAlign: 'center', marginBottom: 24, lineHeight: 22 },

  // Info
  infoBox:        { width: '100%', backgroundColor: '#e0f2fe', borderRadius: 14, padding: 16, marginTop: 8 },
  infoTitle:      { fontFamily: 'Poppins_600SemiBold', fontSize: 14, color: '#0c4a6e', marginBottom: 8 },
  infoText:       { fontFamily: 'Poppins_400Regular', fontSize: 13, color: '#334155', lineHeight: 22 },
});
