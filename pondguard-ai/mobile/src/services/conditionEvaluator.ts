import { PondProfile, WaterReading, DeviceInfo, PondForecastData, SeverityLevel } from '../types';
import { TRANSLATIONS, AppLanguage } from './languageContext';
import { Colors } from '../theme/colors';

export interface SpeciesThreshold {
  commonName: string;
  scientificName: string;
  category: string;
  doCritHypoxia: number;
  doWarning: number;
  doOptimalMin: number;
  phCritLow: number;
  phSuboptimalLow: number;
  phOptimalMin: number;
  phOptimalMax: number;
  phSuboptimalHigh: number;
  phCritHigh: number;
  nh3Warning: number;
  nh3Critical: number;
  tempMin: number;
  tempOptimalMin: number;
  tempOptimalMax: number;
  tempMax: number;
}

export const SCIENTIFIC_SPECIES_THRESHOLDS: Record<string, SpeciesThreshold> = {
  Tilapia: {
    commonName: 'Nile / Hybrid Tilapia',
    scientificName: 'Oreochromis niloticus',
    category: 'finfish_cichlid',
    doCritHypoxia: 3.0,
    doWarning: 4.5,
    doOptimalMin: 5.0,
    phCritLow: 5.5,
    phSuboptimalLow: 6.5,
    phOptimalMin: 6.8,
    phOptimalMax: 8.5,
    phSuboptimalHigh: 9.0,
    phCritHigh: 9.8,
    nh3Warning: 0.05,
    nh3Critical: 0.10,
    tempMin: 16.0,
    tempOptimalMin: 26.0,
    tempOptimalMax: 31.0,
    tempMax: 36.0,
  },
  Crayfish: {
    commonName: 'Redclaw Freshwater Crayfish',
    scientificName: 'Cherax quadricarinatus',
    category: 'crustacean_astacidea',
    doCritHypoxia: 4.0,
    doWarning: 5.0,
    doOptimalMin: 6.0,
    phCritLow: 6.0,
    phSuboptimalLow: 6.5,
    phOptimalMin: 6.8,
    phOptimalMax: 8.5,
    phSuboptimalHigh: 9.0,
    phCritHigh: 9.5,
    nh3Warning: 0.03,
    nh3Critical: 0.06,
    tempMin: 18.0,
    tempOptimalMin: 23.0,
    tempOptimalMax: 31.0,
    tempMax: 35.0,
  },
  Catfish: {
    commonName: 'African / Hybrid Catfish',
    scientificName: 'Clarias gariepinus',
    category: 'air_breathing_finfish',
    doCritHypoxia: 1.5,
    doWarning: 3.0,
    doOptimalMin: 4.0,
    phCritLow: 5.5,
    phSuboptimalLow: 6.5,
    phOptimalMin: 6.8,
    phOptimalMax: 8.5,
    phSuboptimalHigh: 9.0,
    phCritHigh: 9.5,
    nh3Warning: 0.05,
    nh3Critical: 0.15,
    tempMin: 18.0,
    tempOptimalMin: 26.0,
    tempOptimalMax: 32.0,
    tempMax: 38.0,
  },
  Carp: {
    commonName: 'Common / Grass Carp',
    scientificName: 'Cyprinus carpio',
    category: 'cyprinid_finfish',
    doCritHypoxia: 3.0,
    doWarning: 4.5,
    doOptimalMin: 5.0,
    phCritLow: 5.5,
    phSuboptimalLow: 6.5,
    phOptimalMin: 6.8,
    phOptimalMax: 8.5,
    phSuboptimalHigh: 9.0,
    phCritHigh: 9.5,
    nh3Warning: 0.03,
    nh3Critical: 0.06,
    tempMin: 12.0,
    tempOptimalMin: 22.0,
    tempOptimalMax: 28.0,
    tempMax: 34.0,
  },
  Milkfish: {
    commonName: 'Milkfish (Bangus)',
    scientificName: 'Chanos chanos',
    category: 'coastal_estuarine_finfish',
    doCritHypoxia: 3.5,
    doWarning: 4.5,
    doOptimalMin: 5.5,
    phCritLow: 6.0,
    phSuboptimalLow: 6.8,
    phOptimalMin: 7.0,
    phOptimalMax: 8.5,
    phSuboptimalHigh: 9.0,
    phCritHigh: 9.5,
    nh3Warning: 0.03,
    nh3Critical: 0.08,
    tempMin: 20.0,
    tempOptimalMin: 26.0,
    tempOptimalMax: 32.0,
    tempMax: 37.0,
  },
  'Freshwater Shrimp': {
    commonName: 'Giant Freshwater Prawn',
    scientificName: 'Macrobrachium rosenbergii',
    category: 'crustacean_palaemonidae',
    doCritHypoxia: 4.0,
    doWarning: 5.0,
    doOptimalMin: 6.0,
    phCritLow: 6.0,
    phSuboptimalLow: 6.8,
    phOptimalMin: 7.0,
    phOptimalMax: 8.5,
    phSuboptimalHigh: 9.0,
    phCritHigh: 9.5,
    nh3Warning: 0.02,
    nh3Critical: 0.05,
    tempMin: 18.0,
    tempOptimalMin: 28.0,
    tempOptimalMax: 32.0,
    tempMax: 36.0,
  },
  Pangasius: {
    commonName: 'Pangasius / Basa Fish',
    scientificName: 'Pangasianodon hypophthalmus',
    category: 'air_breathing_finfish',
    doCritHypoxia: 1.0,
    doWarning: 2.0,
    doOptimalMin: 3.0,
    phCritLow: 5.5,
    phSuboptimalLow: 6.5,
    phOptimalMin: 6.5,
    phOptimalMax: 8.0,
    phSuboptimalHigh: 8.5,
    phCritHigh: 9.0,
    nh3Warning: 0.05,
    nh3Critical: 0.12,
    tempMin: 22.0,
    tempOptimalMin: 26.0,
    tempOptimalMax: 32.0,
    tempMax: 38.0,
  },
  'Mud Crab': {
    commonName: 'Mud Crab (Alimango)',
    scientificName: 'Scylla serrata',
    category: 'crustacean_portunidae',
    doCritHypoxia: 3.0,
    doWarning: 4.0,
    doOptimalMin: 5.0,
    phCritLow: 7.0,
    phSuboptimalLow: 7.5,
    phOptimalMin: 7.5,
    phOptimalMax: 8.5,
    phSuboptimalHigh: 9.0,
    phCritHigh: 9.5,
    nh3Warning: 0.03,
    nh3Critical: 0.08,
    tempMin: 20.0,
    tempOptimalMin: 25.0,
    tempOptimalMax: 30.0,
    tempMax: 35.0,
  },
};

