/**
 * sensor_manager.cpp — PondGuard AI Scientific Sensor Acquisition & Calibration
 * ============================================================================
 * Hardware Supported:
 * - DFRobot Analog Dissolved Oxygen Sensor V1.0 (Galvanic Probe) on GPIO 34
 * - PH-4502C Analog pH Sensor Module on GPIO 32
 * - MQ-137 Ambient Ammonia Gas Sensor on GPIO 33 (Headspace air monitor)
 *
 * Signal Processing:
 * - Uses factory eFuse calibrated analogReadMilliVolts() to avoid ESP32 ADC non-linearity.
 * - Stores multi-point calibration constants in Non-Volatile Flash (NVS Preferences).
 * - Applies APHA / Benson & Krause freshwater DO solubility model for temperature compensation.
 * - Clearly distinguishes dissolved water parameters from ambient headspace gas (MQ-137).
 */

#include "sensor_manager.h"
#include "config.h"
#include <math.h>

// Assumed tropical aquaculture water temperature (°C)
static const float ASSUMED_TEMP_C = 28.0f;

// Factory default fallback voltages in millivolts
// Calibrated to user's real hardware measurements:
// DFRobot Galvanic DO probe outputs ~500-650 mV in open air (100% saturation).
static const float DEFAULT_DO_AIR_SAT_MV = 650.0f; // Probe voltage in open air (~650 mV)
static const float DEFAULT_DO_ZERO_MV    = 25.0f;  // Zero-oxygen baseline offset (~25 mV)
static const float DEFAULT_PH_NEUTRAL_MV = 2500.0f; // pH 7.00 buffer factory midpoint (~2.50V)
static const float DEFAULT_PH_ACID_MV    = 3030.0f; // pH 4.01 buffer factory voltage (~3.03V)

SensorManager::SensorManager()
    : _simulationMode(false),
      _doAirSatMv(DEFAULT_DO_AIR_SAT_MV),
      _doZeroMv(DEFAULT_DO_ZERO_MV),
      _phNeutralMv(DEFAULT_PH_NEUTRAL_MV),
      _phAcidMv(DEFAULT_PH_ACID_MV),
      _sampleCounter(0) {}

void SensorManager::begin(bool simulationMode) {
    _simulationMode = simulationMode;

    // Load persisted calibration from ESP32 NVS flash
    loadCalibrationFromNvs();

    if (!_simulationMode) {
        analogReadResolution(12);        // 12-bit ADC (0–4095 counts)
        analogSetAttenuation(ADC_11db);  // Full-scale input range ~100–3100 mV

        pinMode(PIN_PH_ANALOG,      INPUT);
        pinMode(PIN_DO_ANALOG,      INPUT);
        pinMode(PIN_AMMONIA_ANALOG, INPUT);

        Serial.println("[SENSOR] ADC pins configured with factory eFuse calibration:");
        Serial.println("         DO Probe  -> GPIO 34 (ADC1_CH6)");
        Serial.println("         pH Probe  -> GPIO 32 (ADC1_CH4)");
        Serial.println("         MQ-137    -> GPIO 33 (ADC1_CH5 - Ambient Gas Headspace)");
        printCalibrationReport();
    }
}

void SensorManager::setSimulationMode(bool enabled) { _simulationMode = enabled; }
bool SensorManager::isSimulationMode() const        { return _simulationMode; }

// ─── NVS Flash Calibration Storage ──────────────────────────────────────────

void SensorManager::loadCalibrationFromNvs() {
    _prefs.begin("pg_cal", true); // Read-only mode
    _doAirSatMv  = _prefs.getFloat("do_sat_mv", DEFAULT_DO_AIR_SAT_MV);
    _doZeroMv    = _prefs.getFloat("do_zero_mv", DEFAULT_DO_ZERO_MV);
    _phNeutralMv = _prefs.getFloat("ph_7_mv", DEFAULT_PH_NEUTRAL_MV);
    _phAcidMv    = _prefs.getFloat("ph_4_mv", DEFAULT_PH_ACID_MV);
    _prefs.end();

    // Auto-migration: if NVS still holds the old 270 mV baseline, update to 650 mV
    if (_doAirSatMv <= 350.0f || _doAirSatMv >= 1200.0f) {
        _doAirSatMv = DEFAULT_DO_AIR_SAT_MV;
        _doZeroMv   = DEFAULT_DO_ZERO_MV;
        saveCalibrationToNvs();
        Serial.printf("[CAL] Updated DO air saturation baseline to %.1f mV.\n", _doAirSatMv);
    }
}

