import {
  evaluateAquaCondition,
  getSpeciesThreshold,
  SCIENTIFIC_SPECIES_THRESHOLDS,
} from '../conditionEvaluator';
import { PondProfile, WaterReading, DeviceInfo, PondForecastData } from '../../types';

function runTests() {
  console.log('--- RUNNING DETERMINISTIC AQUA CONDITION EVALUATOR TESTS ---\n');

  const basePond: PondProfile = {
    pondId: 'p-test-01',
    name: 'Tilapia Pond Alpha',
    species: 'Tilapia',
    primarySpecies: 'Tilapia',
    pondType: 'earthen',
    waterSource: 'groundwater',
    surfaceAreaSqm: 500,
    depthMeters: 1.5,
    fishCount: 2000,
    productionStage: 'growout',
    deviceId: 'DEV-ESP32-01',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const now = new Date('2026-10-26T12:00:00Z');

  const normalReading: WaterReading = {
    readingId: 'r-01',
    pondId: 'p-test-01',
    deviceId: 'DEV-ESP32-01',
    timestamp: '2026-10-26T11:58:00Z', // 2 minutes ago (fresh)
    doMgL: 5.8,
    ph: 7.5,
    ammoniaMgL: 0.02,
    ammoniaType: 'NH3',
    waterTempC: 28.0,
    batteryVoltageV: 12.4,
    solarCurrentMa: 850,
    isSimulated: false,
  };

  // 1. Normal readings
  const t1 = evaluateAquaCondition({ pond: basePond, reading: normalReading, now });
  console.log('Test 1 (Normal Readings):', t1.condition === 'Good' && t1.pose === 'happy' ? 'PASSED ✅' : 'FAILED ❌', t1.title);

  // 2. Critically low DO (< 3.0 mg/L for Tilapia)
  const lowDoReading = { ...normalReading, doMgL: 2.1 };
  const t2 = evaluateAquaCondition({ pond: basePond, reading: lowDoReading, now });
  console.log('Test 2 (Critically Low DO):', t2.condition === 'Critical' && t2.pose === 'alert' && t2.priority === 1 ? 'PASSED ✅' : 'FAILED ❌', t2.title);

  // 3. Abnormal pH (< 5.5 or > 9.8)
  const abnormalPhReading = { ...normalReading, ph: 4.8 };
  const t3 = evaluateAquaCondition({ pond: basePond, reading: abnormalPhReading, now });
  console.log('Test 3 (Abnormal pH Acidosis):', t3.condition === 'Critical' && t3.pose === 'alert' ? 'PASSED ✅' : 'FAILED ❌', t3.title);

  // 4. Elevated Ammonia (> 0.10 mg/L for Tilapia)
  const elevatedNh3Reading = { ...normalReading, ammoniaMgL: 0.18 };
  const t4 = evaluateAquaCondition({ pond: basePond, reading: elevatedNh3Reading, now });
  console.log('Test 4 (Elevated Ammonia):', t4.condition === 'Critical' && t4.pose === 'alert' ? 'PASSED ✅' : 'FAILED ❌', t4.title);

  // 5. Multiple simultaneous abnormal readings (DO 2.2 + pH 5.2 + NH3 0.20)
  const multiReading = { ...normalReading, doMgL: 2.2, ph: 5.2, ammoniaMgL: 0.20 };
  const t5 = evaluateAquaCondition({ pond: basePond, reading: multiReading, now });
  console.log('Test 5 (Multi Abnormal Readings - Critical Priority):', t5.condition === 'Critical' && t5.priority === 1 ? 'PASSED ✅' : 'FAILED ❌', t5.title);

  // 6. Missing or invalid sensor readings (DO = -5.0)
  const invalidReading = { ...normalReading, doMgL: -5.0 };
  const t6 = evaluateAquaCondition({ pond: basePond, reading: invalidReading, now });
  console.log('Test 6 (Invalid DO Reading):', t6.condition === 'Warning' && t6.priority === 3 ? 'PASSED ✅' : 'FAILED ❌', t6.title);

  // 7. Stale sensor readings (> 20 minutes)
  const staleReading = { ...normalReading, timestamp: '2026-10-26T11:20:00Z' }; // 40 minutes old
  const t7 = evaluateAquaCondition({ pond: basePond, reading: staleReading, now });
  console.log('Test 7 (Stale Sensor Readings):', t7.isStale && t7.priority === 4 ? 'PASSED ✅' : 'FAILED ❌', t7.title);

  // 8. Disconnected device
  const offlineDevice: DeviceInfo = {
    deviceId: 'DEV-ESP32-01',
    hardwareVersion: 'ESP32-V1.2',
    firmwareVersion: '1.0.4',
    claimStatus: 'CLAIMED',
    status: 'OFFLINE',
  };
  const t8 = evaluateAquaCondition({ pond: basePond, reading: normalReading, device: offlineDevice, now });
  console.log('Test 8 (Disconnected Device):', t8.condition === 'Warning' && t8.pose === 'thinking' ? 'PASSED ✅' : 'FAILED ❌', t8.title);

  // 9. Critical ML Forecast
  const highRiskForecast: PondForecastData = {
    pondId: 'p-test-01',
    species: 'Tilapia',
    horizonHours: 24,
    generatedAt: now.toISOString(),
    overallRiskLevel: 'CRITICAL',
    hypoxiaRiskHoursCount: 4,
    predictions: [
      {
        timestamp: '2026-10-26T18:00:00Z',
        hoursAhead: 6,
        predictedDo: 2.3, // Hypoxia!
        predictedPh: 7.2,
        predictedAmmonia: 0.02,
        confidenceLower: 1.8,
        confidenceUpper: 2.8,
        riskLevel: 'CRITICAL',
      },
    ],
  };
  const t9 = evaluateAquaCondition({ pond: basePond, reading: normalReading, forecast: highRiskForecast, now });
  console.log('Test 9 (High-Risk ML Forecast):', t9.condition === 'Critical' && t9.priority === 2 ? 'PASSED ✅' : 'FAILED ❌', t9.title);

  // 10. Pond without an assigned device
  const unassignedPond: PondProfile = { ...basePond, deviceId: undefined };
  const t10 = evaluateAquaCondition({ pond: unassignedPond, reading: null, device: null, now });
  console.log('Test 10 (Pond without Assigned Device):', t10.title === 'No Device Assigned' ? 'PASSED ✅' : 'FAILED ❌', t10.title);

  // 11. User without any ponds
  const t11 = evaluateAquaCondition({ pond: null, now });
  console.log('Test 11 (User without Ponds):', t11.title === 'Welcome to PondGuard AI!' ? 'PASSED ✅' : 'FAILED ❌', t11.title);

  // 12. Species Specific threshold (Crayfish requires DO > 4.0 mg/L)
  const crayfishPond: PondProfile = { ...basePond, species: 'Crayfish', primarySpecies: 'Crayfish' };
  const crayfishBorderline = { ...normalReading, doMgL: 3.5 }; // Tilapia safe, Crayfish hypoxia!
  const t12 = evaluateAquaCondition({ pond: crayfishPond, reading: crayfishBorderline, now });
  console.log('Test 12 (Species-Specific Hypoxia for Crayfish):', t12.condition === 'Critical' ? 'PASSED ✅' : 'FAILED ❌', t12.title, t12.message);

  console.log('\n--- ALL TEST SUITE EVALUATIONS COMPLETED ---');
}

runTests();
