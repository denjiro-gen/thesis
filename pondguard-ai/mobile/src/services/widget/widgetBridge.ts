/**
 * widgetBridge.ts
 *
 * TypeScript service that pushes live sensor data, pond health, and dynamic AI
 * expressions into the native Android home-screen widgets via WidgetBridgeModule.
 */
import { NativeModules, Platform } from 'react-native';
import { WaterReading, PondProfile } from '../../types';
import { apiService } from '../apiService';

// ─── Status helpers ──────────────────────────────────────────────────────────

type StatusLevel = 'Good' | 'Warning' | 'Critical' | 'Offline';
type Expression = 'happy' | 'neutral' | 'worried' | 'critical' | 'offline';

function phStatus(ph: number | null | undefined): StatusLevel {
  if (ph === null || ph === undefined || isNaN(ph)) return 'Offline';
  if (ph >= 6.5 && ph <= 8.5) return 'Good';
  if ((ph >= 6.0 && ph < 6.5) || (ph > 8.5 && ph <= 9.0)) return 'Warning';
  return 'Critical';
}

function doStatus(doVal: number | null | undefined): StatusLevel {
  if (doVal === null || doVal === undefined || isNaN(doVal)) return 'Offline';
  if (doVal >= 5.0) return 'Good';
  if (doVal >= 3.0) return 'Warning';
  return 'Critical';
}

function nh3Status(nh3: number | null | undefined): StatusLevel {
  if (nh3 === null || nh3 === undefined || isNaN(nh3)) return 'Offline';
  if (nh3 <= 0.05) return 'Good';
  if (nh3 <= 0.5) return 'Warning';
  return 'Critical';
}

function overallStatus(
  phs: StatusLevel,
  dos: StatusLevel,
  nh3s: StatusLevel
): StatusLevel {
  if (phs === 'Offline' && dos === 'Offline' && nh3s === 'Offline') return 'Offline';
  if ([phs, dos, nh3s].includes('Critical')) return 'Critical';
  if ([phs, dos, nh3s].includes('Warning')) return 'Warning';
  return 'Good';
}

function computePondHealthIndex(
  ph: number | null | undefined,
  doVal: number | null | undefined,
  nh3: number | null | undefined
): number {
  if (ph == null || doVal == null || nh3 == null) return 85;

  let score = 100;
  // DO impact (weight 40%)
  if (doVal < 3.0) score -= 40;
  else if (doVal < 5.0) score -= 20;

  // pH impact (weight 30%)
  if (ph < 6.0 || ph > 9.0) score -= 30;
  else if (ph < 6.5 || ph > 8.5) score -= 15;

  // NH3 impact (weight 30%)
  if (nh3 > 0.5) score -= 30;
  else if (nh3 > 0.05) score -= 15;

  return Math.max(10, Math.min(100, Math.round(score)));
}

function formatValue(val: number | null | undefined, decimals = 2): string {
  if (val === null || val === undefined || isNaN(val as number)) return '--';
  return (val as number).toFixed(decimals);
}

// ─── Main push function ───────────────────────────────────────────────────────

/**
 * Push the latest reading, pond health, and AI advice into the Android home-screen widget.
 */
export function pushReadingToWidget(
  pond: PondProfile | null | undefined,
  reading: WaterReading | null | undefined,
  aiAdvice?: { title?: string; message?: string }
): void {
  if (Platform.OS !== 'android') return;

  const { WidgetBridge } = NativeModules;
  if (!WidgetBridge || typeof WidgetBridge.updateWidget !== 'function') {
    return;
  }

  const ph = reading?.ph ?? null;
  const doVal = reading?.doMgL ?? null;
  const nh3 = reading?.ammoniaMgL ?? null;

  const phs = phStatus(ph);
  const dos = doStatus(doVal);
  const nh3s = nh3Status(nh3);
  const overall = overallStatus(phs, dos, nh3s);
  const species = pond?.species || pond?.primarySpecies || 'Tilapia';
  const healthScore = computePondHealthIndex(ph, doVal, nh3);

  let expression: Expression = 'happy';
  let defaultAiTitle = 'AI Assistant';
  let defaultAiMessage = 'Great! Your pond conditions are stable and within the optimal range.';
  let recommendedAction = 'Continue regular monitoring and maintain aeration for best results.';
  let predictionTitle = 'Stable Conditions';
  let predictionConfidence = 'Confidence: 72%';

  if (overall === 'Critical') {
    expression = 'critical';
    defaultAiTitle = 'Critical Alert';
    defaultAiMessage = 'Critical condition detected! Activate emergency aeration and inspect pond immediately.';
    recommendedAction = 'Turn on emergency aerators, perform partial water exchange, and stop feeding.';
    predictionTitle = 'Risk Alert';
    predictionConfidence = 'Confidence: 85%';
  } else if (overall === 'Warning') {
    expression = 'worried';
    defaultAiTitle = 'Parameter Warning';
    defaultAiMessage = 'Parameters approaching warning threshold. Monitoring pond conditions closely.';
    recommendedAction = 'Increase aeration rate and inspect filtration and feeding schedule.';
    predictionTitle = 'Moderate Fluctuation';
    predictionConfidence = 'Confidence: 78%';
  } else if (overall === 'Offline') {
    expression = 'offline';
    defaultAiTitle = 'Offline Standby';
    defaultAiMessage = 'Waiting for latest sensor telemetry from IoT monitoring node.';
    recommendedAction = 'Check probe battery and LoRa/Wi-Fi connection to the gateway.';
    predictionTitle = 'Standby';
    predictionConfidence = 'Confidence: --';
  }

  WidgetBridge.updateWidget({
    gateway_url:           apiService.getBasePiUrl(),
    pond_id:               pond?.pondId ?? '',
    pond_name:             pond?.name ?? 'Pond 01',
    pond_species:          species,
    ph:                    formatValue(ph, 2),
    do_val:                formatValue(doVal, 2),
    nh3:                   formatValue(nh3, 3),
    ph_status:             phs,
    do_status:             dos,
    nh3_status:            nh3s,
    overall_status:        overall,
    pond_health:           healthScore,
    expression:            expression,
    ai_title:              aiAdvice?.title || defaultAiTitle,
    ai_message:            aiAdvice?.message || defaultAiMessage,
    prediction_title:      predictionTitle,
    prediction_confidence: predictionConfidence,
    recommended_action:    recommendedAction,
  });
}

/**
 * Clear widget data (call on logout or when no ponds exist).
 */
export function clearWidget(): void {
  if (Platform.OS !== 'android') return;
  const { WidgetBridge } = NativeModules;
  if (WidgetBridge && typeof WidgetBridge.clearWidget === 'function') {
    WidgetBridge.clearWidget();
  }
}