void SensorManager::saveCalibrationToNvs() {
    _prefs.begin("pg_cal", false); // Read-write mode
    _prefs.putFloat("do_sat_mv", _doAirSatMv);
    _prefs.putFloat("do_zero_mv", _doZeroMv);
    _prefs.putFloat("ph_7_mv", _phNeutralMv);
    _prefs.putFloat("ph_4_mv", _phAcidMv);
    _prefs.end();
}

void SensorManager::resetCalibrationDefaults() {
    _doAirSatMv  = DEFAULT_DO_AIR_SAT_MV;
    _doZeroMv    = DEFAULT_DO_ZERO_MV;
    _phNeutralMv = DEFAULT_PH_NEUTRAL_MV;
    _phAcidMv    = DEFAULT_PH_ACID_MV;
    saveCalibrationToNvs();
    Serial.println("[CAL] Reset all calibration constants to factory defaults.");
    printCalibrationReport();
}

void SensorManager::printCalibrationReport() {
    Serial.println("─── Current Calibration Parameters (NVS Stored) ───");
    Serial.printf("  DO 100%% Air Saturation : %.1f mV\n", _doAirSatMv);
    Serial.printf("  DO 0%% Zero-Oxygen     : %.1f mV\n", _doZeroMv);
    Serial.printf("  pH 7.00 Buffer Voltage : %.1f mV\n", _phNeutralMv);
    Serial.printf("  pH 4.01 Buffer Voltage : %.1f mV\n", _phAcidMv);
    float phSlope = (_phAcidMv != _phNeutralMv) ? (-2.99f / ((_phAcidMv - _phNeutralMv) / 1000.0f)) : 0.0f;
    Serial.printf("  Derived pH Slope       : %.2f pH/V\n", phSlope);
    Serial.println("───────────────────────────────────────────────────");
}

// ─── Live Calibration Commands ──────────────────────────────────────────────

bool SensorManager::calibrateDoAir(float tempC) {
    uint16_t rawAdc = 0;
    float measuredMv = 0.0f;
    readPinCalibrated(PIN_DO_ANALOG, rawAdc, measuredMv, 48);

    if (measuredMv < 100.0f) {
        Serial.printf("[CAL ERROR] DO voltage too low (%.1f mV). Check probe electrolyte & wiring.\n", measuredMv);
        return false;
    }

    _doAirSatMv = measuredMv;
    saveCalibrationToNvs();

    float satDo = calculateSaturationDo(tempC);
    Serial.println("\n[CAL SUCCESS] DO 100% Air Saturation Calibrated!");
    Serial.printf("  Measured Air Voltage : %.1f mV (ADC: %u)\n", _doAirSatMv, rawAdc);
    Serial.printf("  Water Temp Assumption: %.1f °C -> Saturation DO: %.2f mg/L\n", tempC, satDo);
    Serial.println("  Saved permanently to ESP32 Flash (NVS).\n");
    return true;
}

bool SensorManager::calibrateDoZero() {
    uint16_t rawAdc = 0;
    float measuredMv = 0.0f;
    readPinCalibrated(PIN_DO_ANALOG, rawAdc, measuredMv, 48);

    // Sanity check: probe in fresh water reads ~100-200 mV. A true 0 mg/L
    // sodium sulfite solution should read < 65 mV. Reject if too high.
    if (measuredMv > 65.0f) {
        Serial.printf("[CAL WARN] Zero-oxygen voltage (%.1f mV) is too high — probe may still be in water.\n", measuredMv);
        Serial.println("           Use sodium sulfite (Na2SO3) solution for true 0 mg/L zero-calibration.");
        Serial.println("           Zero calibration NOT saved to prevent erroneous DO readings.");
        return false;
    }
    if (measuredMv > 300.0f) {
        Serial.printf("[CAL WARN] Zero-oxygen voltage is high (%.1f mV > 300 mV). Ensure 0 mg/L solution.\n", measuredMv);
    }

    _doZeroMv = measuredMv;
    saveCalibrationToNvs();

    Serial.println("\n[CAL SUCCESS] DO 0% Zero-Oxygen Calibrated!");
    Serial.printf("  Measured Zero Voltage: %.1f mV (ADC: %u)\n", _doZeroMv, rawAdc);
    Serial.println("  Saved permanently to ESP32 Flash (NVS).\n");
    return true;
}