export type AquaPose = 'default' | 'happy' | 'thinking' | 'resting' | 'alert' | 'wink' | 'excited';

export interface EvaluatedCondition {
  condition: 'Good' | 'Warning' | 'Critical';
  title: string;
  message: string;
  action?: string;
  pose: AquaPose;
  priority: number; // 1 (highest) to 7 (lowest)
  freshnessText?: string;
  isStale?: boolean;
}

export function getSpeciesThreshold(speciesName?: string): SpeciesThreshold {
  if (!speciesName) return SCIENTIFIC_SPECIES_THRESHOLDS['Tilapia'];
  // Exact match or partial match
  const key = Object.keys(SCIENTIFIC_SPECIES_THRESHOLDS).find(
    (k) => k.toLowerCase() === speciesName.toLowerCase() || speciesName.toLowerCase().includes(k.toLowerCase())
  );
  return key ? SCIENTIFIC_SPECIES_THRESHOLDS[key] : SCIENTIFIC_SPECIES_THRESHOLDS['Tilapia'];
}

export interface EvaluationInput {
  pond?: PondProfile | null;
  reading?: WaterReading | null;
  device?: DeviceInfo | null;
  forecast?: PondForecastData | null;
  now?: Date;
  language?: AppLanguage;
}

/**
 * Deterministic Condition Evaluator for Aqua Mascot Insights.
 * Adheres strictly to the 7-level priority order:
 * 1. Critical measured water-quality condition
 * 2. Critical predicted risk (ML forecast)
 * 3. Invalid or unavailable critical sensor data
 * 4. Device or server disconnection / Stale readings (> 15 minutes)
 * 5. Warning-level water-quality condition
 * 6. Normal monitoring status
 * 7. General informational guidance / Empty states
 */
