import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Droplets, Wind, ShieldAlert } from 'lucide-react-native';
import { CircularGauge } from './CircularGauge';
import { WaterReading, PondProfile } from '../../types';

interface Props {
  pond?: PondProfile | null;
  reading?: WaterReading | null;
}

export const WaterQualityGaugesRow: React.FC<Props> = ({ pond, reading }) => {
  // Dissolved Oxygen (DO mg/L)
  // Target: > 5.0 mg/L optimal, 3.0-5.0 warning, < 3.0 critical
  const doVal = reading?.doMgL !== undefined && reading?.doMgL !== null ? reading.doMgL : null;
  const doDisplay = doVal !== null ? doVal.toFixed(1) : '--';
  const doPercent = doVal !== null ? Math.min(100, (doVal / 10.0) * 100) : 0;
  const doStatus =
    doVal === null
      ? 'Good'
      : doVal >= 5.0
      ? 'Good'
      : doVal >= 3.0
      ? 'Warning'
      : 'Critical';

  // pH Level
  // Target: 6.5 - 8.5 optimal
  const phVal = reading?.ph !== undefined && reading?.ph !== null ? reading.ph : null;
  const phDisplay = phVal !== null ? phVal.toFixed(2) : '--';
  const phPercent = phVal !== null ? Math.max(0, Math.min(100, ((phVal - 4.0) / 6.0) * 100)) : 0;
  const phStatus =
    phVal === null
      ? 'Good'
      : phVal >= 6.5 && phVal <= 8.5
      ? 'Good'
      : (phVal >= 6.0 && phVal < 6.5) || (phVal > 8.5 && phVal <= 9.0)
      ? 'Warning'
      : 'Critical';

  // Ammonia TAN (NH3 mg/L)
  // Target: < 0.05 mg/L optimal, 0.05-0.10 warning, > 0.10 critical
  const nh3Val =
    reading?.ammoniaMgL !== undefined && reading?.ammoniaMgL !== null ? reading.ammoniaMgL : null;
  const nh3Display = nh3Val !== null ? nh3Val.toFixed(2) : '--';
  const nh3Percent = nh3Val !== null ? Math.min(100, (nh3Val / 0.15) * 100) : 0;
  const nh3Status =
    nh3Val === null
      ? 'Good'
      : nh3Val <= 0.05
      ? 'Good'
      : nh3Val <= 0.10
      ? 'Warning'
      : 'Critical';

  return (
    <View style={styles.container}>
      {/* 1. DO Gauge */}
      <CircularGauge
        label="DO"
        value={doDisplay}
        unit="mg/L"
        status={doStatus}
        percent={doPercent}
        rangeLabel="> 5.0 mg/L"
        icon={<Wind size={13} color="#20B8D4" strokeWidth={2.4} />}
      />

      {/* 2. pH Gauge */}
      <CircularGauge
        label="pH Level"
        value={phDisplay}
        unit="pH"
        status={phStatus}
        percent={phPercent}
        rangeLabel="6.5 – 8.5"
        icon={<Droplets size={13} color="#62D8E8" strokeWidth={2.4} />}
      />

      {/* 3. Ammonia Gauge */}
      <CircularGauge
        label="NH₃ TAN"
        value={nh3Display}
        unit="mg/L"
        status={nh3Status}
        percent={nh3Percent}
        rangeLabel="< 0.05 mg/L"
        icon={<ShieldAlert size={13} color="#F5A623" strokeWidth={2.4} />}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
});
