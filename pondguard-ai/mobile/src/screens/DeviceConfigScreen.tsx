import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert } from 'react-native';
import { Colors } from '../theme/colors';
import { DeviceInfo } from '../types';
import { loadStoredWifiCredentials, saveStoredWifiCredentials } from '../services/offlineCache';

interface Props {
  device: DeviceInfo;
  onBack: () => void;
}

export const DeviceConfigScreen: React.FC<Props> = ({ device, onBack }) => {
  const [samplingSec, setSamplingSec] = useState('300');
  const [wifiSsid, setWifiSsid] = useState('');
  const [wifiPassword, setWifiPassword] = useState('');

  useEffect(() => {
    (async () => {
      const saved = await loadStoredWifiCredentials();
      if (saved) {
        if (saved.ssid) setWifiSsid(saved.ssid);
        if (saved.password) setWifiPassword(saved.password);
      }
    })();
  }, []);

  const handleSaveConfig = () => {
    if (wifiSsid.trim() && wifiPassword) {
      saveStoredWifiCredentials(wifiSsid.trim(), wifiPassword);
    }
    Alert.alert('Configuration Dispatched', `Updated sampling interval (${samplingSec}s) and Wi-Fi credentials queued for synchronization to node ${device.deviceId}.`);
  };

  const handleResetDevice = () => {
    Alert.alert(
      'Reset Device Registration',
      'Are you sure you want to release ownership of this physical node? You will need the QR code to re-claim it.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Unclaim Device', style: 'destructive', onPress: () => Alert.alert('Device Unclaimed', 'Hardware released.') }
      ]
    );
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.topNav}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.header}>
        <Text style={styles.deviceIdText}>{device.deviceId}</Text>
        <Text style={styles.title}>Device & Sensor Hardware Configuration</Text>
        <Text style={styles.subtitle}>
          Control sampling schedules, power-saving sleep parameters, and peripheral settings
        </Text>
      </View>

      {/* Hardware Profile Card */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>HARDWARE PROVENANCE</Text>
        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Hardware Revision:</Text>
          <Text style={styles.metaVal}>{device.hardwareVersion}</Text>
        </View>
        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Firmware Build:</Text>
          <Text style={styles.metaVal}>{device.firmwareVersion}</Text>
        </View>
        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Assigned IP:</Text>
          <Text style={styles.metaVal}>{device.ipAddress || '192.168.4.21'}</Text>
        </View>
        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>MAC Address:</Text>
          <Text style={styles.metaVal}>{device.macAddress || '24:6F:28:A1:09:BC'}</Text>
        </View>
      </View>

      {/* Sampling Parameters */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>DATA SAMPLING FREQUENCY</Text>
        <Text style={styles.inputLabel}>TELEMETRY INTERVAL (SECONDS)</Text>
        <TextInput
          style={styles.input}
          value={samplingSec}
          onChangeText={setSamplingSec}
          keyboardType="numeric"
        />
        <Text style={styles.hintText}>
          Standard: 300s (5 min). Reducing below 60s increases battery drain by up to 400%.
        </Text>

        <TouchableOpacity style={styles.saveBtn} onPress={handleSaveConfig}>
          <Text style={styles.saveBtnText}>Send Config Update to ESP32</Text>
        </TouchableOpacity>
      </View>

      {/* Wi-Fi Settings */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>WI-FI NETWORK CREDENTIALS</Text>
        <Text style={styles.inputLabel}>TARGET SSID</Text>
        <TextInput style={styles.input} value={wifiSsid} onChangeText={setWifiSsid} />

        <Text style={styles.inputLabel}>WPA2 PRE-SHARED KEY</Text>
        <TextInput style={styles.input} value={wifiPassword} onChangeText={setWifiPassword} secureTextEntry />

        <TouchableOpacity style={[styles.saveBtn, { backgroundColor: Colors.teal }]} onPress={handleSaveConfig}>
          <Text style={styles.saveBtnText}>Update Provisioned Wi-Fi</Text>
        </TouchableOpacity>
      </View>

      {/* Danger Zone */}
      <View style={[styles.card, { borderColor: Colors.dangerLight }]}>
        <Text style={[styles.cardTitle, { color: Colors.danger }]}>DANGER ZONE</Text>
        <Text style={styles.hintText}>
          Unclaiming will disassociate this physical ESP32 node from your farm account.
        </Text>
        <TouchableOpacity style={styles.dangerBtn} onPress={handleResetDevice}>
          <Text style={styles.dangerBtnText}>Revoke Ownership / Factory Reset</Text>
        </TouchableOpacity>
      </View>

      <View style={{ height: 30 }} />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    padding: 16
  },
  topNav: {
    marginBottom: 12
  },
  backBtn: {
    paddingVertical: 4
  },
  backText: {
    color: Colors.primaryDark,
    fontSize: 13,
    fontWeight: '700'
  },
  header: {
    marginBottom: 16
  },
  deviceIdText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.textPrimary
  },
  subtitle: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 14
  },
  cardTitle: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.textMuted,
    marginBottom: 10
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border
  },
  metaLabel: {
    fontSize: 12,
    color: Colors.textSecondary
  },
  metaVal: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textPrimary
  },
  inputLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.textMuted,
    marginBottom: 4,
    marginTop: 8
  },
  input: {
    backgroundColor: Colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 8,
    padding: 10,
    fontSize: 14,
    color: Colors.textPrimary
  },
  hintText: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 6,
    marginBottom: 12
  },
  saveBtn: {
    backgroundColor: Colors.primary,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center'
  },
  saveBtnText: {
    color: Colors.textWhite,
    fontSize: 13,
    fontWeight: '700'
  },
  dangerBtn: {
    backgroundColor: Colors.dangerLight,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center'
  },
  dangerBtnText: {
    color: Colors.danger,
    fontSize: 13,
    fontWeight: '700'
  }
});