export function evaluateAquaCondition(input: EvaluationInput): EvaluatedCondition {
  const { pond, reading, device, forecast } = input;
  const now = input.now || new Date();
  const lang = input.language || 'en';
  const ins = TRANSLATIONS[lang]?.insight || TRANSLATIONS.en.insight;

  // --- Level 7: No Pond Created ---
  if (!pond) {
    const item = ins.noPond;
    return {
      condition: 'Good',
      title: item.title,
      message: item.message,
      action: item.action,
      pose: 'happy',
      priority: 7,
    };
  }

  const species = getSpeciesThreshold(pond.species || pond.primarySpecies);
  const speciesLabel = pond.species || pond.primarySpecies || 'Tilapia';

  // --- Level 7: No Device Assigned ---
  if (!pond.deviceId && (!device || !device.deviceId)) {
    const item = ins.noDevice;
    return {
      condition: 'Warning',
      title: item.title,
      message: item.message,
      action: item.action,
      pose: 'thinking',
      priority: 7,
    };
  }

  // --- Level 7: No Historical Data or No Readings at all ---
  if (!reading) {
    const item = ins.waitingReading;
    return {
      condition: 'Warning',
      title: item.title,
      message: item.message,
      action: item.action,
      pose: 'thinking',
      priority: 7,
    };
  }

  // Check Reading Timestamp & Freshness
  const readingDate = new Date(reading.timestamp);
  const diffMinutes = Math.floor((now.getTime() - readingDate.getTime()) / (1000 * 60));
  const isStale = diffMinutes > 20;
  const freshnessStr = diffMinutes < 2 ? (lang === 'tl' ? 'Kagaya lang' : 'Just now') : (lang === 'tl' ? `${diffMinutes}m nakalipas` : `${diffMinutes}m ago`);

  // --- Sensor Physical Validity Check ---
  // A sensor reporting values outside physical reality is an invalid/hardware fault, not real hypoxia
  if (typeof reading.doMgL !== 'number' || isNaN(reading.doMgL) || reading.doMgL < 0 || reading.doMgL > 25) {
    return {
      condition: 'Warning',
      title: lang === 'tl' ? 'Maling Datos sa DO Sensor' : 'Invalid DO Sensor Data',
      message: lang === 'tl'
        ? 'Ang dissolved oxygen sensor ay nagbibigay ng halaga na lagpas sa limitasyon ng kalikasan (0-25 mg/L).'
        : 'The dissolved oxygen sensor is returning readings outside physical biological limits (0-25 mg/L).',
      action: lang === 'tl'
        ? 'Suriin ang membrane ng probe o i-calibrate muli sa hangin.'
        : 'Inspect probe membrane, check analog signal wiring, or recalibrate with saturated air.',
      pose: 'thinking',
      priority: 3,
      freshnessText: freshnessStr,
    };
  }
  if (typeof reading.ph !== 'number' || isNaN(reading.ph) || reading.ph < 0 || reading.ph > 14) {
    return {
      condition: 'Warning',
      title: lang === 'tl' ? 'Maling Datos sa pH Sensor' : 'Invalid pH Sensor Data',
      message: lang === 'tl'
        ? 'Ang pH probe ay nag-uulat ng halaga na lagpas sa standard scale (0-14).'
        : 'The pH probe is reporting values outside standard scale (0-14).',
      action: lang === 'tl'
        ? 'Linisin ang pH bulb gamit ang tubig at i-calibrate sa pH 4.01/7.00.'
        : 'Clean pH glass bulb with distilled water and recalibrate with pH 4.01/7.00 buffers.',
      pose: 'thinking',
      priority: 3,
      freshnessText: freshnessStr,
    };
  }

  // --- Level 1: Critical Measured Water-Quality Condition ---
  // A. Critical Hypoxia (DO)
  if (reading.doMgL < species.doCritHypoxia) {
    const item = ins.criticalHypoxia(reading.doMgL, species.doCritHypoxia, speciesLabel);
    return {
      condition: 'Critical',
      title: item.title,
      message: item.message,
      action: item.action,
      pose: 'alert',
      priority: 1,
      freshnessText: freshnessStr,
      isStale,
    };
  }

  // B. Critical pH
  if (reading.ph < species.phCritLow || reading.ph > species.phCritHigh) {
    const isAcidic = reading.ph < species.phCritLow;
    const item = isAcidic
      ? ins.criticalPhLow(reading.ph, speciesLabel)
      : ins.criticalPhHigh(reading.ph, speciesLabel);
    return {
      condition: 'Critical',
      title: item.title,
      message: item.message,
      action: item.action,
      pose: 'alert',
      priority: 1,
      freshnessText: freshnessStr,
      isStale,
    };
  }

  // C. Critical Ammonia (Calculated toxic un-ionized NH3)
  const toxicNh3 = typeof reading.ammoniaMgL === 'number' && !isNaN(reading.ammoniaMgL)
    ? (reading.ammoniaType === 'NH3' ? reading.ammoniaMgL : calculateToxicNh3(reading.ammoniaMgL, reading.ph || 7.2, reading.waterTempC || 28))
    : null;

  if (toxicNh3 !== null && toxicNh3 > species.nh3Critical) {
    const item = ins.criticalAmmonia(toxicNh3, speciesLabel);
    return {
      condition: 'Critical',
      title: item.title,
      message: item.message,
      action: item.action,
      pose: 'alert',
      priority: 1,
      freshnessText: freshnessStr,
      isStale,
    };
  }

  // --- Level 2: Critical Predicted Risk (ML Forecast) ---
  if (forecast && forecast.predictions && forecast.predictions.length > 0) {
    const criticalPred = forecast.predictions.find(
      (p) => p.riskLevel === 'CRITICAL' || (typeof p.predictedDo === 'number' && p.predictedDo < species.doCritHypoxia)
    );
    if (criticalPred) {
      const predHours = criticalPred.hoursAhead || 6;
      const predDoVal = typeof criticalPred.predictedDo === 'number'
        ? criticalPred.predictedDo.toFixed(1)
        : (typeof (criticalPred as any).doMgL === 'number' ? (criticalPred as any).doMgL.toFixed(1) : '--');
      return {
        condition: 'Critical',
        title: lang === 'tl' ? 'Babala sa Pagtataya ng AI' : 'ML Forecast Risk Detected',
        message: lang === 'tl'
          ? `Tinataya ng AI na bababa ang dissolved oxygen (${predDoVal} mg/L) sa loob ng ${predHours} oras.`
          : `Predictive model forecasts a critical drop in dissolved oxygen (${predDoVal} mg/L) within ${predHours} hours.`,
        action: lang === 'tl'
          ? 'Ihanda ang mga karagdagang aerator bago sumapit ang dilim.'
          : 'Inspect aerator schedule and prepare backup aeration prior to nightfall.',
        pose: 'alert',
        priority: 2,
        freshnessText: freshnessStr,
        isStale,
      };
    }
  }

  // --- Level 4: Device Disconnection or Stale Data ---
  if (isStale) {
    const timeStr = readingDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const item = ins.stale(diffMinutes, timeStr);
    return {
      condition: 'Warning',
      title: item.title,
      message: item.message,
      action: item.action,
      pose: 'thinking',
      priority: 4,
      freshnessText: freshnessStr,
      isStale: true,
    };
  }

  if (device && device.status === 'OFFLINE') {
    const item = ins.offline;
    return {
      condition: 'Warning',
      title: item.title,
      message: item.message,
      action: item.action,
      pose: 'thinking',
      priority: 4,
      freshnessText: freshnessStr,
    };
  }

  // --- Level 5: Warning-Level Water-Quality Condition ---
  // Suboptimal DO
  if (reading.doMgL < species.doWarning) {
    const item = ins.warnDO(reading.doMgL, speciesLabel);
    return {
      condition: 'Warning',
      title: item.title,
      message: item.message,
      action: item.action,
      pose: 'thinking',
      priority: 5,
      freshnessText: freshnessStr,
    };
  }

  // Suboptimal pH (Only warn if outside safe range, e.g. < 6.5 or > 9.0; pH 7.0 is safe & neutral)
  if (reading.ph < species.phSuboptimalLow || reading.ph > species.phSuboptimalHigh) {
    const isLow = reading.ph < species.phSuboptimalLow;
    const item = isLow ? ins.warnPhLow(reading.ph, speciesLabel) : ins.warnPhHigh(reading.ph, speciesLabel);
    return {
      condition: 'Warning',
      title: item.title,
      message: item.message,
      action: item.action,
      pose: 'thinking',
      priority: 5,
      freshnessText: freshnessStr,
    };
  }

  // Suboptimal Ammonia (Use toxic un-ionized NH3 fraction, consistent with dashboard gauges)
  if (toxicNh3 !== null && toxicNh3 > species.nh3Warning) {
    const item = ins.warnAmmonia(toxicNh3, speciesLabel);
    return {
      condition: 'Warning',
      title: item.title,
      message: item.message,
      action: item.action,
      pose: 'thinking',
      priority: 5,
      freshnessText: freshnessStr,
    };
  }

  // --- Level 6: Normal Monitoring Status ---
  const item = ins.good(reading.doMgL, reading.ph, reading.ammoniaMgL, speciesLabel);
  return {
    condition: 'Good',
    title: item.title,
    message: item.message,
    action: item.action,
    pose: 'happy',
    priority: 6,
    freshnessText: freshnessStr,
    isStale: false,
  };
}

export function calculateToxicNh3(tan: number, ph: number, tempC: number): number {
  if (isNaN(tan) || isNaN(ph) || isNaN(tempC)) return 0;
  const pKa = 0.09018 + 2729.92 / (tempC + 273.15);
  return tan * (1 / (Math.pow(10, pKa - ph) + 1));
}

