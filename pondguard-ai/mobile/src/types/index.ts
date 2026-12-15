export type SpeciesType = 'Tilapia' | 'Catfish' | 'Milkfish' | 'Carp' | 'Crayfish' | 'Freshwater Shrimp' | 'Custom' | string;
export type PondType = 'earthen' | 'concrete' | 'lined' | 'tank' | 'other';
export type WaterSource = 'groundwater' | 'river' | 'rain' | 'municipal';
export type ProductionStage = 'fingerling' | 'juvenile' | 'growout' | 'broodstock';
export type DeviceStatus = 'ONLINE' | 'OFFLINE' | 'AWAITING_SETUP' | 'ATTENTION';
export type SeverityLevel = 'NORMAL' | 'WARNING' | 'CRITICAL';
export type SyncStatusType = 'PENDING' | 'SYNCED' | 'CONFLICT';

export interface UserProfile {
  id: string;
  username: string;
  fullName: string;
  role: 'farmer' | 'technician' | 'researcher' | 'admin';
  farmRegion?: string;
}

export interface SpeciesReferenceProfile {
  species_id: string;
  common_name: string;
  scientific_name?: string;
  category: string;
  reference_source?: string;
  do_crit_hypoxia: number;
  do_warning: number;
  do_optimal_min: number;
  ph_crit_low: number;
  ph_suboptimal_low: number;
  ph_optimal_min: number;
  ph_optimal_max: number;
  ph_suboptimal_high: number;
  ph_crit_high: number;
  nh3_warning: number;
  nh3_critical: number;
  temp_min_tolerated: number;
  temp_optimal_min: number;
  temp_optimal_max: number;
  temp_max_tolerated: number;
  is_system_verified: number;
}

export interface SensorMetadata {
  sensorId: string;
  deviceId: string;
  parameterType: 'DO' | 'PH' | 'AMMONIA' | 'TEMP' | 'BATTERY' | 'SOLAR';
  model: string;
  unit: string;
  validMin: number;
  validMax: number;
  status: 'HEALTHY' | 'UNCALIBRATED' | 'FAULT' | 'DISCONNECTED';
  lastCalibratedAt?: string;
  samplingIntervalSeconds: number;
}

export interface DeviceInfo {
  deviceId: string;
  deviceName?: string;
  hardwareVersion: string;
  firmwareVersion: string;
  claimStatus: 'UNCLAIMED' | 'CLAIMED' | 'REVOKED';
  claimedAt?: string;
  lastSeenAt?: string;
  ipAddress?: string;
  macAddress?: string;
  batteryVoltageV?: number;
  solarCurrentMa?: number;
  status: DeviceStatus;
  sensors?: SensorMetadata[];
  assignedPondId?: string;
  batteryLevel?: number;
  signalStrength?: string;
}

export interface AerationScheduleItem {
  start: string; // e.g. "22:00"
  end: string;   // e.g. "06:00"
  hp: number;
}

export interface FeedingScheduleItem {
  time: string; // e.g. "08:00"
  amountKg: number;
}

export interface PondProfile {
  pondId: string;
  name: string;
  species: SpeciesType;
  primarySpecies?: string;
  speciesList?: string[];
  isPolyculture?: boolean;
  speciesCustomName?: string;
  pondType: PondType;
  waterSource: WaterSource;
  surfaceAreaSqm: number;
  depthMeters: number;
  fishCount: number;
  productionStage: ProductionStage;
  stockingDensity?: number;
  aerationSchedule?: AerationScheduleItem[];
  feedingSchedule?: FeedingScheduleItem[];
  waterExchangeIntervalDays?: number;
  region?: string;
  deviceId?: string;
  createdAt: string;
  updatedAt: string;
  syncStatus?: SyncStatusType;
}

export interface WaterReading {
  readingId: string;
  pondId: string;
  deviceId: string;
  timestamp: string;
  doMgL: number;
  ph: number;
  ammoniaMgL: number;
  ammoniaType: 'TAN' | 'NH3';
  waterTempC: number;
  batteryVoltageV: number;
  solarCurrentMa: number;
  isSimulated: boolean;
  syncStatus?: SyncStatusType;
}

