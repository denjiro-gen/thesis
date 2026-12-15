"""
PondGuard AI — Biological Aquaculture Synthetic Dataset Generator
Generates realistic 60-day time-series telemetry (5,760 samples @ 15-min intervals)
emulating real tropical freshwater fish pond limnology (photosynthesis, respiration, feeding).
"""

import math
import random
import datetime
import pandas as pd
import numpy as np

def generate_pond_dataset(days: int = 60, seed: int = 42) -> pd.DataFrame:
    random.seed(seed)
    np.random.seed(seed)

    start_time = datetime.datetime(2026, 8, 1, 0, 0, tzinfo=datetime.timezone.utc)
    step_minutes = 15
    total_steps = (days * 24 * 60) // step_minutes

    records = []
    
    # Initial state
    current_do = 6.0
    current_ph = 7.5
    current_tan = 0.20
    current_temp = 28.0

    for step in range(total_steps):
        t = start_time + datetime.timedelta(minutes=step * step_minutes)
        hour = t.hour + t.minute / 60.0
        day_of_year = t.timetuple().tm_yday

        # Solar insolation factor (peak at 13:00, zero at night 18:00 to 06:00)
        is_sunlight = (6.0 <= hour <= 18.0)
        solar_irradiance = math.sin(((hour - 6.0) / 12.0) * math.pi) if is_sunlight else 0.0

        # Weather variation: slight overcast fluctuation every few days
        weather_factor = 0.85 + 0.15 * math.sin(step / 300.0)
        effective_sun = solar_irradiance * weather_factor

        # Water Temperature diurnal swing: minimum at 06:00 (26.5°C), maximum at 15:00 (31.5°C)
        temp_cycle = math.sin(((hour - 9.0) / 24.0) * 2 * math.pi)
        water_temp = 28.5 + 2.2 * temp_cycle + np.random.normal(0, 0.1)

        # Dissolved Oxygen dynamics:
        # Photosynthetic production during day vs constant bacterial/fish respiration
        do_photosynthesis = effective_sun * 4.2  # Max ~4.2 mg/L production
        do_respiration = -1.8                   # Constant biological oxygen demand (BOD)
        
        # Aeration effect (runs 22:00 to 06:00): adds +1.2 mg/L oxygen boost
        is_aerator_on = (hour >= 22.0 or hour <= 6.0)
        aeration_boost = 1.1 if is_aerator_on else 0.0

        target_do = 5.2 + do_photosynthesis + (aeration_boost if not is_sunlight else 0.0)
        current_do = 0.85 * current_do + 0.15 * target_do + np.random.normal(0, 0.08)
        current_do = max(1.5, min(14.0, current_do))

        # pH dynamics:
        # CO2 consumption during daytime raises pH; nighttime respiration lowers pH
        ph_shift = (effective_sun * 0.9) - 0.3
        target_ph = 7.4 + ph_shift
        current_ph = 0.90 * current_ph + 0.10 * target_ph + np.random.normal(0, 0.03)
        current_ph = max(6.2, min(9.2, current_ph))

        # Ammonia dynamics:
        # Feeding at 08:30 and 16:00 causes excretion spike 2 hours later
        feeding_spike = 0.0
        if 10.0 <= hour <= 12.0 or 18.0 <= hour <= 20.0:
            feeding_spike = 0.08

        target_tan = 0.15 + feeding_spike
        current_tan = 0.92 * current_tan + 0.08 * target_tan + np.random.normal(0, 0.01)
        current_tan = max(0.04, min(1.8, current_tan))

        # Battery & Solar
        solar_ma = effective_sun * 1150.0 + np.random.normal(0, 15.0) if is_sunlight else 0.0
        batt_v = 12.1 + (0.4 if solar_ma > 100 else -0.15) + np.random.normal(0, 0.02)

        records.append({
            "timestamp": t.isoformat(),
            "hour": hour,
            "day_of_year": day_of_year,
            "do_mg_l": round(float(current_do), 3),
            "ph": round(float(current_ph), 3),
            "ammonia_mg_l": round(float(current_tan), 3),
            "water_temp_c": round(float(water_temp), 2),
            "battery_voltage_v": round(float(batt_v), 2),
            "solar_current_ma": round(max(0.0, float(solar_ma)), 1),
            "aerator_active": 1 if is_aerator_on else 0
        })

    df = pd.DataFrame(records)
    return df

if __name__ == "__main__":
    df = generate_pond_dataset(days=30)
    out_csv = "aquaculture_telemetry_dataset.csv"
    df.to_csv(out_csv, index=False)
    print(f"Generated {len(df)} samples across 30 days. Saved to {out_csv}.")
