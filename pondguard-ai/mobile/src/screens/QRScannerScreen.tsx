import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  Animated,
  Easing,
  Dimensions,
  Vibration
} from 'react-native';
import { CameraView, useCameraPermissions, BarcodeScanningResult } from 'expo-camera';
import { QrCode, Flashlight, FlashlightOff, X, ChevronDown, CheckCircle2, Keyboard, AlertTriangle } from 'lucide-react-native';
import { Colors } from '../theme/colors';
import { apiService } from '../services/apiService';

const { width: SCREEN_W } = Dimensions.get('window');
const VIEWFINDER_SIZE = SCREEN_W * 0.72;

interface Props {
  onScanComplete: (payload: { deviceId: string; claimToken: string }) => void;
  onCancel: () => void;
}

// Parse the QR payload JSON produced by /api/devices/{id}/qr
function parseQRPayload(rawData: string): { deviceId: string; claimToken: string } | null {
  // Try JSON format first: {"v":1,"id":"PG-DEV-XXX","token":"claim-token-2026-auth"}
  try {
    const parsed = JSON.parse(rawData);
    if (parsed.id && parsed.token) {
      return { deviceId: parsed.id, claimToken: parsed.token };
    }
  } catch {}

  // Fallback: plain device ID string (e.g. just "PG-DEV-8F2A109B")
  const cleaned = rawData.trim().toUpperCase();
  if (cleaned.startsWith('PG-DEV-') || cleaned.startsWith('PGDEV')) {
    return { deviceId: cleaned, claimToken: 'claim-token-2026-auth' };
  }

  return null;
}

