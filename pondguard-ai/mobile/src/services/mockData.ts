import { PondProfile, DeviceInfo, WaterReading, PondForecastData, PondAlert, SyncTelemetry } from '../types';

// Mock collections - empty defaults so app uses real API data from Raspberry Pi
export const MOCK_PONDS: PondProfile[] = [];
export const MOCK_DEVICES: DeviceInfo[] = [];

export function generateMockReadings(_count = 24): WaterReading[] {
  return [];
}

export const MOCK_FORECASTS: PondForecastData = {
  pondId: '',
  species: 'Tilapia',
  horizonHours: 24,
  generatedAt: new Date().toISOString(),
  overallRiskLevel: 'NORMAL',
  hypoxiaRiskHoursCount: 0,
  predictions: []
};

export const MOCK_ALERTS: PondAlert[] = [];

export const MOCK_SYNC_TELEMETRY: SyncTelemetry = {
  pendingRecordsCount: 0,
  wanStatus: 'CONNECTED',
  sqliteMode: 'WAL'
};
