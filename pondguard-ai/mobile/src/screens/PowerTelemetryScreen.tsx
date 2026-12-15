import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { ArrowLeft, Battery, Sun, Zap, ShieldCheck } from 'lucide-react-native';
import { Colors } from '../theme/colors';
import { PondProfile } from '../types';
import { AquaSpeechBubble } from '../components/AquaAvatar';

interface Props {
  pond: PondProfile;
  onBack: () => void;
}

export const PowerTelemetryScreen: React.FC<Props> = ({ pond, onBack }) => {
  const battVoltage = 12.45; // 3S Li-ion or 12V SLA
  const solarCurrent = 920.0; // mA
  const solarPowerW = +((18.0 * (solarCurrent / 1000))).toFixed(1);
  const batteryPct = Math.min(100, Math.max(0, Math.round(((battVoltage - 11.1) / (12.6 - 11.1)) * 100)));

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* ── 1. Top Bar ────────────────────────────────────────────── */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <TouchableOpacity onPress={onBack} style={styles.backButton} activeOpacity={0.75}>
            <ArrowLeft size={22} color={Colors.textPrimary} />
          </TouchableOpacity>

          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>Power & Solar</Text>
            <View style={styles.pondSubRow}>
              <View style={styles.pondDot} />
              <Text style={styles.pondSubName}>{pond.name}</Text>
            </View>
          </View>

          <View style={{ width: 40 }} />
        </View>
      </View>

      <View style={styles.body}>
        {/* ── 2. Battery Bank Card ─────────────────────────────────── */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.titleRow}>
              <Battery size={18} color={Colors.good} />
              <Text style={styles.cardTitle}>Sensor Battery</Text>
            </View>
            <View style={[styles.socBadge, batteryPct > 30 ? styles.socGood : styles.socLow]}>
              <Text style={[styles.socBadgeText, { color: batteryPct > 30 ? Colors.good : Colors.warning }]}>
                {batteryPct}% Charged
              </Text>
            </View>
          </View>

          <View style={styles.gaugeValueRow}>
            <Text style={styles.gaugeVal}>{battVoltage.toFixed(2)}</Text>
            <Text style={styles.gaugeUnit}>Volts</Text>
          </View>

          {/* Progress Bar */}
          <View style={styles.progressBarTrack}>
            <View style={[styles.progressBarFill, { width: `${batteryPct}%` }]} />
          </View>

          <View style={styles.limitsRow}>
            <Text style={styles.limitText}>Low Battery (11.1V)</Text>
            <Text style={styles.limitText}>Fully Charged (12.6V)</Text>
          </View>
        </View>

        {/* ── 3. Solar Panel Harvesting Card ──────────────────────── */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.titleRow}>
              <Sun size={18} color="#D97706" />
              <Text style={styles.cardTitle}>Solar Panel Charging</Text>
            </View>
          </View>

          <View style={styles.solarGrid}>
            <View style={styles.solarMetric}>
              <Text style={styles.solarMetricLabel}>Solar Power</Text>
              <Text style={styles.solarMetricVal}>{solarPowerW} W</Text>
              <Text style={styles.solarMetricSub}>From Sunlight</Text>
            </View>

            <View style={styles.solarMetric}>
              <Text style={styles.solarMetricLabel}>Charging Rate</Text>
              <Text style={styles.solarMetricVal}>{solarCurrent.toFixed(0)} mA</Text>
              <Text style={styles.solarMetricSub}>Solar Charger Active</Text>
            </View>
          </View>
        </View>

        {/* Aqua Assistant Power Assessment */}
        <AquaSpeechBubble
          message={`Solar charging is healthy at ${solarPowerW}W with battery at ${batteryPct}%. There is plenty of stored power to monitor your water all night.`}
          type="tip"
          pose="happy"
        />
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F9FD',
  },
  header: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingTop: 48,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderColor: '#EAF0F6',
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F0F6FC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#172B43',
  },
  pondSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  pondDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.primary,
  },
  pondSubName: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  body: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E1EBF5',
    shadowColor: '#103B66',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    marginBottom: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#172B43',
  },
  socBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  socGood: {
    backgroundColor: Colors.goodBg,
  },
  socLow: {
    backgroundColor: Colors.warningBg,
  },
  socBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  gaugeValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    marginVertical: 8,
  },
  gaugeVal: {
    fontSize: 32,
    fontWeight: '800',
    color: '#172B43',
    letterSpacing: -0.5,
  },
  gaugeUnit: {
    fontSize: 14,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  progressBarTrack: {
    height: 10,
    backgroundColor: '#EAF2FA',
    borderRadius: 5,
    overflow: 'hidden',
    marginVertical: 8,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: Colors.good,
    borderRadius: 5,
  },
  limitsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  limitText: {
    fontSize: 11,
    color: '#A0AEC0',
    fontWeight: '600',
  },
  solarGrid: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 6,
  },
  solarMetric: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#EDF2F7',
  },
  solarMetricLabel: {
    fontSize: 11,
    color: '#718096',
    fontWeight: '600',
    marginBottom: 4,
  },
  solarMetricVal: {
    fontSize: 18,
    fontWeight: '800',
    color: '#172B43',
    marginBottom: 2,
  },
  solarMetricSub: {
    fontSize: 10,
    color: Colors.primary,
    fontWeight: '600',
  },
});