export interface HourlyPrediction {
  timestamp?: string;
  forecast_timestamp?: string;
  hoursAhead?: number;
  hours_ahead?: number;
  predictedDo?: number;
  predicted_do?: number;
  doMgL?: number;
  do_mg_l?: number;
  predictedPh?: number;
  predicted_ph?: number;
  ph?: number;
  predictedAmmonia?: number;
  predicted_ammonia?: number;
  ammoniaMgL?: number;
  ammonia_mg_l?: number;
  confidenceLower?: number;
  confidenceUpper?: number;
  riskLevel?: SeverityLevel;
  risk_level?: SeverityLevel;
  riskReason?: string;
  risk_reason?: string;
  projectedRisk?: SeverityLevel;
  predicted_toxic_nh3?: number;
  predictedToxicNh3?: number;
  confidence_interval?: {
    do_p10?: number;
    do_p90?: number;
    ph_p10?: number;
    ph_p90?: number;
    ammonia_p10?: number;
    ammonia_p90?: number;
  };
}

export interface PondForecastData {
  pondId?: string;
  pond_id?: string;
  species?: string;
  speciesList?: string[];
  isPolyculture?: boolean;
  isSpeciesVerified?: boolean;
  speciesReferenceSource?: string;
  horizonHours?: number;
  horizon_hours?: number;
  generatedAt?: string;
  generated_at?: string;
  expiresAt?: string;
  expires_at?: string;
  isReliable?: boolean;
  is_reliable?: boolean;
  unreliableReason?: string;
  unreliable_reason?: string;
  cached?: boolean;
  currentReading?: {
    do_mg_l?: number | null;
    ph?: number | null;
    ammonia_mg_l?: number | null;
    timestamp?: string | null;
  };
  overallRiskLevel?: SeverityLevel;
  overall_risk_level?: SeverityLevel;
  hypoxiaRiskHoursCount?: number;
  disclosure?: string;
  modelName?: string;
  model_name?: string;
  modelVersion?: string;
  model_version?: string;
  validationMetrics?: any;
  speciesThresholds?: any;
  species_thresholds?: any;
  confidence_label?: string;
  confidenceLabel?: string;
  confidence_explanation?: string;
  confidenceExplanation?: string;
  calculation_source?: string;
  calculationSource?: string;
  farmer_summary?: string;
  farmerSummary?: string;
  farmer_advice?: {
    summary?: string;
    aeration?: string;
    feeding?: string;
    water_treatment?: string;
  };
  farmerAdvice?: {
    summary?: string;
    aeration?: string;
    feeding?: string;
    water_treatment?: string;
  };
  coverage_metrics?: any;
  multi_horizon_metrics?: any;
  water_quality_score?: number;
  waterQualityScore?: number;
  water_quality_grade?: string;
  waterQualityGrade?: string;
  predictions: HourlyPrediction[];
}

export interface PondAlert {
  alertId?: string;
  id?: string;
  pondId: string;
  pondName?: string;
  species?: string;
  deviceId?: string;
  alertType?: string;
  triggerReason?: string;
  severity: SeverityLevel;
  parameter: 'DO' | 'PH' | 'AMMONIA' | 'TEMP' | 'BATTERY' | 'SOLAR';
  currentVal?: number;
  triggerValue?: number;
  thresholdValue?: number;
  scientificRationale?: string;
  recommendedAction: string;
  status: 'ACTIVE' | 'ACKNOWLEDGED' | 'RESOLVED';
  createdAt: string;
  acknowledgedAt?: string;
  resolvedAt?: string;
  syncStatus?: SyncStatusType;
}

export interface SyncTelemetry {
  pendingRecordsCount: number;
  pendingReadingsCount?: number;
  pendingAlertsCount?: number;
  pendingConfigsCount?: number;
  lastSuccessfulSync?: string;
  lastSyncTimestamp?: string;
  wanStatus?: 'CONNECTED' | 'DISCONNECTED';
  isWanAvailable?: boolean;
  isLocalServerConnected?: boolean;
  localServerIp?: string;
  conflictCount?: number;
  sqliteMode?: string;
}

export interface HistoricalParamSummary {
  avg: number | null;
  min: number | null;
  max: number | null;
  status: 'Good' | 'Warning' | 'Critical';
}

export interface HistoricalSummary {
  species: string;
  reading_count: number;
  overall_status: 'Good' | 'Warning' | 'Critical' | 'NO_DATA';
  ph: HistoricalParamSummary;
  do: HistoricalParamSummary;
  ammonia: HistoricalParamSummary;
}

export interface HistoricalDataResponse {
  status: string;
  has_data: boolean;
  pond_id: string;
  selected_date: string;
  period: 'day' | 'week' | 'month';
  start_date: string;
  end_date: string;
  count: number;
  summary: HistoricalSummary | null;
  readings: WaterReading[];
}
