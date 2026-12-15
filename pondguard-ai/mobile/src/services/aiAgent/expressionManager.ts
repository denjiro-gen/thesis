import { ImageSourcePropType } from 'react-native';
import { WaterReading, PondProfile, PondAlert } from '../../types';

export type AquaExpression =
  | 'happy'       // 6. Healthy: all parameters valid and within optimal range
  | 'neutral'     // 5. Neutral / Monitoring: normal update, approaching threshold, waiting
  | 'thinking'    // 4. Updating / Thinking: synchronizing or calculating AI predictions
  | 'offline'     // 3. Offline: sensor disconnected or no telemetry for extended period
  | 'warning'     // 2. Warning: parameter crossed warning threshold
  | 'worried'     // Alias for warning
  | 'critical';   // 1. Critical: parameter in danger zone or critical alert

export interface AquaState {
  expression: AquaExpression;
  title: string;
  message: string;
  badgeLabel: string;
  badgeBg: string;
  badgeColor: string;
  accentColor: string;
  avatarSource: ImageSourcePropType;
  lastUpdatedText: string;
}

// Aqua Mascot Sprite Assets
export const AquaAssets = {
  happy: require('../../../assets/aqua-happy-new.png'),
  neutral: require('../../../assets/aqua-wink-nobg.png'),
  worried: require('../../../assets/aqua-worried.png'),
  critical: require('../../../assets/aqua-head-alert.png'),
  thinking: require('../../../assets/aqua-thinking.png'),
  offline: require('../../../assets/aqua-resting.png'),
};

interface EvaluateOptions {
  pond?: PondProfile | null;
  reading?: WaterReading | null;
  alerts?: PondAlert[];
  isUpdating?: boolean;
}

/**
 * Event-Driven Expression Priority Engine:
 * 1. Critical (dangerous condition, emergency)
 * 2. Warning (parameter out of range, caution)
 * 3. Offline / Unavailable (sensor disconnected or stale > 15m)
 * 4. Updating / Thinking (data synchronizing)
 * 5. Neutral / Monitoring (acceptable, monitoring)
 * 6. Happy / Healthy (all optimal)
 */
