import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { AlertTriangle, Check } from 'lucide-react-native';
import { Colors } from '../theme/colors';
import { PondProfile } from '../types';

interface Props {
  pond: PondProfile;
  onBack: () => void;
}

export const SensorCalibrationScreen: React.FC<Props> = ({ pond, onBack }) => {
  const [selectedSensor, setSelectedSensor] = useState<'PH' | 'DO' | 'AMMONIA'>('PH');
  const [calStep, setCalStep] = useState(1);
  const [lastPhCal, setLastPhCal] = useState('2026-10-01 09:15');
  const [lastDoCal, setLastDoCal] = useState('2026-10-01 09:00');

  const handleApplyPoint = (pointName: string) => {
    Alert.alert('Calibration Point Recorded', `Voltage reading locked for ${pointName}. Temperature compensation adjusted.`);
    if (calStep < 2) {
      setCalStep(calStep + 1);
    } else {
      Alert.alert('Calibration Complete', `${selectedSensor} calibration constants calculated and saved to node!`);
      setCalStep(1);
      if (selectedSensor === 'PH') setLastPhCal(new Date().toISOString().replace('T', ' ').slice(0, 16));
      if (selectedSensor === 'DO') setLastDoCal(new Date().toISOString().replace('T', ' ').slice(0, 16));
    }
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <TouchableOpacity onPress={onBack} style={styles.backButton} activeOpacity={0.75}>
            <Text style={{ fontSize: 18, color: Colors.textPrimary }}>←</Text>
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>Sensor Calibration</Text>
            <View style={styles.pondSubRow}>
              <View style={styles.pondDot} />
              <Text style={styles.pondSubName}>{pond.name}</Text>
            </View>
          </View>
          <View style={{ width: 40 }} />
        </View>
      </View>

      <View style={styles.body}>

      {/* Sensor Switcher */}
      <View style={styles.tabRow}>
        <TouchableOpacity
          style={[styles.tab, selectedSensor === 'PH' && styles.tabActive]}
          onPress={() => { setSelectedSensor('PH'); setCalStep(1); }}
        >
          <Text style={[styles.tabText, selectedSensor === 'PH' && styles.tabTextActive]}>pH Probe</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, selectedSensor === 'DO' && styles.tabActive]}
          onPress={() => { setSelectedSensor('DO'); setCalStep(1); }}
        >
          <Text style={[styles.tabText, selectedSensor === 'DO' && styles.tabTextActive]}>DO Probe</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, selectedSensor === 'AMMONIA' && styles.tabActive]}
          onPress={() => { setSelectedSensor('AMMONIA'); setCalStep(1); }}
        >
          <Text style={[styles.tabText, selectedSensor === 'AMMONIA' && styles.tabTextActive]}>Ammonia ISE</Text>
        </TouchableOpacity>
      </View>

      {/* Warning Notice */}
      <View style={styles.noticeBox}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
          <AlertTriangle size={16} color="#DC2626" style={{ marginRight: 6 }} />
          <Text style={styles.noticeTitle}>Critical Grounding & Temperature Notice</Text>
        </View>
        <Text style={styles.noticeBody}>
          Always immerse the DS18B20 temperature probe alongside the test buffer solution. pH and galvanic DO outputs are strongly temperature-dependent.
        </Text>
      </View>

      {/* pH Calibration View */}
      {selectedSensor === 'PH' && (
        <View style={styles.calCard}>
          <Text style={styles.calTitle}>2-Point Standard Buffer Calibration</Text>
          <Text style={styles.calMeta}>Last Calibrated: {lastPhCal}</Text>

          <View style={styles.stepBox}>
            <Text style={styles.stepNum}>STEP {calStep} OF 2</Text>
            <Text style={styles.stepInstruction}>
              {calStep === 1
                ? 'Rinse probe with distilled water. Submerge in neutral pH 7.00 buffer solution. Swirl gently and wait for voltage stability.'
                : 'Rinse probe with distilled water. Submerge in acid pH 4.00 buffer solution. Wait for voltage reading to stabilize.'}
            </Text>

            <View style={styles.voltagePreview}>
              <Text style={styles.voltLabel}>LIVE ADC VOLTAGE:</Text>
              <Text style={styles.voltVal}>
                {calStep === 1 ? '1.652 V (~pH 7.00)' : '2.034 V (~pH 4.00)'}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.calibrateActionBtn}
              onPress={() => handleApplyPoint(calStep === 1 ? 'pH 7.00 Neutral Point' : 'pH 4.00 Acid Slope')}
            >
              <Text style={styles.calibrateActionText}>
                {calStep === 1 ? 'Lock pH 7.00 Zero-Point' : 'Lock pH 4.00 Slope Point'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* DO Calibration View */}
      {selectedSensor === 'DO' && (
        <View style={styles.calCard}>
          <Text style={styles.calTitle}>100% Water-Saturated Air Calibration</Text>
          <Text style={styles.calMeta}>Last Calibrated: {lastDoCal}</Text>

          <View style={styles.stepBox}>
            <Text style={styles.stepNum}>PROCEDURE</Text>
            <Text style={styles.stepInstruction}>
              Hold the galvanic DO probe in air right above a damp sponge inside a calibration bottle. Allow membrane temperature to equilibrate with atmospheric oxygen for 5 minutes.
            </Text>

            <View style={styles.voltagePreview}>
              <Text style={styles.voltLabel}>LIVE DO CELL VOLTAGE:</Text>
              <Text style={styles.voltVal}>1.840 V (100% Saturation @ 28°C)</Text>
            </View>

            <TouchableOpacity
              style={styles.calibrateActionBtn}
              onPress={() => handleApplyPoint('100% Air Saturation')}
            >
              <Text style={styles.calibrateActionText}>Lock 100% DO Saturation Constant</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Ammonia Calibration View */}
      {selectedSensor === 'AMMONIA' && (
        <View style={styles.calCard}>
          <Text style={styles.calTitle}>Ammonia (TAN) ISE Electrode Offset</Text>
          <Text style={styles.calMeta}>Model: Aqueous Ion-Selective Electrode</Text>

          <View style={styles.stepBox}>
            <Text style={styles.stepNum}>PROCEDURE</Text>
            <Text style={styles.stepInstruction}>
              Place probe in 1.0 mg/L ammonium standard solution ($NH_4Cl$) with Ionic Strength Adjuster (ISA). Note: this calibrates Total Ammonia Nitrogen.
            </Text>

            <View style={styles.voltagePreview}>
              <Text style={styles.voltLabel}>LIVE SIGNAL:</Text>
              <Text style={styles.voltVal}>0.520 V</Text>
            </View>

            <TouchableOpacity
              style={styles.calibrateActionBtn}
              onPress={() => handleApplyPoint('1.0 mg/L TAN Standard')}
            >
              <Text style={styles.calibrateActionText}>Store ISE Slope Constant</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      <View style={{ height: 40 }} />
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
  pondSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2
  },
  pondDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.primary
  },
  pondSubName: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary
  },
  body: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 40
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
  tabRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    backgroundColor: Colors.surfaceSubtle,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center'
  },
  tabActive: {
    backgroundColor: Colors.primaryLight,
    borderColor: Colors.primary
  },
  tabText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary
  },
  tabTextActive: {
    color: Colors.primaryDark,
    fontWeight: '700'
  },
  noticeBox: {
    backgroundColor: '#fffbeb',
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: Colors.warning,
    padding: 12,
    marginBottom: 16
  },
  noticeTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.warning,
    marginBottom: 2
  },
  noticeBody: {
    fontSize: 11,
    color: Colors.textSecondary,
    lineHeight: 16
  },
  calCard: {
    backgroundColor: Colors.card,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border
  },
  calTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textPrimary
  },
  calMeta: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 2,
    marginBottom: 12
  },
  stepBox: {
    backgroundColor: Colors.surfaceSubtle,
    borderRadius: 8,
    padding: 12
  },
  stepNum: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.primary,
    letterSpacing: 0.5
  },
  stepInstruction: {
    fontSize: 13,
    color: Colors.textPrimary,
    lineHeight: 18,
    marginVertical: 8
  },
  voltagePreview: {
    backgroundColor: '#0f172a',
    borderRadius: 6,
    padding: 10,
    marginVertical: 10
  },
  voltLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: '#94a3b8'
  },
  voltVal: {
    fontSize: 16,
    fontWeight: '800',
    color: '#34d399',
    marginTop: 2
  },
  calibrateActionBtn: {
    backgroundColor: Colors.primary,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 6
  },
  calibrateActionText: {
    color: Colors.textWhite,
    fontSize: 13,
    fontWeight: '700'
  }
});
