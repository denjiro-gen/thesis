/**
 * WifiProvisioningScreen.tsx — ESP32 Wi-Fi Provisioning for PondGuard AI
 *
 * Provisions Wi-Fi credentials on the ESP32 sensor node via BLE.
 * The Raspberry Pi manages its own Wi-Fi independently via Netplan —
 * no provisioning from the mobile app is required or supported for the Pi.
 *
 * Flow:
 *  1. User enters Wi-Fi SSID + Password
 *  2. Scans for nearby BLE devices advertising "PondGuard-ESP32"
 *  3. Connects to selected device and sends credentials via BLE GATT write
 *  4. Waits for STATUS characteristic to confirm connection
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Buffer } from 'buffer';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Alert,
  Platform,
  PermissionsAndroid,
} from 'react-native';
import {
  Wifi,
  Bluetooth,
  CheckCircle2,
  XCircle,
  RefreshCw,
  ChevronLeft,
  Eye,
  EyeOff,
  Cpu,
  AlertCircle,
  Signal,
  Lock,
  Info,
} from 'lucide-react-native';
import { Colors } from '../theme/colors';
import { apiService } from '../services/apiService';
import { loadStoredWifiCredentials, saveStoredWifiCredentials } from '../services/offlineCache';

// ─── BLE UUIDs (must match ESP32 ble_provisioning.cpp) ───────────────────────
const BLE_SERVICE_UUID       = '4fafc201-1fb5-459e-8fcc-c5c9c331914b';
const BLE_CHAR_SSID          = 'beb5483e-36e1-4688-b7f5-ea07361b26a8';
const BLE_CHAR_PASSWORD      = '1c95d5e3-d8f7-413a-bf3d-7a2e5d7be87e';
const BLE_CHAR_SERVER_URL    = '91bad492-b950-4226-aa2b-4ede9fa42f59';
const BLE_CHAR_STATUS        = '0d563a58-196a-48ce-ace2-dfec91d60551';
const BLE_DEVICE_NAME_PREFIX = 'PondGuard-ESP32';

type ProvisionStatus = 'idle' | 'scanning' | 'connecting' | 'sending' | 'verifying' | 'success' | 'failed';

interface FoundBleDevice {
  id: string;
  name: string;
  rssi: number;
}

interface Props {
  onBack: () => void;
}

export const WifiProvisioningScreen: React.FC<Props> = ({ onBack }) => {
  const [ssid, setSsid]         = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [bleAvailable, setBleAvailable] = useState<boolean | null>(null);

  // BLE scanning state
  const [scanning, setScanning]             = useState(false);
  const [foundDevices, setFoundDevices]     = useState<FoundBleDevice[]>([]);
  const [selectedDevice, setSelectedDevice] = useState<FoundBleDevice | null>(null);

  // Provisioning state
  const [esp32Status, setEsp32Status] = useState<ProvisionStatus>('idle');
  const [esp32Ip, setEsp32Ip]         = useState<string | null>(null);
  const [esp32Error, setEsp32Error]   = useState<string | null>(null);

  // BLE manager (lazy import to avoid crash on web/simulator)
  const [bleManagerInst, setBleManagerInst] = useState<any>(null);

  // ─── Initialise BLE and pre-fill credentials ─────────────────────────────
  useEffect(() => {
    (async () => {
      try {
        const { BleManager } = await import('react-native-ble-plx');
        const mgr = new BleManager();
        setBleManagerInst(mgr);
        setBleAvailable(true);
      } catch {
        setBleAvailable(false);
      }
    })();

    // Auto-load remembered Wi-Fi credentials
    (async () => {
      const saved = await loadStoredWifiCredentials();
      if (saved?.ssid) {
        setSsid(saved.ssid);
        if (saved.password) setPassword(saved.password);
      }
    })();
  }, []);

  // ─── BLE Permissions Helper ───────────────────────────────────────────────
  const requestBluetoothPermissions = async (): Promise<boolean> => {
    if (Platform.OS !== 'android') return true;

    try {
      if (Platform.Version >= 31) {
        const results = await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        ]);
        const scanGranted    = results['android.permission.BLUETOOTH_SCAN']    === PermissionsAndroid.RESULTS.GRANTED;
        const connectGranted = results['android.permission.BLUETOOTH_CONNECT'] === PermissionsAndroid.RESULTS.GRANTED;
        return scanGranted && connectGranted;
      } else {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          {
            title: 'Location Permission',
            message: 'Android requires location access to discover nearby Bluetooth Low Energy devices.',
            buttonPositive: 'Grant Permission',
          }
        );
        return granted === PermissionsAndroid.RESULTS.GRANTED;
      }
    } catch (err) {
      console.warn('Bluetooth permission check failed:', err);
      return false;
    }
  };

  // ─── BLE Scan ─────────────────────────────────────────────────────────────
  const startBleScan = useCallback(async () => {
    if (!bleManagerInst) {
      Alert.alert('Bluetooth Unavailable', 'Bluetooth is not available on this device or simulator.');
      return;
    }

    const hasPermission = await requestBluetoothPermissions();
    if (!hasPermission) {
      Alert.alert(
        'Permission Required',
        'Bluetooth scanning and connection permissions are required to provision the ESP32. Please allow them when prompted or enable them in your phone Settings.'
      );
      return;
    }

    try {
      const state = await bleManagerInst.state();
      if (state !== 'PoweredOn') {
        Alert.alert('Bluetooth is Turned Off', 'Please turn on Bluetooth on your phone and try again.');
        return;
      }
    } catch {}

    setScanning(true);
    setFoundDevices([]);
    setSelectedDevice(null);

    const discovered: FoundBleDevice[] = [];

    // null filter catches both primary advertisement and scan response packets
    bleManagerInst.startDeviceScan(
      null,
      { allowDuplicates: false },
      (error: any, device: any) => {
        if (error) {
          setScanning(false);
          Alert.alert('Scan Error', error.message || 'Failed to scan for devices.');
          return;
        }
        if (
          device &&
          device.name &&
          (device.name.startsWith(BLE_DEVICE_NAME_PREFIX) ||
            device.name.includes('PondGuard') ||
            device.name.includes('ESP32'))
        ) {
          const already = discovered.find(d => d.id === device.id);
          if (!already) {
            const entry = { id: device.id, name: device.name, rssi: device.rssi || -70 };
            discovered.push(entry);
            setFoundDevices([...discovered]);
          }
        }
      }
    );

    // Stop scan after 10 seconds
    setTimeout(() => {
      bleManagerInst.stopDeviceScan();
      setScanning(false);
      if (discovered.length === 0) {
        Alert.alert(
          'No Devices Found',
          'No PondGuard ESP32 devices found nearby.\n\n' +
          '• Make sure your ESP32 is powered on\n' +
          '• Check if the ESP32 LED is blinking fast (BLE mode)\n' +
          '• Keep your phone within 2 meters of the ESP32\n\n' +
          'If the ESP32 was previously configured, send "PROVISION_RESET" in the serial monitor to reactivate BLE.',
          [{ text: 'OK' }]
        );
      }
    }, 10000);
  }, [bleManagerInst]);

  // ─── BLE Provision ESP32 ──────────────────────────────────────────────────
  const provisionEsp32 = async () => {
    if (!selectedDevice) {
      Alert.alert('Select Device', 'Please select a PondGuard-ESP32 device from the list.');
      return;
    }
    if (!ssid.trim()) {
      Alert.alert('Required', 'Please enter the Wi-Fi network name (SSID).');
      return;
    }
    if (!password) {
      Alert.alert('Required', 'Please enter the Wi-Fi password.');
      return;
    }

    // Persist credentials for next provisioning session
    saveStoredWifiCredentials(ssid.trim(), password);

    setEsp32Status('connecting');
    setEsp32Error(null);

    try {
      const device = await bleManagerInst.connectToDevice(selectedDevice.id, {
        timeout: 10000,
        autoConnect: false,
      });
      await device.discoverAllServicesAndCharacteristics();

      setEsp32Status('sending');

      const encodeB64 = (str: string) => Buffer.from(str, 'utf8').toString('base64');

      // Write SSID
      await device.writeCharacteristicWithResponseForService(
        BLE_SERVICE_UUID,
        BLE_CHAR_SSID,
        encodeB64(ssid.trim())
      );

      // Write Password
      await device.writeCharacteristicWithResponseForService(
        BLE_SERVICE_UUID,
        BLE_CHAR_PASSWORD,
        encodeB64(password)
      );

      // Write Server URL (MQTT bridge endpoint / cloud API, stored in NVS for reference)
      const serverUrl = `${apiService.getBasePiUrl()}/api/readings`;
      await device.writeCharacteristicWithResponseForService(
        BLE_SERVICE_UUID,
        BLE_CHAR_SERVER_URL,
        encodeB64(serverUrl)
      );

      setEsp32Status('verifying');

      // Subscribe to STATUS characteristic and wait for confirmation
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(new Error('ESP32 did not confirm connection within 30 seconds.'));
        }, 30000);

        device.monitorCharacteristicForService(
          BLE_SERVICE_UUID,
          BLE_CHAR_STATUS,
          (err: any, char: any) => {
            if (err) { clearTimeout(timeout); reject(err); return; }
            if (char?.value) {
              const statusMsg = Buffer.from(char.value, 'base64').toString('utf8');
              if (statusMsg.startsWith('CONNECTED:')) {
                const ip = statusMsg.split(':')[1] || '';
                setEsp32Ip(ip);
                clearTimeout(timeout);
                resolve();
              } else if (statusMsg === 'FAILED' || statusMsg.includes('ERROR')) {
                clearTimeout(timeout);
                reject(new Error(`ESP32 connection failed: ${statusMsg}`));
              }
            }
          }
        );
      });

      await device.cancelConnection();
      setEsp32Status('success');

    } catch (err: any) {
      setEsp32Status('failed');
      const msg = err?.message || 'Failed to provision ESP32';
      setEsp32Error(msg);
      Alert.alert('ESP32 Provisioning Failed', msg + '\n\nMake sure the ESP32 is in range and in provisioning mode.');
    }
  };

  // ─── Status Icon helper ───────────────────────────────────────────────────
  const StatusIcon = ({ status }: { status: ProvisionStatus }) => {
    const s = 20;
    switch (status) {
      case 'idle':       return <Wifi size={s} color={Colors.textMuted} />;
      case 'scanning':   return <RefreshCw size={s} color={Colors.primary} />;
      case 'connecting': return <ActivityIndicator size="small" color={Colors.primary} />;
      case 'sending':    return <ActivityIndicator size="small" color={Colors.primary} />;
      case 'verifying':  return <ActivityIndicator size="small" color={Colors.warning} />;
      case 'success':    return <CheckCircle2 size={s} color={Colors.good} />;
      case 'failed':     return <XCircle size={s} color={Colors.critical} />;
      default:           return <Wifi size={s} color={Colors.textMuted} />;
    }
  };

  const esp32Busy = ['scanning', 'connecting', 'sending', 'verifying'].includes(esp32Status);

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn} activeOpacity={0.7}>
          <ChevronLeft size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={styles.headerText}>
          <Text style={styles.headerTitle}>ESP32 Wi-Fi Setup</Text>
          <Text style={styles.headerSub}>Configure sensor node via Bluetooth</Text>
        </View>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">

        {/* Info card */}
        <View style={styles.infoCard}>
          <Info size={20} color={Colors.primary} />
          <Text style={styles.infoText}>
            Enter your Wi-Fi credentials below. The ESP32 sensor node will join this network and send data directly to the cloud.{'\n\n'}
            <Text style={{ fontWeight: '700' }}>The Raspberry Pi manages its own network independently</Text> — no configuration from this screen is needed for the Pi.
          </Text>
        </View>

        {/* ── Wi-Fi Credentials Section ────────────────────────────── */}
        <Text style={styles.sectionTitle}>Wi-Fi Network</Text>
        <View style={styles.card}>
          <Text style={styles.inputLabel}>Network Name (SSID)</Text>
          <View style={styles.inputWrap}>
            <Signal size={16} color={Colors.textMuted} style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              value={ssid}
              onChangeText={setSsid}
              placeholder="e.g. MyFarmWiFi"
              placeholderTextColor={Colors.textLight}
              autoCapitalize="none"
              autoCorrect={false}
              editable={!esp32Busy}
            />
          </View>

          <Text style={[styles.inputLabel, { marginTop: 14 }]}>Password</Text>
          <View style={styles.inputWrap}>
            <Lock size={16} color={Colors.textMuted} style={styles.inputIcon} />
            <TextInput
              style={[styles.input, { flex: 1 }]}
              value={password}
              onChangeText={setPassword}
              placeholder="Wi-Fi password"
              placeholderTextColor={Colors.textLight}
              secureTextEntry={!showPass}
              autoCapitalize="none"
              autoCorrect={false}
              editable={!esp32Busy}
            />
            <TouchableOpacity onPress={() => setShowPass(v => !v)} style={styles.eyeBtn}>
              {showPass
                ? <EyeOff size={18} color={Colors.textMuted} />
                : <Eye size={18} color={Colors.textMuted} />}
            </TouchableOpacity>
          </View>
        </View>

        {/* ── ESP32 BLE Section ────────────────────────────────────── */}
        <Text style={styles.sectionTitle}>ESP32 Sensor Node</Text>
        <View style={styles.card}>
          <View style={styles.deviceRow}>
            <View style={[styles.deviceIcon, { backgroundColor: Colors.primaryLight }]}>
              <Cpu size={20} color={Colors.primary} />
            </View>
            <View style={styles.deviceInfo}>
              <Text style={styles.deviceName}>ESP32 Water Sensor</Text>
              <Text style={styles.deviceSub}>Via Bluetooth Low Energy (BLE)</Text>
            </View>
            <StatusIcon status={esp32Status} />
          </View>

          {esp32Status === 'success' && esp32Ip && (
            <View style={styles.successBadge}>
              <CheckCircle2 size={14} color={Colors.good} />
              <Text style={styles.successText}>Connected — IP: {esp32Ip}</Text>
            </View>
          )}
          {esp32Status === 'success' && !esp32Ip && (
            <View style={styles.successBadge}>
              <CheckCircle2 size={14} color={Colors.good} />
              <Text style={styles.successText}>ESP32 provisioned successfully ✓</Text>
            </View>
          )}
          {esp32Status === 'failed' && esp32Error && (
            <View style={styles.errorBadge}>
              <AlertCircle size={14} color={Colors.critical} />
              <Text style={styles.errorText}>{esp32Error}</Text>
            </View>
          )}

          <Text style={styles.stepText}>
            {bleAvailable === false
              ? '⚠️ Bluetooth is not available on this device or simulator.'
              : selectedDevice
                ? `Selected: ${selectedDevice.name} (Signal: ${selectedDevice.rssi} dBm)`
                : 'Scan for nearby ESP32 devices below.'}
          </Text>

          {/* Scan button */}
          {bleAvailable !== false && (
            <TouchableOpacity
              style={[styles.btnOutline, scanning && styles.btnDisabled]}
              onPress={startBleScan}
              disabled={scanning || esp32Busy}
              activeOpacity={0.8}
            >
              {scanning
                ? <ActivityIndicator size="small" color={Colors.primary} />
                : <Bluetooth size={16} color={Colors.primary} />}
              <Text style={styles.btnOutlineText}>
                {scanning ? 'Scanning... (10s)' : 'Scan for ESP32'}
              </Text>
            </TouchableOpacity>
          )}

          {/* BLE device list */}
          {foundDevices.length > 0 && (
            <View style={styles.deviceList}>
              {foundDevices.map(dev => (
                <TouchableOpacity
                  key={dev.id}
                  style={[
                    styles.bleDeviceItem,
                    selectedDevice?.id === dev.id && styles.bleDeviceSelected,
                  ]}
                  onPress={() => setSelectedDevice(dev)}
                  activeOpacity={0.8}
                >
                  <Cpu size={16} color={selectedDevice?.id === dev.id ? Colors.primary : Colors.textMuted} />
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={[
                      styles.bleDeviceName,
                      selectedDevice?.id === dev.id && { color: Colors.primary },
                    ]}>{dev.name}</Text>
                    <Text style={styles.bleDeviceSub}>Signal: {dev.rssi} dBm</Text>
                  </View>
                  {selectedDevice?.id === dev.id && (
                    <CheckCircle2 size={16} color={Colors.primary} />
                  )}
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Provision button */}
          <TouchableOpacity
            style={[
              styles.btnPrimary,
              (!selectedDevice || esp32Status === 'success' || esp32Busy || bleAvailable === false) && styles.btnDisabled,
            ]}
            onPress={provisionEsp32}
            disabled={!selectedDevice || esp32Status === 'success' || esp32Busy || bleAvailable === false}
            activeOpacity={0.8}
          >
            {esp32Busy
              ? <ActivityIndicator size="small" color="#FFF" />
              : <Bluetooth size={16} color="#FFF" />}
            <Text style={styles.btnPrimaryText}>
              {esp32Status === 'success' ? 'ESP32 Configured ✓' : 'Configure ESP32 Wi-Fi'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* ── Success Summary ──────────────────────────────────────── */}
        {esp32Status === 'success' && (
          <View style={styles.successCard}>
            <CheckCircle2 size={28} color={Colors.good} />
            <Text style={styles.successCardTitle}>ESP32 Ready!</Text>
            <Text style={styles.successCardText}>
              The sensor node has been configured to connect to "{ssid}".{'\n'}
              It will now send readings to the cloud independently.{'\n\n'}
              Your PondGuard AI system is ready.
            </Text>
            <TouchableOpacity style={styles.doneBtn} onPress={onBack} activeOpacity={0.8}>
              <Text style={styles.doneBtnText}>Done</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ── Help Section ─────────────────────────────────────────── */}
        <View style={styles.helpCard}>
          <Text style={styles.helpTitle}>Setup Guide</Text>
          <Text style={styles.helpStep}>① Power on your ESP32 — LED blinks rapidly in BLE provisioning mode</Text>
          <Text style={styles.helpStep}>② Enter your Wi-Fi SSID and password above</Text>
          <Text style={styles.helpStep}>③ Tap "Scan for ESP32" and wait for your device to appear</Text>
          <Text style={styles.helpStep}>④ Select your ESP32 from the list</Text>
          <Text style={styles.helpStep}>⑤ Tap "Configure ESP32 Wi-Fi" and wait for confirmation</Text>
          <Text style={styles.helpNote}>
            Note: If the ESP32 already has credentials, send serial command "PROVISION_RESET" to reset it into provisioning mode.{'\n\n'}
            The Raspberry Pi connects to Wi-Fi on its own — you do not need to configure it from here.
          </Text>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
};

// ─── Styles ──────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },

  header: {
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 8,
    paddingBottom: 16,
    paddingHorizontal: 16,
    gap: 12,
  },
  backBtn: {
    width: 38, height: 38, borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center', justifyContent: 'center',
  },
  headerText: { flex: 1 },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#FFF' },
  headerSub:   { fontSize: 12, color: 'rgba(255,255,255,0.75)', marginTop: 2 },

  scroll: { flex: 1 },
  scrollContent: { padding: 16 },

  infoCard: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 10,
    backgroundColor: Colors.primaryLight, borderRadius: 10,
    padding: 12, marginBottom: 20,
    borderLeftWidth: 3, borderLeftColor: Colors.primary,
  },
  infoText: { flex: 1, fontSize: 13, color: Colors.textSecondary, lineHeight: 18 },

  sectionTitle: {
    fontSize: 13, fontWeight: '700', color: Colors.textMuted,
    textTransform: 'uppercase', letterSpacing: 0.5,
    marginBottom: 8, marginTop: 4,
  },

  card: {
    backgroundColor: Colors.card, borderRadius: 14,
    padding: 16, marginBottom: 16,
    borderWidth: 1, borderColor: Colors.border,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04, shadowRadius: 4, elevation: 2,
  },

  inputLabel: { fontSize: 12, fontWeight: '600', color: Colors.textSecondary, marginBottom: 6 },
  inputWrap: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1, borderColor: Colors.border,
    borderRadius: 10, paddingHorizontal: 12, backgroundColor: Colors.surfaceSubtle,
  },
  inputIcon: { marginRight: 8 },
  input: {
    flex: 1, height: 44, fontSize: 15, color: Colors.textPrimary,
    paddingVertical: 0,
  },
  eyeBtn: { padding: 8 },

  deviceRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  deviceIcon: {
    width: 42, height: 42, borderRadius: 10,
    alignItems: 'center', justifyContent: 'center', marginRight: 12,
  },
  deviceInfo: { flex: 1 },
  deviceName: { fontSize: 14, fontWeight: '700', color: Colors.textPrimary },
  deviceSub:  { fontSize: 12, color: Colors.textMuted, marginTop: 2 },

  stepText: {
    fontSize: 12, color: Colors.textMuted, lineHeight: 17,
    marginBottom: 12, paddingHorizontal: 2,
  },

  btnOutline: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderWidth: 1.5, borderColor: Colors.primary, borderRadius: 10,
    paddingVertical: 10, paddingHorizontal: 14, marginBottom: 12,
  },
  btnOutlineText: { fontSize: 13, fontWeight: '600', color: Colors.primary },

  deviceList: { marginBottom: 12, gap: 8 },
  bleDeviceItem: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1, borderColor: Colors.border, borderRadius: 10,
    padding: 10, backgroundColor: Colors.surfaceSubtle,
  },
  bleDeviceSelected: {
    borderColor: Colors.primary, backgroundColor: Colors.primaryLight,
  },
  bleDeviceName: { fontSize: 13, fontWeight: '600', color: Colors.textPrimary },
  bleDeviceSub:  { fontSize: 11, color: Colors.textMuted },

  btnPrimary: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: Colors.primary, borderRadius: 10,
    paddingVertical: 12, paddingHorizontal: 14,
  },
  btnPrimaryText: { fontSize: 14, fontWeight: '700', color: '#FFF' },

  btnDisabled: { opacity: 0.45 },

  successBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: Colors.goodBg, borderRadius: 8,
    paddingHorizontal: 10, paddingVertical: 6, marginBottom: 10,
  },
  successText: { fontSize: 12, color: Colors.good, fontWeight: '600' },

  errorBadge: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 6,
    backgroundColor: Colors.criticalBg, borderRadius: 8,
    paddingHorizontal: 10, paddingVertical: 6, marginBottom: 10,
  },
  errorText: { fontSize: 12, color: Colors.critical, flex: 1 },

  successCard: {
    backgroundColor: Colors.goodBg, borderRadius: 16,
    borderWidth: 1.5, borderColor: Colors.good,
    padding: 24, alignItems: 'center', marginBottom: 20, gap: 10,
  },
  successCardTitle: { fontSize: 18, fontWeight: '800', color: Colors.good },
  successCardText:  { fontSize: 13, color: Colors.textSecondary, textAlign: 'center', lineHeight: 19 },
  doneBtn: {
    backgroundColor: Colors.good, borderRadius: 10,
    paddingHorizontal: 32, paddingVertical: 12, marginTop: 4,
  },
  doneBtnText: { fontSize: 15, fontWeight: '700', color: '#FFF' },

  helpCard: {
    backgroundColor: Colors.surfaceSubtle, borderRadius: 12,
    padding: 16, marginBottom: 8,
    borderWidth: 1, borderColor: Colors.border,
  },
  helpTitle: { fontSize: 13, fontWeight: '700', color: Colors.textSecondary, marginBottom: 10 },
  helpStep: { fontSize: 12, color: Colors.textMuted, lineHeight: 20 },
  helpNote: {
    fontSize: 11, color: Colors.textLight, marginTop: 10,
    fontStyle: 'italic', lineHeight: 16,
  },
});