export function evaluateAquaExpression({
  pond,
  reading,
  alerts = [],
  isUpdating = false,
}: EvaluateOptions): AquaState {
  const species = pond?.primarySpecies || pond?.species || 'Tilapia';

  // 1. Check for Active CRITICAL Condition (Priority 1)
  const hasCriticalAlert = alerts.some(
    (a) => ((a.severity as string) === 'CRITICAL' || (a.severity as string) === 'DANGER') && a.status !== 'ACKNOWLEDGED'
  );

  const isDoCritical = reading?.doMgL !== undefined && reading.doMgL !== null && reading.doMgL < 3.0;
  const isPhCritical =
    reading?.ph !== undefined && reading.ph !== null && (reading.ph < 6.0 || reading.ph > 9.5);
  const isNh3Critical =
    reading?.ammoniaMgL !== undefined && reading.ammoniaMgL !== null && reading.ammoniaMgL > 0.10;

  if (hasCriticalAlert || isDoCritical || isPhCritical || isNh3Critical) {
    let issueDetail = 'Critical condition detected!';
    if (isDoCritical) issueDetail = 'Critical dissolved oxygen level detected! Run aerator immediately.';
    else if (isNh3Critical) issueDetail = 'Dangerous toxic ammonia level! Perform urgent water exchange.';
    else if (isPhCritical) issueDetail = 'Extreme pH shift detected! Inspect pond water chemistry immediately.';

    return {
      expression: 'critical',
      title: 'Aqua — Emergency Alert',
      message: issueDetail,
      badgeLabel: 'Critical Alert',
      badgeBg: '#FDECEE',
      badgeColor: '#F04452',
      accentColor: '#F04452',
      avatarSource: AquaAssets.critical,
      lastUpdatedText: formatRelativeTime(reading?.timestamp),
    };
  }

  // 2. Check for Active WARNING Condition (Priority 2)
  const hasWarningAlert = alerts.some(
    (a) => a.severity === 'WARNING' && a.status !== 'ACKNOWLEDGED'
  );

  const isDoWarning =
    reading?.doMgL !== undefined && reading.doMgL !== null && reading.doMgL >= 3.0 && reading.doMgL < 5.0;
  const isPhWarning =
    reading?.ph !== undefined &&
    reading.ph !== null &&
    ((reading.ph >= 6.0 && reading.ph < 6.5) || (reading.ph > 8.5 && reading.ph <= 9.5));
  const isNh3Warning =
    reading?.ammoniaMgL !== undefined &&
    reading.ammoniaMgL !== null &&
    reading.ammoniaMgL > 0.05 &&
    reading.ammoniaMgL <= 0.10;

  if (hasWarningAlert || isDoWarning || isPhWarning || isNh3Warning) {
    let warnDetail = `Monitoring ${species} thresholds closely. Attention recommended.`;
    if (isDoWarning) warnDetail = 'Dissolved oxygen is decreasing below 5.0 mg/L. Aeration advised.';
    else if (isNh3Warning) warnDetail = 'Ammonia NH₃ is elevated (> 0.05 mg/L). Reduce feeding rate.';
    else if (isPhWarning) warnDetail = 'pH level is drifting near threshold limit. Keep monitoring.';

    return {
      expression: 'worried',
      title: 'Aqua — Pond Assistant',
      message: warnDetail,
      badgeLabel: 'Attention Needed',
      badgeBg: '#FEF6E9',
      badgeColor: '#F5A623',
      accentColor: '#F5A623',
      avatarSource: AquaAssets.worried,
      lastUpdatedText: formatRelativeTime(reading?.timestamp),
    };
  }

  // 3. Check for OFFLINE / Stale Data (Priority 3)
  if (!reading || !reading.timestamp) {
    return {
      expression: 'offline',
      title: 'Aqua — Pond Assistant',
      message: 'I cannot receive live sensor readings right now. Waiting for probe connection.',
      badgeLabel: 'Offline / Standby',
      badgeBg: '#EEF2F5',
      badgeColor: '#84929E',
      accentColor: '#84929E',
      avatarSource: AquaAssets.offline,
      lastUpdatedText: 'No telemetry yet',
    };
  }

  const readingAgeMs = Date.now() - new Date(reading.timestamp).getTime();
  const isStale = readingAgeMs > 15 * 60 * 1000; // Older than 15 minutes
  if (isStale) {
    return {
      expression: 'offline',
      title: 'Aqua — Pond Assistant',
      message: 'Sensor probe has not reported recently. Showing your last saved water quality record.',
      badgeLabel: 'Sensor Offline',
      badgeBg: '#EEF2F5',
      badgeColor: '#84929E',
      accentColor: '#84929E',
      avatarSource: AquaAssets.offline,
      lastUpdatedText: formatRelativeTime(reading.timestamp),
    };
  }

  // 4. Check for UPDATING / THINKING State (Priority 4)
  if (isUpdating) {
    return {
      expression: 'thinking',
      title: 'Aqua — Pond Assistant',
      message: 'Analyzing your latest pond readings and recalculating 24-hour predictions...',
      badgeLabel: 'Analyzing Data',
      badgeBg: '#E8F8FA',
      badgeColor: '#20B8D4',
      accentColor: '#20B8D4',
      avatarSource: AquaAssets.thinking,
      lastUpdatedText: 'Syncing now',
    };
  }

  // 5. NEUTRAL / MONITORING Expression (Priority 5)
  // Approaching border or reading just arrived
  const isApproachingDo =
    reading.doMgL !== undefined && reading.doMgL !== null && reading.doMgL >= 5.0 && reading.doMgL <= 5.4;
  const isApproachingPh =
    reading.ph !== undefined &&
    reading.ph !== null &&
    ((reading.ph >= 6.5 && reading.ph <= 6.8) || (reading.ph >= 8.2 && reading.ph <= 8.5));

  if (isApproachingDo || isApproachingPh) {
    return {
      expression: 'neutral',
      title: 'Aqua — Pond Assistant',
      message: "I'm monitoring your pond. Water parameters are acceptable, watching for shifts.",
      badgeLabel: 'Monitoring Stable',
      badgeBg: '#E8F8FA',
      badgeColor: '#20B8D4',
      accentColor: '#20B8D4',
      avatarSource: AquaAssets.neutral,
      lastUpdatedText: formatRelativeTime(reading.timestamp),
    };
  }

  // 6. HEALTHY / HAPPY Expression (Priority 6)
  return {
    expression: 'happy',
    title: 'Aqua — Pond Assistant',
    message: `Your ${species} pond is looking healthy! All monitored parameters are in the optimal zone.`,
    badgeLabel: 'Healthy & Safe',
    badgeBg: '#E8F8F0',
    badgeColor: '#28B87A',
    accentColor: '#28B87A',
    avatarSource: AquaAssets.happy,
    lastUpdatedText: formatRelativeTime(reading.timestamp),
  };
}

function formatRelativeTime(isoString?: string | null): string {
  if (!isoString) return 'Waiting for sensor';
  try {
    const ts = new Date(isoString).getTime();
    const diffSec = Math.max(0, Math.round((Date.now() - ts) / 1000));
    if (diffSec < 45) return 'Updated just now';
    if (diffSec < 3600) return `Updated ${Math.round(diffSec / 60)}m ago`;
    return `Updated at ${new Date(isoString).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
  } catch {
    return 'Updated just now';
  }
}
