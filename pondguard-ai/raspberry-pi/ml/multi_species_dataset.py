"""
Multi-Species Aquaculture Synthetic Dataset Generator
Generates realistic multi-species time-series telemetry representing distinct
species physiology (e.g. Tilapia, Catfish, Milkfish, Crayfish, Freshwater Shrimp),
pond geometries, and stocking densities.
"""

import math
import random
import datetime
import os
import sys
from pathlib import Path
import pandas as pd
import numpy as np


sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

def generate_multi_species_dataset(days_per_species: int = 30, seed: int = 42) -> pd.DataFrame:
    random.seed(seed)
    np.random.seed(seed)

    start_time = datetime.datetime(2026, 6, 1, 0, 0, tzinfo=datetime.timezone.utc)
    step_minutes = 15
    steps_per_species = (days_per_species * 24 * 60) // step_minutes

    species_list = ["Tilapia", "Catfish", "Milkfish", "Carp", "Crayfish", "Freshwater Shrimp"]
    all_dfs = []

    # Species biological modulation coefficients
    # (respiration rates, feeding ammonia excretion, depth behavior)
    SPECIES_DYNAMICS = {
        "Tilapia": {"respiration": 1.8, "photosynthesis": 4.2, "ammonia_rate": 0.02, "base_temp": 28.5, "depth": 1.5, "density": 5.0},
        "Catfish": {"respiration": 2.6, "photosynthesis": 3.8, "ammonia_rate": 0.04, "base_temp": 29.0, "depth": 1.2, "density": 15.0},
        "Milkfish": {"respiration": 2.2, "photosynthesis": 4.5, "ammonia_rate": 0.025, "base_temp": 29.5, "depth": 1.0, "density": 3.5},
        "Carp": {"respiration": 1.6, "photosynthesis": 3.6, "ammonia_rate": 0.018, "base_temp": 25.0, "depth": 2.0, "density": 4.0},
        "Crayfish": {"respiration": 1.2, "photosynthesis": 3.2, "ammonia_rate": 0.015, "base_temp": 26.5, "depth": 1.0, "density": 8.0},
        "Freshwater Shrimp": {"respiration": 1.5, "photosynthesis": 3.5, "ammonia_rate": 0.018, "base_temp": 28.0, "depth": 1.2, "density": 10.0}
    }

    for sp_idx, species in enumerate(species_list):
        dyn = SPECIES_DYNAMICS[species]
        records = []

        current_do = 6.0
        current_ph = 7.5
        current_tan = 0.20
        current_temp = dyn["base_temp"]

        species_start = start_time + datetime.timedelta(days=sp_idx * days_per_species)

        for step in range(steps_per_species):
            t = species_start + datetime.timedelta(minutes=step * step_minutes)
            hour = t.hour + t.minute / 60.0
            day_of_year = t.timetuple().tm_yday

            # Solar cycle
            is_sunlight = (6.0 <= hour <= 18.0)
            solar_irradiance = math.sin(((hour - 6.0) / 12.0) * math.pi) if is_sunlight else 0.0

            weather_factor = 0.85 + 0.15 * math.sin(step / 300.0)
            effective_sun = solar_irradiance * weather_factor

            # Temperature cycle
            temp_cycle = math.sin(((hour - 9.0) / 24.0) * 2 * math.pi)
            water_temp = dyn["base_temp"] + 2.0 * temp_cycle + np.random.normal(0, 0.1)

            # Oxygen production vs biological demand
            do_photosynthesis = effective_sun * dyn["photosynthesis"]
            do_respiration = -dyn["respiration"]

            # Aeration running between 22:00 and 06:00
            is_aerator_on = (hour >= 22.0 or hour <= 6.0)
            aeration_boost = 1.2 if is_aerator_on else 0.0

            target_do = 5.2 + do_photosynthesis + do_respiration + (aeration_boost if not is_sunlight else 0.0)
            current_do = 0.85 * current_do + 0.15 * target_do + np.random.normal(0, 0.08)
            current_do = max(0.5, min(14.0, current_do))

            # pH dynamics: photosynthesis consumes CO2 and elevates pH
            ph_photosynthesis = effective_sun * 0.95
            ph_respiration = -0.45 if not is_sunlight else 0.0
            target_ph = 7.3 + ph_photosynthesis + ph_respiration
            current_ph = 0.90 * current_ph + 0.10 * target_ph + np.random.normal(0, 0.03)
            current_ph = max(5.0, min(10.0, current_ph))

            # TAN and Ammonia excretion (feed schedules at 08:00 and 16:00)
            feed_surge = 0.0
            if (8.0 <= hour <= 10.0) or (16.0 <= hour <= 18.0):
                feed_surge = dyn["ammonia_rate"] * 2.5

            current_tan = 0.98 * current_tan + feed_surge + np.random.normal(0, 0.005)
            current_tan = max(0.01, min(3.5, current_tan))

            records.append({
                "timestamp": t.isoformat(),
                "hour": hour,
                "day_of_year": day_of_year,
                "species": species,
                "depth_meters": dyn["depth"],
                "stocking_density": dyn["density"],
                "surface_area_sqm": 800.0,
                "do_mg_l": round(current_do, 2),
                "ph": round(current_ph, 2),
                "ammonia_mg_l": round(current_tan, 3),
                "water_temp_c": round(water_temp, 1)
            })

        all_dfs.append(pd.DataFrame(records))

    combined = pd.concat(all_dfs, ignore_index=True)
    return combined

if __name__ == "__main__":
    df = generate_multi_species_dataset(days_per_species=5)
    print("Multi-species dataset preview:")
    print(df.groupby("species")[["do_mg_l", "ph", "ammonia_mg_l"]].mean())