bool SensorManager::calibratePhNeutral() {
    uint16_t rawAdc = 0;
    float measuredMv = 0.0f;
    readPinCalibrated(PIN_PH_ANALOG, rawAdc, measuredMv, 48);

    if (measuredMv < 500.0f || measuredMv > 3100.0f) {
        Serial.printf("[CAL ERROR] pH 7 voltage out of valid range (%.1f mV). Adjust PH-4502C trimpot.\n", measuredMv);
        return false;
    }

    _phNeutralMv = measuredMv;
    saveCalibrationToNvs();

    Serial.println("\n[CAL SUCCESS] pH 7.00 Buffer Calibrated!");
    Serial.printf("  Measured pH 7 Voltage: %.1f mV (ADC: %u)\n", _phNeutralMv, rawAdc);
    Serial.println("  Saved permanently to ESP32 Flash (NVS).\n");
    return true;
}

bool SensorManager::calibratePhAcid() {
    uint16_t rawAdc = 0;
    float measuredMv = 0.0f;
    readPinCalibrated(PIN_PH_ANALOG, rawAdc, measuredMv, 48);

    if (measuredMv < _phNeutralMv + 50.0f) {
        Serial.printf("[CAL WARN] pH 4 voltage (%.1f mV) is not higher than pH 7 (%.1f mV).\n", measuredMv, _phNeutralMv);
        Serial.println("           Verify probe is in pH 4.01 buffer solution.");
    }

    _phAcidMv = measuredMv;
    saveCalibrationToNvs();

    Serial.println("\n[CAL SUCCESS] pH 4.01 Buffer Calibrated!");
    Serial.printf("  Measured pH 4 Voltage: %.1f mV (ADC: %u)\n", _phAcidMv, rawAdc);
    Serial.println("  Saved permanently to ESP32 Flash (NVS).\n");
    return true;
}

// ─── Calibrated ADC Reading ──────────────────────────────────────────────────

void SensorManager::readPinCalibrated(uint8_t pin, uint16_t& outAdc, float& outMv, uint8_t samples) {
    uint32_t adcSum = 0;
    uint32_t mvSum  = 0;

    for (uint8_t i = 0; i < samples; i++) {
        adcSum += analogRead(pin);
        mvSum  += analogReadMilliVolts(pin); // Uses factory eFuse calibration
        delayMicroseconds(250);
    }

    outAdc = (uint16_t)(adcSum / samples);
    outMv  = (float)mvSum / (float)samples;
}

// ─── Dissolved Oxygen Model ─────────────────────────────────────────────────

float SensorManager::calculateSaturationDo(float tempC) {
    // Freshwater oxygen solubility at 1 atm (APHA Standard Methods / Weiss Equation)
    float satDo = 14.652f
                - 0.41022f  * tempC
                + 0.007991f * (tempC * tempC)
                - 0.000077774f * (tempC * tempC * tempC);
    return max(4.0f, min(14.6f, satDo));
}

float SensorManager::convertMilliVoltsToDo(float measuredMv, float tempC) {
    // Electrical fault: probe disconnected or ground short
    if (measuredMv <= 15.0f) {
        return 0.0f;
    }

    // Effective zero: clamp stored zero to a safe maximum to prevent
    // accidental zero-cal in water from collapsing the span
    float effectiveZero = min(_doZeroMv, 40.0f);

    // Effective air saturation: must be at least 150 mV above effective zero
    float effectiveAirSat = _doAirSatMv;
    if (effectiveAirSat < effectiveZero + 150.0f) {
        effectiveAirSat = effectiveZero + 245.0f; // Fallback to factory span
    }

    float spanMv = effectiveAirSat - effectiveZero;
    if (spanMv <= 50.0f) {
        spanMv = 245.0f; // Safe factory span fallback matching ~270 mV open-air probe
    }

    // Two-point linear galvanic relationship:
    // DO = ((V_measured - V_zero) / (V_air_sat - V_zero)) * DO_sat(T)
    float netMv = measuredMv - effectiveZero;
    if (netMv < 0.0f) netMv = 0.0f;

    float satDo = calculateSaturationDo(tempC);
    float doConcentration = (netMv / spanMv) * satDo;

    return constrain(doConcentration, 0.0f, 20.0f);
}

// ─── pH Model ────────────────────────────────────────────────────────────────