export type QualityLevel = 'GOOD' | 'WARNING' | 'CRITICAL' | 'UNKNOWN';

export interface ParameterEvaluation {
  param: 'DO' | 'PH' | 'AMMONIA';
  name: string;
  value: number | null;          // For AMMONIA: free toxic NH3 fraction (used for status evaluation)
  displayValue: string;          // For AMMONIA: free toxic NH3 formatted string
  rawTanValue?: number | null;   // For AMMONIA: raw TAN value from sensor (mg/L) — matches serial monitor
  displayTanValue?: string;      // For AMMONIA: TAN formatted for gauge display
  unit: string;
  level: QualityLevel;
  statusType: 'good' | 'warning' | 'critical' | 'neutral';
  badgeLabel: string;
  badgeColor: string;
  badgeBg: string;
  isDangerous: boolean;
  explanation: string;
}

export interface PondStatusEvaluation {
  overallLevel: QualityLevel;
  overallTitle?: string;
  overallRisk?: QualityLevel;
  summaryReason?: string;
  statusText: string;
  statusColor: string;
  statusBg: string;
  isStale: boolean;
  freshnessText: string;
  hasDevice: boolean;
  hasReading: boolean;
  attentionReason?: string;
  parameters: {
    ph: ParameterEvaluation;
    do: ParameterEvaluation;
    ammonia: ParameterEvaluation;
  };
}

export interface EmergencyProtocol {
  hasEmergency: boolean;
  highestSeverity: 'CRITICAL' | 'WARNING' | 'NONE';
  title: string;
  dangerSummary: string;
  hazardReason: string;
  dangerousSensor: string;
  speciesName: string;
  immediateSteps: string[];
  postActionChecks: string[];
  criticalWarnings: string[];
  expertContactGuidance: string;
}

