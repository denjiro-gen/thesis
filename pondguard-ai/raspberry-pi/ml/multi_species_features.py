"""
Multi-Species Feature Engineering Pipeline
Builds autoregressive lags, diurnal harmonics, and one-hot species identity features.
"""

import pandas as pd
import numpy as np

SUPPORTED_SPECIES_FEATS = ["Tilapia", "Catfish", "Milkfish", "Carp", "Crayfish", "Freshwater Shrimp"]

def build_species_feature_dataframe(df: pd.DataFrame, horizon_steps: int = 96) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    """
    Constructs feature matrix X and target matrix y.
    Incorporates:
    - Autoregressive lags (1h, 2h, 3h, 6h, 12h, 24h)
    - Solar harmonics (sin_hour, cos_hour, sin_day, cos_day)
    - Biological pond context (depth_meters, stocking_density)
    - One-hot encoded species columns (e.g. is_species_Tilapia, is_species_Crayfish)
    """
    df = df.copy()

    # 1. Cyclical Solar Harmonic Features
    df["sin_hour"] = np.sin(2 * np.pi * df["hour"] / 24.0)
    df["cos_hour"] = np.cos(2 * np.pi * df["hour"] / 24.0)
    df["sin_day"] = np.sin(2 * np.pi * df["day_of_year"] / 365.25)
    df["cos_day"] = np.cos(2 * np.pi * df["day_of_year"] / 365.25)

    # 2. Species One-Hot Features
    for sp in SUPPORTED_SPECIES_FEATS:
        df[f"is_species_{sp.replace(' ', '_')}"] = (df["species"] == sp).astype(float)
    df["is_species_unknown"] = (~df["species"].isin(SUPPORTED_SPECIES_FEATS)).astype(float)

    # 3. Autoregressive Lags & Rolling Window Statistics per species series
    lag_steps = [4, 8, 12, 24, 48, 96]
    for param in ["do_mg_l", "ph", "ammonia_mg_l", "water_temp_c"]:
        for lag in lag_steps:
            df[f"{param}_lag_{lag}"] = df.groupby("species")[param].shift(lag)

        df[f"{param}_roll_mean_6h"] = df.groupby("species")[param].transform(lambda s: s.rolling(24).mean())
        df[f"{param}_roll_std_6h"] = df.groupby("species")[param].transform(lambda s: s.rolling(24).std())
        df[f"{param}_roll_min_24h"] = df.groupby("species")[param].transform(lambda s: s.rolling(96).min())
        df[f"{param}_roll_max_24h"] = df.groupby("species")[param].transform(lambda s: s.rolling(96).max())

    # 4. Forward Targets at t + horizon_steps
    df["target_do"] = df.groupby("species")["do_mg_l"].shift(-horizon_steps)
    df["target_ph"] = df.groupby("species")["ph"].shift(-horizon_steps)
    df["target_ammonia"] = df.groupby("species")["ammonia_mg_l"].shift(-horizon_steps)

    # Persistence Baselines for direct benchmarking
    df["baseline_naive_do"] = df["do_mg_l"]
    df["baseline_naive_ph"] = df["ph"]
    df["baseline_naive_ammonia"] = df["ammonia_mg_l"]

    # Drop incomplete boundary rows
    cleaned = df.dropna().reset_index(drop=True)

    exclude_cols = [c for c in cleaned.columns if c.startswith("target_") or c.startswith("baseline_") or c in ["timestamp", "species"]]
    feature_cols = [c for c in cleaned.columns if c not in exclude_cols]
    target_cols = ["target_do", "target_ph", "target_ammonia"]

    X = cleaned[feature_cols]
    y = cleaned[target_cols]
    baselines = cleaned[["baseline_naive_do", "baseline_naive_ph", "baseline_naive_ammonia"]]

    return X, y, baselines
