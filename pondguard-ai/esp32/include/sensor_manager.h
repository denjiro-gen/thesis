#pragma once

#include <Arduino.h>
#include <Preferences.h>

// Detailed sensor reading with calibrated measurements and raw hardware diagnostics
struct SensorReading {
    float    do_mg_l;        // Calibrated Dissolved Oxygen (mg/L)
    float    ph;             // Calibrated pH (0–14)
    float    ammonia_mg_l;   // Ammonia concentration / signal
    String   ammonia_type;   // "TAN" (submerged probe) or "GAS_AIR_MQ137" (ambient air gas)
    float    water_temp_c;   // Water temperature (°C)
    bool     is_simulated;
    bool     is_valid;
    String   error_message;

    // Raw hardware diagnostics (preserves physical electrical measurements)
    uint16_t raw_adc_do;
    float    raw_mv_do;
    uint16_t raw_adc_ph;
    float    raw_mv_ph;
    uint16_t raw_adc_nh3;
    float    raw_mv_nh3;

    // Calibration status metadata
    String   do_cal_status;
    String   ph_cal_status;
};

class SensorManager {
public:
    SensorManager();
    void begin(bool simulationMode = false);
    SensorReading acquireAll();

    void setSimulationMode(bool enabled);
    bool isSimulationMode() const;

    // Live Calibration Methods (Persisted in ESP32 Flash NVS)
    bool calibrateDoAir(float tempC = 28.0f);
    bool calibrateDoZero();
    bool calibratePhNeutral(); // pH 7.00 buffer
    bool calibratePhAcid();    // pH 4.01 buffer
    void resetCalibrationDefaults();
    void printCalibrationReport();

    // Calibration accessors
    float getDoAirSatMv()  const { return _doAirSatMv; }
    float getDoZeroMv()    const { return _doZeroMv; }
    float getPhNeutralMv() const { return _phNeutralMv; }
    float getPhAcidMv()    const { return _phAcidMv; }

    static float calculateSaturationDo(float tempC);

private:
    bool        _simulationMode;
    Preferences _prefs;

    // Calibration constants in millivolts (stored in NVS)
    float    _doAirSatMv;     // Probe voltage in open air (100% saturation)
    float    _doZeroMv;       // Probe voltage in zero-oxygen solution (0 mg/L)
    float    _phNeutralMv;    // PH-4502C voltage in pH 7.00 buffer
    float    _phAcidMv;       // PH-4502C voltage in pH 4.01 buffer
    uint32_t _sampleCounter;

    void loadCalibrationFromNvs();
    void saveCalibrationToNvs();

    void readPinCalibrated(uint8_t pin, uint16_t& outAdc, float& outMv, uint8_t samples = 24);
    float convertMilliVoltsToPh(float mv, float tempC);
    float convertMilliVoltsToDo(float mv, float tempC);
    float convertMilliVoltsToAmmonia(float mv);
};