export function evaluatePondStatus(input: {
  pond?: PondProfile | null;
  reading?: WaterReading | null;
  language?: AppLanguage;
  now?: Date;
}): PondStatusEvaluation {
  const { pond, reading } = input;
  const now = input.now || new Date();
  const lang = input.language || 'en';
  const hasDevice = Boolean(pond?.deviceId);
  const hasReading = Boolean(reading);

  const species = getSpeciesThreshold(pond?.species || pond?.primarySpecies);
  const speciesLabel = pond?.species || pond?.primarySpecies || 'Tilapia';

  // Check Reading Timestamp & Freshness
  let isStale = false;
  let freshnessStr = lang === 'tl' ? 'Walang datos' : 'No data';
  if (reading?.timestamp) {
    const readingDate = new Date(reading.timestamp);
    const diffMinutes = Math.floor((now.getTime() - readingDate.getTime()) / (1000 * 60));
    isStale = diffMinutes > 20;
    freshnessStr = diffMinutes < 2
      ? (lang === 'tl' ? 'Kagaya lang' : 'Just now')
      : (lang === 'tl' ? `${diffMinutes}m nakalipas` : `${diffMinutes}m ago`);
  }

  // Parameter 1: pH
  let phLevel: QualityLevel = 'UNKNOWN';
  let phBadge = '--';
  let phColor = Colors.textMuted;
  let phBg = '#F1F5F9';
  let phDangerous = false;
  let phExpl = '';
  const phVal = hasReading && typeof reading?.ph === 'number' && !isNaN(reading.ph) ? reading.ph : null;

  if (phVal !== null && !isStale) {
    if (phVal < species.phCritLow || phVal > species.phCritHigh) {
      phLevel = 'CRITICAL';
      phBadge = phVal < species.phCritLow ? (lang === 'tl' ? 'Masyadong Maasim' : 'Critically Acidic') : (lang === 'tl' ? 'Masyadong Alkaline' : 'Critically Alkaline');
      phColor = Colors.critical;
      phBg = Colors.criticalBg;
      phDangerous = true;
      phExpl = phVal < species.phCritLow
        ? (lang === 'tl' ? `Napakababa ng pH (${phVal.toFixed(2)}). Masyadong maasim para sa ${speciesLabel}.` : `Critically low pH (${phVal.toFixed(2)}). Lethal acidosis for ${speciesLabel}.`)
        : (lang === 'tl' ? `Napakataas ng pH (${phVal.toFixed(2)}). Masyadong alkaline para sa ${speciesLabel}.` : `Critically high pH (${phVal.toFixed(2)}). Lethal alkalinity for ${speciesLabel}.`);
    } else if (phVal < species.phSuboptimalLow || phVal > species.phSuboptimalHigh) {
      phLevel = 'WARNING';
      phBadge = phVal < species.phSuboptimalLow ? (lang === 'tl' ? 'Medyo Maasim' : 'Mildly Acidic') : (lang === 'tl' ? 'Medyo Alkaline' : 'Mildly Alkaline');
      phColor = Colors.warning;
      phBg = Colors.warningBg;
      phExpl = phVal < species.phSuboptimalLow
        ? (lang === 'tl' ? `Medyo maasim ang tubig (pH ${phVal.toFixed(2)}). Maglagay ng kaunting apog (lime).` : `Water is mildly acidic (pH ${phVal.toFixed(2)}). Consider light liming.`)
        : (lang === 'tl' ? `Medyo alkaline ang tubig (pH ${phVal.toFixed(2)}). Bantayan ang algae sa gabi.` : `Water is mildly alkaline (pH ${phVal.toFixed(2)}). Monitor afternoon algae.`);
    } else {
      phLevel = 'GOOD';
      // pH between 6.8 and 7.6 is pure neutral / optimal
      const isNeutral = phVal >= 6.8 && phVal <= 7.5;
      phBadge = isNeutral
        ? (lang === 'tl' ? 'Neutral' : 'Optimal')
        : (lang === 'tl' ? 'Normal' : 'Normal');
      phColor = Colors.good;
      phBg = Colors.goodBg;
      phExpl = isNeutral
        ? (lang === 'tl' ? 'Perpekto at neutral ang tubig (pH 7). Napakalusog para sa isda.' : 'Water is neutral & balanced (~7.0 pH). Optimal for fish growth.')
        : (lang === 'tl' ? 'Ligtas at maganda ang pH ng tubig.' : 'pH is balanced and within safe limits.');
    }
  }

  // Parameter 2: DO (Dissolved Oxygen)
  let doLevel: QualityLevel = 'UNKNOWN';
  let doBadge = '--';
  let doColor = Colors.textMuted;
  let doBg = '#F1F5F9';
  let doDangerous = false;
  let doExpl = '';
  const doVal = hasReading && typeof reading?.doMgL === 'number' && !isNaN(reading.doMgL) ? reading.doMgL : null;

  if (doVal !== null && !isStale) {
    if (doVal < species.doCritHypoxia) {
      doLevel = 'CRITICAL';
      doBadge = lang === 'tl' ? 'Mababang DO' : 'Critical';
      doColor = Colors.critical;
      doBg = Colors.criticalBg;
      doDangerous = true;
      doExpl = lang === 'tl'
        ? `Napakababa ng oxygen (${doVal.toFixed(1)} mg/L). Maaaring mabulunan ang ${speciesLabel}.`
        : `Critical hypoxia (${doVal.toFixed(1)} mg/L). Suffocation risk for ${speciesLabel}.`;
    } else if (doVal < species.doWarning) {
      doLevel = 'WARNING';
      doBadge = lang === 'tl' ? 'Mababa' : 'Low';
      doColor = Colors.warning;
      doBg = Colors.warningBg;
      doExpl = lang === 'tl'
        ? `Bumaba ang oxygen (${doVal.toFixed(1)} mg/L) sa ilalim ng optimal para sa ${speciesLabel}.`
        : `Dissolved oxygen (${doVal.toFixed(1)} mg/L) is below optimal for ${speciesLabel}.`;
    } else {
      doLevel = 'GOOD';
      doBadge = lang === 'tl' ? 'Maganda' : 'Optimal';
      doColor = Colors.good;
      doBg = Colors.goodBg;
      doExpl = lang === 'tl' ? 'Sapat at ligtas ang oxygen para sa isda.' : 'Dissolved oxygen is optimal and healthy.';
    }
  }

  // Parameter 3: Ammonia (NH3)
  let nh3Level: QualityLevel = 'UNKNOWN';
  let nh3Badge = '--';
  let nh3Color = Colors.textMuted;
  let nh3Bg = '#F1F5F9';
  let nh3Dangerous = false;
  let nh3Expl = '';
  const rawAmmonia = hasReading && typeof reading?.ammoniaMgL === 'number' && !isNaN(reading.ammoniaMgL) ? reading.ammoniaMgL : null;
  const nh3Val = rawAmmonia !== null
    ? (reading?.ammoniaType === 'NH3' ? rawAmmonia : calculateToxicNh3(rawAmmonia, phVal || 7.2, reading?.waterTempC || 28))
    : null;

  if (nh3Val !== null && !isStale) {
    if (nh3Val > species.nh3Critical) {
      nh3Level = 'CRITICAL';
      nh3Badge = lang === 'tl' ? 'Lason' : 'Toxic';
      nh3Color = Colors.critical;
      nh3Bg = Colors.criticalBg;
      nh3Dangerous = true;
      nh3Expl = lang === 'tl'
        ? `Napakataas ng toxic ammonia (${nh3Val.toFixed(3)} mg/L). Nakalalason ito sa ${speciesLabel}.`
        : `Lethal toxic ammonia (${nh3Val.toFixed(3)} mg/L). Exceeds lethal limit for ${speciesLabel}.`;
    } else if (nh3Val > species.nh3Warning) {
      nh3Level = 'WARNING';
      nh3Badge = lang === 'tl' ? 'Tumataas' : 'Elevated';
      nh3Color = Colors.warning;
      nh3Bg = Colors.warningBg;
      nh3Expl = lang === 'tl'
        ? `Tumataas ang toxic ammonia (${nh3Val.toFixed(3)} mg/L) higit sa ligtas na antas para sa ${speciesLabel}.`
        : `Elevated toxic ammonia (${nh3Val.toFixed(3)} mg/L) above caution threshold for ${speciesLabel}.`;
    } else {
      nh3Level = 'GOOD';
      nh3Badge = lang === 'tl' ? 'Ligtas' : 'Safe';
      nh3Color = Colors.good;
      nh3Bg = Colors.goodBg;
      nh3Expl = lang === 'tl' ? 'Mababa at ligtas ang antas ng ammonia.' : 'Ammonia level is safe and healthy.';
    }
  }

  // Determine Overall Status
  let overallLevel: QualityLevel = 'GOOD';
  let statusText = lang === 'tl' ? 'Lahat ay Normal' : 'All Systems Normal';
  let statusColor = Colors.good;
  let statusBg = Colors.goodBg;
  let attentionReason: string | undefined = undefined;

  if (!hasDevice) {
    overallLevel = 'UNKNOWN';
    statusText = lang === 'tl' ? 'Walang Sensor' : 'No Sensor Connected';
    statusColor = Colors.primary;
    statusBg = Colors.primaryLight;
    attentionReason = lang === 'tl' ? 'Mag-link ng sensor device para sa live telemetry' : 'Link a sensor device to start live telemetry';
  } else if (!hasReading) {
    overallLevel = 'UNKNOWN';
    statusText = lang === 'tl' ? 'Naghihintay ng Sensor...' : 'Waiting for Sensor...';
    statusColor = Colors.primary;
    statusBg = Colors.primaryLight;
    attentionReason = lang === 'tl' ? 'Naghihintay sa unang pagbabasa mula sa sensor' : 'Waiting for first reading packet from probe';
  } else if (isStale) {
    overallLevel = 'UNKNOWN';
    statusText = lang === 'tl' ? 'Walang Bagong Datos' : 'No Recent Data';
    statusColor = Colors.warning;
    statusBg = Colors.warningBg;
    attentionReason = lang === 'tl' ? `Huling naitala ${freshnessStr}` : `Last measurement recorded ${freshnessStr}`;
  } else if (doLevel === 'CRITICAL' || phLevel === 'CRITICAL' || nh3Level === 'CRITICAL') {
    overallLevel = 'CRITICAL';
    statusText = lang === 'tl' ? 'Mapanganib na Sitwasyon' : 'Critical Hazard';
    statusColor = Colors.critical;
    statusBg = Colors.criticalBg;
    const reasons = [];
    if (doLevel === 'CRITICAL') reasons.push(lang === 'tl' ? `Mababang DO (${doVal?.toFixed(1)} mg/L)` : `Critically Low DO (${doVal?.toFixed(1)} mg/L)`);
    if (phLevel === 'CRITICAL') reasons.push(lang === 'tl' ? `Mapanganib na pH (${phVal?.toFixed(2)})` : `Hazardous pH (${phVal?.toFixed(2)})`);
    if (nh3Level === 'CRITICAL') reasons.push(lang === 'tl' ? `Mataas na Ammonia (${nh3Val?.toFixed(2)} mg/L)` : `Toxic Ammonia (${nh3Val?.toFixed(2)} mg/L)`);
    attentionReason = reasons.join(' • ');
  } else if (doLevel === 'WARNING' || phLevel === 'WARNING' || nh3Level === 'WARNING') {
    overallLevel = 'WARNING';
    statusText = lang === 'tl' ? 'Kailangan ng Pansin' : 'Attention Needed';
    statusColor = Colors.warning;
    statusBg = Colors.warningBg;
    const reasons = [];
    if (doLevel === 'WARNING') reasons.push(lang === 'tl' ? `Mababang DO (${doVal?.toFixed(1)} mg/L)` : `Low DO (${doVal?.toFixed(1)} mg/L)`);
    if (phLevel === 'WARNING') reasons.push(lang === 'tl' ? `pH (${phVal?.toFixed(2)})` : `Suboptimal pH (${phVal?.toFixed(2)})`);
    if (nh3Level === 'WARNING') reasons.push(lang === 'tl' ? `Ammonia (${nh3Val?.toFixed(2)} mg/L)` : `Elevated Ammonia (${nh3Val?.toFixed(2)} mg/L)`);
    attentionReason = reasons.join(' • ');
  }

  return {
    overallLevel,
    overallTitle: statusText,
    overallRisk: overallLevel,
    summaryReason: attentionReason,
    statusText,
    statusColor,
    statusBg,
    isStale,
    freshnessText: freshnessStr,
    hasDevice,
    hasReading,
    attentionReason,
    parameters: {
      ph: {
        param: 'PH',
        name: 'pH Level',
        value: phVal,
        displayValue: phVal !== null ? phVal.toFixed(1) : '--',
        unit: '',
        level: phLevel,
        statusType: phLevel === 'GOOD' ? 'good' : phLevel === 'WARNING' ? 'warning' : phLevel === 'CRITICAL' ? 'critical' : 'neutral',
        badgeLabel: phBadge,
        badgeColor: phColor,
        badgeBg: phBg,
        isDangerous: phDangerous,
        explanation: phExpl,
      },
      do: {
        param: 'DO',
        name: 'Dissolved O₂',
        value: doVal,
        displayValue: doVal !== null ? doVal.toFixed(1) : '--',
        unit: 'mg/L',
        level: doLevel,
        statusType: doLevel === 'GOOD' ? 'good' : doLevel === 'WARNING' ? 'warning' : doLevel === 'CRITICAL' ? 'critical' : 'neutral',
        badgeLabel: doBadge,
        badgeColor: doColor,
        badgeBg: doBg,
        isDangerous: doDangerous,
        explanation: doExpl,
      },
      ammonia: {
        param: 'AMMONIA',
        name: 'Ammonia (TAN)',
        value: nh3Val,             // free toxic NH3 — used for level/badge evaluation
        displayValue: nh3Val !== null ? nh3Val.toFixed(3) : '--',
        rawTanValue: rawAmmonia,   // raw TAN from sensor — shown in gauge
        displayTanValue: rawAmmonia !== null ? rawAmmonia.toFixed(3) : '--',
        unit: 'mg/L',
        level: nh3Level,
        statusType: nh3Level === 'GOOD' ? 'good' : nh3Level === 'WARNING' ? 'warning' : nh3Level === 'CRITICAL' ? 'critical' : 'neutral',
        badgeLabel: nh3Badge,
        badgeColor: nh3Color,
        badgeBg: nh3Bg,
        isDangerous: nh3Dangerous,
        explanation: nh3Expl,
      },
    },
  };
}