export const QRScannerScreen: React.FC<Props> = ({ onScanComplete, onCancel }) => {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [torch, setTorch] = useState(false);
  const [showManual, setShowManual] = useState(false);
  const [manualDeviceId, setManualDeviceId] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [lastError, setLastError] = useState('');

  // Scan-line animation
  const scanLineY = useRef(new Animated.Value(0)).current;
  const pulseOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // Bouncing scan line
    const loopAnim = Animated.loop(
      Animated.sequence([
        Animated.timing(scanLineY, {
          toValue: 1,
          duration: 1800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true
        }),
        Animated.timing(scanLineY, {
          toValue: 0,
          duration: 1800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true
        })
      ])
    );

    // Corner pulse
    const pulseAnim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseOpacity, { toValue: 0.3, duration: 900, useNativeDriver: true }),
        Animated.timing(pulseOpacity, { toValue: 1, duration: 900, useNativeDriver: true })
      ])
    );

    loopAnim.start();
    pulseAnim.start();

    return () => {
      loopAnim.stop();
      pulseAnim.stop();
    };
  }, []);

  const scanLineTranslateY = scanLineY.interpolate({
    inputRange: [0, 1],
    outputRange: [-(VIEWFINDER_SIZE / 2 - 16), (VIEWFINDER_SIZE / 2 - 16)]
  });

  const handleBarcodeScanned = async ({ data }: BarcodeScanningResult) => {
    if (scanned || verifying) return;
    setScanned(true);
    Vibration.vibrate(120);

    const payload = parseQRPayload(data);
    if (!payload) {
      Alert.alert(
        'Unrecognised QR Code',
        'This QR code is not a PondGuard device tag. Make sure you are scanning the label on your water sensor box.',
        [{ text: 'Try Again', onPress: () => setScanned(false) }]
      );
      return;
    }

    setVerifying(true);
    try {
      // Verify device exists on the backend before proceeding
      const check = await apiService.checkDeviceExists(payload.deviceId);
      if (!check.found) {
        Alert.alert(
          'Sensor Not Found',
          `Device "${payload.deviceId}" was not found on the server. Make sure the sensor is powered on and connected to the same network.`,
          [{ text: 'Try Again', onPress: () => { setScanned(false); setVerifying(false); } }]
        );
        return;
      }
      setVerifying(false);
      onScanComplete(payload);
    } catch {
      // If server unreachable, still proceed with the scanned data
      setVerifying(false);
      onScanComplete(payload);
    }
  };

  const handleManualSubmit = async () => {
    const id = manualDeviceId.trim().toUpperCase();
    if (!id) {
      setLastError('Please enter your Sensor ID (printed on the device label).');
      return;
    }
    setLastError('');
    setVerifying(true);
    try {
      const check = await apiService.checkDeviceExists(id);
      setVerifying(false);
      if (!check.found) {
        setLastError(`Sensor "${id}" was not found. Is it powered on?`);
        return;
      }
      onScanComplete({ deviceId: id, claimToken: 'claim-token-2026-auth' });
    } catch {
      setVerifying(false);
      // Proceed offline
      onScanComplete({ deviceId: id, claimToken: 'claim-token-2026-auth' });
    }
  };

  // ── PERMISSION: not yet determined ──────────────────────────────────────
  if (!permission) {
    return (
      <View style={styles.permissionScreen}>
        <QrCode size={48} color={Colors.primary} />
        <Text style={styles.permissionTitle}>Camera Access</Text>
        <Text style={styles.permissionDesc}>Starting camera…</Text>
      </View>
    );
  }

  // ── PERMISSION: denied ───────────────────────────────────────────────────
  if (!permission.granted) {
    return (
      <View style={styles.permissionScreen}>
        <QrCode size={56} color={Colors.primary} style={{ marginBottom: 16 }} />
        <Text style={styles.permissionTitle}>Camera Permission Needed</Text>
        <Text style={styles.permissionDesc}>
          To scan your sensor's QR code, please allow PondGuard AI to use your camera.
        </Text>
        <TouchableOpacity style={styles.permissionBtn} onPress={requestPermission}>
          <Text style={styles.permissionBtnText}>Allow Camera Access</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.manualLink} onPress={() => setShowManual(true)}>
          <Keyboard size={14} color={Colors.primary} />
          <Text style={styles.manualLinkText}>Enter Sensor ID Manually Instead</Text>
        </TouchableOpacity>
        {showManual && renderManualEntry()}
        <TouchableOpacity style={styles.cancelBtnAlt} onPress={onCancel}>
          <Text style={styles.cancelTextAlt}>Cancel</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ── MAIN CAMERA SCANNER UI ───────────────────────────────────────────────
  return (
    <View style={styles.root}>
      {/* Full-screen camera feed */}
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        enableTorch={torch}
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={scanned ? undefined : handleBarcodeScanned}
      />

      {/* Dark overlay with viewfinder cutout */}
      <View style={styles.overlay}>
        {/* Top dark region */}
        <View style={styles.overlayTop} />

        {/* Middle row: left dark | viewfinder | right dark */}
        <View style={styles.overlayMiddle}>
          <View style={styles.overlaySide} />

          {/* ── Viewfinder ── */}
          <View style={styles.viewfinder}>
            {/* Animated corner brackets */}
            <Animated.View style={[styles.corner, styles.cornerTL, { opacity: pulseOpacity }]} />
            <Animated.View style={[styles.corner, styles.cornerTR, { opacity: pulseOpacity }]} />
            <Animated.View style={[styles.corner, styles.cornerBL, { opacity: pulseOpacity }]} />
            <Animated.View style={[styles.corner, styles.cornerBR, { opacity: pulseOpacity }]} />

            {/* Animated scan line */}
            {!scanned && (
              <Animated.View
                style={[
                  styles.scanLine,
                  { transform: [{ translateY: scanLineTranslateY }] }
                ]}
              />
            )}

            {/* Scanned ✓ overlay */}
            {scanned && (
              <View style={styles.scannedOverlay}>
                {verifying ? (
                  <Text style={styles.verifyingText}>Checking sensor…</Text>
                ) : (
                  <>
                    <CheckCircle2 size={42} color="#10B981" />
                    <Text style={styles.scannedText}>Sensor Found!</Text>
                  </>
                )}
              </View>
            )}
          </View>

          <View style={styles.overlaySide} />
        </View>

        {/* Bottom controls */}
        <View style={styles.overlayBottom}>
          <Text style={styles.instructionText}>
            {scanned
              ? verifying ? 'Verifying with server...' : 'QR code recognised ✓'
              : 'Point camera at the QR code\non your sensor box'}
          </Text>

          <View style={styles.controlsRow}>
            {/* Torch toggle */}
            <TouchableOpacity
              style={styles.controlBtn}
              onPress={() => setTorch(t => !t)}
              activeOpacity={0.8}
            >
              {torch
                ? <FlashlightOff size={22} color="#FFFFFF" />
                : <Flashlight size={22} color="#FFFFFF" />
              }
              <Text style={styles.controlBtnLabel}>{torch ? 'Light Off' : 'Flash On'}</Text>
            </TouchableOpacity>

            {/* Manual entry toggle */}
            <TouchableOpacity
              style={styles.controlBtn}
              onPress={() => setShowManual(m => !m)}
              activeOpacity={0.8}
            >
              <Keyboard size={22} color="#FFFFFF" />
              <Text style={styles.controlBtnLabel}>Type ID</Text>
            </TouchableOpacity>

            {/* Reset scan if got stuck */}
            {scanned && (
              <TouchableOpacity
                style={styles.controlBtn}
                onPress={() => { setScanned(false); setVerifying(false); }}
                activeOpacity={0.8}
              >
                <QrCode size={22} color="#FFFFFF" />
                <Text style={styles.controlBtnLabel}>Retry</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Manual entry panel */}
          {showManual && (
            <View style={styles.manualPanel}>
              <Text style={styles.manualPanelTitle}>Enter Sensor ID</Text>
              <Text style={styles.manualPanelDesc}>
                Find the printed ID on the label stuck to your sensor box (e.g. PG-DEV-8F2A109B)
              </Text>
              <TextInput
                style={styles.manualInput}
                value={manualDeviceId}
                onChangeText={t => { setManualDeviceId(t); setLastError(''); }}
                placeholder="e.g. PG-DEV-8F2A109B"
                placeholderTextColor="#64748B"
                autoCapitalize="characters"
                returnKeyType="done"
                onSubmitEditing={handleManualSubmit}
              />
              {lastError ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }}>
                  <AlertTriangle size={14} color="#EF4444" style={{ marginRight: 6 }} />
                  <Text style={styles.errorText}>{lastError}</Text>
                </View>
              ) : null}
              <TouchableOpacity
                style={[styles.manualSubmitBtn, verifying && { opacity: 0.6 }]}
                onPress={handleManualSubmit}
                disabled={verifying}
                activeOpacity={0.85}
              >
                <Text style={styles.manualSubmitText}>
                  {verifying ? 'Checking…' : 'Connect This Sensor'}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>

      {/* Close button (top-right) */}
      <TouchableOpacity style={styles.closeBtn} onPress={onCancel} activeOpacity={0.8}>
        <X size={20} color="#FFFFFF" />
      </TouchableOpacity>

      {/* Title overlay (top) */}
      <View style={styles.titleOverlay}>
        <QrCode size={18} color="#FFFFFF" />
        <Text style={styles.titleOverlayText}>Scan Pond Sensor QR Code</Text>
      </View>
    </View>
  );

  function renderManualEntry() {
    return (
      <View style={[styles.manualPanel, { marginTop: 16 }]}>
        <Text style={styles.manualPanelTitle}>Enter Sensor ID</Text>
        <TextInput
          style={styles.manualInput}
          value={manualDeviceId}
          onChangeText={t => { setManualDeviceId(t); setLastError(''); }}
          placeholder="e.g. PG-DEV-8F2A109B"
          placeholderTextColor={Colors.textMuted}
          autoCapitalize="characters"
        />
        {lastError ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }}>
            <AlertTriangle size={14} color="#EF4444" style={{ marginRight: 6 }} />
            <Text style={[styles.errorText, { color: '#EF4444' }]}>{lastError}</Text>
          </View>
        ) : null}
        <TouchableOpacity style={styles.manualSubmitBtn} onPress={handleManualSubmit} disabled={verifying}>
          <Text style={styles.manualSubmitText}>{verifying ? 'Checking…' : 'Connect This Sensor'}</Text>
        </TouchableOpacity>
      </View>
    );
  }
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000000'
  },

  // ── Permission Screen ──────────────────────────────────────────
  permissionScreen: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32
  },
  permissionTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginTop: 16,
    marginBottom: 10,
    textAlign: 'center'
  },
  permissionDesc: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 21,
    marginBottom: 24
  },
  permissionBtn: {
    backgroundColor: Colors.primary,
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: 12,
    marginBottom: 16
  },
  permissionBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700'
  },
  manualLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12
  },
  manualLinkText: {
    color: Colors.primary,
    fontSize: 13,
    fontWeight: '600'
  },
  cancelBtnAlt: {
    marginTop: 8,
    paddingVertical: 8
  },
  cancelTextAlt: {
    color: Colors.textMuted,
    fontSize: 14,
    fontWeight: '600'
  },

  // ── Camera Overlay ─────────────────────────────────────────────
  overlay: {
    flex: 1,
    flexDirection: 'column'
  },
  overlayTop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.62)'
  },
  overlayMiddle: {
    flexDirection: 'row',
    height: VIEWFINDER_SIZE
  },
  overlaySide: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.62)'
  },
  overlayBottom: {
    flex: 1.4,
    backgroundColor: 'rgba(0,0,0,0.62)',
    alignItems: 'center',
    paddingTop: 20,
    paddingHorizontal: 20,
    paddingBottom: 24
  },

  // ── Viewfinder ─────────────────────────────────────────────────
  viewfinder: {
    width: VIEWFINDER_SIZE,
    height: VIEWFINDER_SIZE,
    position: 'relative',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center'
  },
  corner: {
    position: 'absolute',
    width: 28,
    height: 28
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderColor: '#38BDF8',
    borderTopLeftRadius: 6
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderColor: '#38BDF8',
    borderTopRightRadius: 6
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderColor: '#38BDF8',
    borderBottomLeftRadius: 6
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderColor: '#38BDF8',
    borderBottomRightRadius: 6
  },
  scanLine: {
    position: 'absolute',
    width: '92%',
    height: 2.5,
    backgroundColor: '#38BDF8',
    borderRadius: 2,
    shadowColor: '#38BDF8',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 8,
    elevation: 4
  },
  scannedOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10
  },
  scannedText: {
    color: '#10B981',
    fontSize: 18,
    fontWeight: '800'
  },
  verifyingText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700'
  },

  // ── Title & Close overlay ──────────────────────────────────────
  titleOverlay: {
    position: 'absolute',
    top: 16,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8
  },
  titleOverlayText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700'
  },
  closeBtn: {
    position: 'absolute',
    top: 14,
    right: 16,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center'
  },

  // ── Bottom instruction & controls ──────────────────────────────
  instructionText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 21,
    marginBottom: 18
  },
  controlsRow: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 18
  },
  controlBtn: {
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.13)',
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 12
  },
  controlBtnLabel: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600'
  },

  // ── Manual Entry Panel ─────────────────────────────────────────
  manualPanel: {
    backgroundColor: 'rgba(15,23,42,0.95)',
    borderRadius: 16,
    padding: 16,
    width: '100%',
    borderWidth: 1,
    borderColor: 'rgba(56,189,248,0.3)'
  },
  manualPanelTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 4
  },
  manualPanelDesc: {
    color: '#94A3B8',
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 10
  },
  manualInput: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 8,
    padding: 10,
    fontSize: 15,
    color: '#F8FAFC',
    fontFamily: 'monospace',
    marginBottom: 8
  },
  errorText: {
    color: '#FCA5A5',
    fontSize: 12,
    marginBottom: 8,
    fontWeight: '600'
  },
  manualSubmitBtn: {
    backgroundColor: Colors.primary,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center'
  },
  manualSubmitText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800'
  }
});