float SensorManager::convertMilliVoltsToPh(float measuredMv, float tempC) {
    // Guard: Pin grounded (probe unplugged or module unpowered)
    if (measuredMv <= 50.0f) {
        return -1.0f; // Sentinel for disconnected probe
    }

    // Guard: ADC saturation (PH-4502C trimpot turned to max 3.3V or wired to DO pin instead of PO)
    if (measuredMv >= 3080.0f) {
        return -2.0f; // Sentinel for saturated ADC
    }

    float deltaMv = _phAcidMv - _phNeutralMv;
    if (fabs(deltaMv) < 80.0f) {
        deltaMv = 530.0f; // Standard default: ~177 mV/pH amplifier gain
    }

    // Two-point linear equation:
    // slope = (7.00 - 4.01) / (V_neutral - V_acid) [negative slope on PH-4502C]
    float slope = -2.99f / deltaMv;
    float ph = 7.00f + slope * (measuredMv - _phNeutralMv);

    // Temperature compensation: ~0.003 pH per °C deviation from 25°C reference
    ph += 0.003f * (25.0f - tempC);

    return constrain(ph, 0.0f, 14.0f);
}

// ─── Ammonia Model (MQ-137 Ambient Headspace Gas) ────────────────────────────

float SensorManager::convertMilliVoltsToAmmonia(float measuredMv) {
    // MQ-137 is an ambient air gas sensor positioned above the pond water.
    // It detects gaseous NH3, CO, and amines in the headspace (ppm in air).
    // It DOES NOT directly measure dissolved aqueous TAN in pond water.
    // We return the calibrated sensor output voltage (V) as an experimental headspace indicator.
    if (measuredMv <= 20.0f) return 0.0f;
    return measuredMv / 1000.0f; // Raw sensor voltage (V)
}

// ─── Acquisition Routine ────────────────────────────────────────────────────

SensorReading SensorManager::acquireAll() {
    _sampleCounter++;
    SensorReading r;
    r.water_temp_c = ASSUMED_TEMP_C;
    r.ammonia_type = "GAS_AIR_MQ137"; // Scientifically honest label for MQ-137 air sensor
    r.do_cal_status = (_doAirSatMv != DEFAULT_DO_AIR_SAT_MV) ? "CALIBRATED_NVS" : "FACTORY_DEFAULT";
    r.ph_cal_status = (_phNeutralMv != DEFAULT_PH_NEUTRAL_MV) ? "CALIBRATED_NVS" : "FACTORY_DEFAULT";

    if (_simulationMode) {
        float hour = (float)(_sampleCounter % 24);
        float angle = ((hour - 9.0f) / 24.0f) * 2.0f * (float)M_PI;
        float solar = sinf(angle);

        r.do_mg_l        = 6.2f + solar * 2.0f;
        r.ph             = 7.4f + solar * 0.5f;
        r.ammonia_mg_l   = 0.15f;
        r.ammonia_type   = "TAN";
        r.is_simulated   = true;
        r.is_valid       = true;
        r.error_message  = "";
        r.raw_adc_do     = 1800;
        r.raw_mv_do      = 1450.0f;
        r.raw_adc_ph     = 2100;
        r.raw_mv_ph      = 2400.0f;
        r.raw_adc_nh3    = 250;
        r.raw_mv_nh3     = 200.0f;
        return r;
    }

    // Read analog channels using ESP32 eFuse calibrated millivolts
    readPinCalibrated(PIN_DO_ANALOG,      r.raw_adc_do,  r.raw_mv_do,  24);
    readPinCalibrated(PIN_PH_ANALOG,      r.raw_adc_ph,  r.raw_mv_ph,  24);
    readPinCalibrated(PIN_AMMONIA_ANALOG, r.raw_adc_nh3, r.raw_mv_nh3, 24);

    r.do_mg_l      = convertMilliVoltsToDo(r.raw_mv_do, r.water_temp_c);
    r.ph           = convertMilliVoltsToPh(r.raw_mv_ph, r.water_temp_c);
    r.ammonia_mg_l = convertMilliVoltsToAmmonia(r.raw_mv_nh3);
    r.is_simulated = false;

    // Detect electrical faults
    bool phFault = (r.ph < 0.0f);
    bool doFault = (r.raw_mv_do <= 15.0f);

    if (phFault) {
        if (r.ph == -1.0f) {
            r.error_message = "pH PROBE FAULT: Signal near 0V. Check BNC connection / module power.";
            r.ph = 7.0f;
        } else {
            r.error_message = "pH SATURATION (4095 counts/3.1V): (1) Connect wire to 'Po' (Analog), NOT 'Do'. (2) Turn blue potentiometer counter-clockwise with screwdriver until ~2.0V-2.5V.";
            r.ph = 7.0f; // Prevent false 3.50 alert while hardware pot is uncalibrated
        }
    }

    if (doFault) {
        r.error_message = "DO PROBE FAULT: Output <= 15 mV. Check membrane cap, 0.5M NaOH electrolyte, and BNC.";
    }

    r.is_valid = (!phFault && !doFault);
    return r;
}