export function getEmergencyProtocol(input: {
  pond?: PondProfile | null;
  reading?: WaterReading | null;
  language?: AppLanguage;
  now?: Date;
}): EmergencyProtocol | null {
  const status = evaluatePondStatus(input);
  const lang = input.language || 'en';
  const { pond, reading } = input;
  const species = getSpeciesThreshold(pond?.species || pond?.primarySpecies);
  const speciesLabel = pond?.species || pond?.primarySpecies || 'Tilapia';

  if (status.overallLevel !== 'CRITICAL' && status.overallLevel !== 'WARNING') {
    return null;
  }

  const isDoCrit = status.parameters.do.level === 'CRITICAL';
  const isDoWarn = status.parameters.do.level === 'WARNING';
  const isPhCrit = status.parameters.ph.level === 'CRITICAL';
  const isPhWarn = status.parameters.ph.level === 'WARNING';
  const isNh3Crit = status.parameters.ammonia.level === 'CRITICAL';
  const isNh3Warn = status.parameters.ammonia.level === 'WARNING';

  const isCritical = isDoCrit || isPhCrit || isNh3Crit;

  let dangerousSensor = 'DO';
  let title = '';
  let dangerSummary = '';
  let hazardReason = '';
  let immediateSteps: string[] = [];
  let postActionChecks: string[] = [];
  let criticalWarnings: string[] = [];
  let expertContactGuidance = '';

  if (isDoCrit || (!isPhCrit && !isNh3Crit && isDoWarn)) {
    dangerousSensor = 'Dissolved Oxygen (DO)';
    const doVal = status.parameters.do.displayValue;
    if (lang === 'tl') {
      title = isDoCrit ? 'EMERGENCY: Napakababa ng Oxygen sa Tubig!' : 'BABALA: Mababa ang Dissolved Oxygen!';
      dangerSummary = `Ang Dissolved Oxygen ay nasa ${doVal} mg/L, mas mababa sa ligtas na antas (${species.doCritHypoxia} mg/L) para sa ${speciesLabel}.`;
      hazardReason = `Ang oxygen ay kailangan ng isda upang makahinga. Kapag bumagsak ito, ang ${speciesLabel} ay hindi makakakuha ng sapat na hangin sa kanilang hasang, na magdudulot ng pagkabulunan at malawakang pagkamatay sa loob ng ilang oras.`;
      immediateSteps = [
        '1. Buksan agad ang lahat ng aerator at paddlewheel nang walang pagkaantala.',
        '2. Kung may tubig o bomba, magbomba ng malinis na tubig upang lumikha ng mga splash para pumasok ang hangin.',
        '3. Itigil muna ang pagpapakain ngayon — ang pagkain ay kumukonsumo ng oxygen sa pagtunaw.',
        '4. Siguraduhing gumagana ang bawat aerator sa buong gabi at bago sumikat ang araw.'
      ];
      postActionChecks = [
        'Suriin muli ang dissolved oxygen pagkalipas ng 30 minuto at 2 oras.',
        'Tingnan kung ang mga isda ay lumulutang sa ibabaw ng tubig at humihingal (piping).'
      ];
      criticalWarnings = [
        'HUWAG magpakain ng isda habang mababa ang oxygen.',
        'HUWAG maglagay ng kemikal o pataba sa tubig sa oras ng hypoxia.',
        'HUWAG magbawas ng malaking bulto ng tubig nang biglaan.'
      ];
      expertContactGuidance = 'Kung ang oxygen ay manatiling mababa pagkatapos ng 2 oras na tuloy-tuloy na aeration, makipag-ugnayan agad sa iyong lokal na BFAR extension officer o Municipal Agriculturist Office.';
    } else {
      title = isDoCrit ? 'EMERGENCY: Critical Hypoxia Detected!' : 'WARNING: Low Dissolved Oxygen Level!';
      dangerSummary = `Dissolved Oxygen has reached ${doVal} mg/L, breaching safe survival thresholds (${species.doCritHypoxia} mg/L) for ${speciesLabel}.`;
      hazardReason = `Dissolved oxygen is essential for aquatic respiration. Below critical levels, ${speciesLabel} cannot extract enough oxygen through their gills, causing severe respiratory distress and mass mortality within hours.`;
      immediateSteps = [
        '1. Turn on all emergency aerators, paddlewheels, and aspirators immediately.',
        '2. Pump in clean, oxygenated surface water or create mechanical surface agitation/splashing.',
        '3. Cease all feeding immediately — digestion significantly increases biological oxygen demand.',
        '4. Ensure aerators run continuously throughout the night and early morning hours.'
      ];
      postActionChecks = [
        'Retest dissolved oxygen reading after 30 minutes and again after 2 hours.',
        'Observe fish behavior: watch for surface gasping (piping) or clustering around aeration hubs.'
      ];
      criticalWarnings = [
        'DO NOT feed the fish while dissolved oxygen is below safe thresholds.',
        'DO NOT apply organic fertilizers or chemical treatments during hypoxia.',
        'DO NOT perform an abrupt 100% water dump which causes lethal osmotic/temperature shock.'
      ];
      expertContactGuidance = 'If dissolved oxygen does not recover above safe threshold within 2 hours of maximum aeration, contact your local BFAR technician or Municipal Agriculture Office immediately.';
    }
  } else if (isNh3Crit || isNh3Warn) {
    dangerousSensor = 'Ammonia (NH₃)';
    const nh3Val = status.parameters.ammonia.displayValue;
    if (lang === 'tl') {
      title = isNh3Crit ? 'EMERGENCY: Nakalalasong Ammonia sa Tubig!' : 'BABALA: Tumataas ang Ammonia!';
      dangerSummary = `Ang toxic ammonia ay nasa ${nh3Val} mg/L, lumagpas sa ligtas na limit (${species.nh3Critical} mg/L) para sa ${speciesLabel}.`;
      hazardReason = `Ang un-ionized ammonia ay direktang nakalalason sa hasang at dugo ng ${speciesLabel}. Nagdudulot ito ng pagkasira ng internal organs at mabilis na pagkamatay ng isda.`;
      immediateSteps = [
        '1. Itigil agad ang pagpapakain ngayon — ang labis na pagkain at dumi ang pangunahing sanhi ng ammonia.',
        '2. Palakasin ang aeration upang matulungang maalis ang mga gas at suportahan ang kapaki-pakinabang na bacteria.',
        '3. Magpalit ng 15% hanggang 20% ng tubig gamit ang malinis at sariwang tubig kung mayroon.',
        '4. Tanggalin ang mga patay na isda o nabubulok na bagay sa ilalim ng pisig.'
      ];
      postActionChecks = [
        'Suriin muli ang antas ng ammonia pagkalipas ng 2 oras pagkatapos magpalit ng tubig.',
        'Bantayan ang pH at temperatura ng tubig dahil ang mataas na pH ay nagpapataas ng lason ng ammonia.'
      ];
      criticalWarnings = [
        'HUWAG magpakain hangga\'t hindi bumababa ang antas ng ammonia sa ligtas na hanay.',
        'HUWAG gumamit ng hindi subok na kemikal pampaalis ng ammonia nang walang gabay ng eksperto.'
      ];
      expertContactGuidance = 'Kung mananatiling mataas ang ammonia, sumangguni sa lokal na fisheries technician o BFAR para sa pagsusuri ng biofilter at kalidad ng tubig.';
    } else {
      title = isNh3Crit ? 'EMERGENCY: Lethal Toxic Ammonia Level!' : 'WARNING: Elevated Toxic Ammonia!';
      dangerSummary = `Toxic un-ionized ammonia is at ${nh3Val} mg/L, exceeding the toxicity limit (${species.nh3Critical} mg/L) for ${speciesLabel}.`;
      hazardReason = `Un-ionized ammonia passes freely through gill membranes, damaging gill tissues, causing blood acidosis, and destroying vital organs in ${speciesLabel}.`;
      immediateSteps = [
        '1. Stop all feeding immediately — uneaten feed and excretion are the primary sources of ammonia.',
        '2. Increase aeration to maximum to strip toxic gases and oxygenate beneficial nitrifying bacteria.',
        '3. Perform a 15% to 20% partial water exchange using clean, seasoned water.',
        '4. Siphon or remove dead fish and decomposing bottom waste immediately.'
      ];
      postActionChecks = [
        'Retest ammonia level 2 hours after water exchange and aeration.',
        'Track pH carefully, as higher pH exponentially increases ammonia toxicity.'
      ];
      criticalWarnings = [
        'DO NOT add fish feed until ammonia drops back into the safe zone.',
        'DO NOT perform sudden massive water exchanges that cause osmotic collapse.'
      ];
      expertContactGuidance = 'If ammonia remains dangerous despite water exchange and feeding cessation, contact your municipal agriculturist or BFAR extension office for biosecurity support.';
    }
  } else {
    dangerousSensor = 'pH Level';
    const phVal = status.parameters.ph.displayValue;
    const isAcidic = (reading?.ph || 7.0) < species.phSuboptimalLow;
    if (lang === 'tl') {
      title = isPhCrit ? 'EMERGENCY: Mapanganib na pH sa Tubig!' : 'BABALA: Hindi Normal ang pH!';
      dangerSummary = `Ang pH ay nasa ${phVal}, ${isAcidic ? 'masyadong maasim (acidic)' : 'masyadong alkaline'} para sa ${speciesLabel}.`;
      hazardReason = isAcidic
        ? `Ang sobrang asim ng tubig ay sumisira sa mucous coating at hasang ng ${speciesLabel}, na humahantong sa pagkaputla at kamatayan.`
        : `Ang mataas na pH ay nakapipinsala sa hasang at nagpapataas ng toxicity ng ammonia sa tubig para sa ${speciesLabel}.`;
      immediateSteps = isAcidic ? [
        '1. I-verify ang pagbasa gamit ang manual test kit o i-check ang sensor probe.',
        '2. Maglagay ng agricultural lime (apog / CaCO3) nang paunti-unti at tunawin sa tubig bago ikalat sa gilid ng pisig.',
        '3. Suriin ang pinagmumulan ng tubig kung may daloy ng acidic na tubig-ulan mula sa lupa.',
        '4. Panatilihing bukas ang aerator para maihalo ang tubig nang maayos.'
      ] : [
        '1. Itigil agad ang anumang paglalagay ng apog, abono, o pataba sa pisig.',
        '2. Magdagdag ng sariwa at neutral na tubig kung may ligtas na pinagkukunan.',
        '3. Bantayan ang lumot at algae — ang makapal na algae ay nagpapataas ng pH sa hapon dahil sa photosynthesis.',
        '4. Dagdagan ang sirkulasyon ng tubig gamit ang aerator.'
      ];
      postActionChecks = [
        'Suriin ang pH bawat 1 oras pagkatapos maglagay ng pampatama.',
        'Tiyaking hindi tataas o bababa ang pH nang higit sa 0.5 unit sa loob ng isang araw.'
      ];
      criticalWarnings = [
        'HUWAG magbuhos ng unslaked quicklime (CaO) nang maramihan — papatayin nito ang isda dahil sa biglaang pH shock.',
        'HUWAG magbuhos ng asido o matatapang na kemikal sa pisig.'
      ];
      expertContactGuidance = 'Kumonsulta sa BFAR o lokal na aquaculture officer kung ang pH ay hindi maging stable pagkatapos ng ligtas na pag-aayos.';
    } else {
      title = isPhCrit ? 'EMERGENCY: Dangerous pH Imbalance!' : 'WARNING: Suboptimal pH Level!';
      dangerSummary = `Measured pH is ${phVal}, ${isAcidic ? 'critically acidic' : 'critically alkaline'} for ${speciesLabel}.`;
      hazardReason = isAcidic
        ? `Extreme acidity damages protective gill mucous and cellular ion channels in ${speciesLabel}, leading to suffocation and death.`
        : `Extreme alkalinity burns gill membranes and multiplies the toxic potency of un-ionized ammonia for ${speciesLabel}.`;
      immediateSteps = isAcidic ? [
        '1. Verify the reading with a secondary test kit or clean buffer sample.',
        '2. Apply agricultural limestone (apog / calcium carbonate) in small, dissolved batches around the perimeter.',
        '3. Inspect runoff inlet channels for acidic rainwater seepage from surrounding soil.',
        '4. Run aerators to evenly distribute buffering alkalinity.'
      ] : [
        '1. Halt all liming and fertilizer applications immediately.',
        '2. Dilute with safe, neutral-pH freshwater if available.',
        '3. Manage dense algal blooms which drive extreme afternoon pH spikes through photosynthesis.',
        '4. Increase water circulation to blend stratification layers.'
      ];
      postActionChecks = [
        'Retest pH every hour following corrective buffer application.',
        'Ensure pH does not change by more than 0.5 units within a single 24-hour cycle to avoid shock.'
      ];
      criticalWarnings = [
        'DO NOT dump raw unslaked quicklime (CaO) in bulk — sudden pH shock is fatal to fish.',
        'DO NOT add strong industrial acids or unbuffered chemicals directly to pond water.'
      ];
      expertContactGuidance = 'If water pH remains outside safe biological limits after gradual buffering, contact your local BFAR extension technician or municipal agriculturist.';
    }
  }

  return {
    hasEmergency: true,
    highestSeverity: isCritical ? 'CRITICAL' : 'WARNING',
    title,
    dangerSummary,
    hazardReason,
    dangerousSensor,
    speciesName: speciesLabel,
    immediateSteps,
    postActionChecks,
    criticalWarnings,
    expertContactGuidance,
  };
}
