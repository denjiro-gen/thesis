"""
PondGuard AI — Feature Engineering Pipeline
Extracts autoregressive lags, rolling statistics, and cyclical solar harmonics
strictly avoiding lookahead bias.
"""

import math
import pandas as pd
import numpy as np

def build_feature_dataframe(df: pd.DataFrame, horizon_steps: int = 96) -> tuple[pd.DataFrame, pd.DataFrame]:
    """
    Constructs feature matrix X and target matrix y.
    horizon_steps: 96 steps @ 15 min = 24 hours.
    """
    df = df.copy()

    # 1. Cyclical Solar Harmonic Features
    df["sin_hour"] = np.sin(2 * np.pi * df["hour"] / 24.0)
    df["cos_hour"] = np.cos(2 * np.pi * df["hour"] / 24.0)
    df["sin_day"] = np.sin(2 * np.pi * df["day_of_year"] / 365.25)
    df["cos_day"] = np.cos(2 * np.pi * df["day_of_year"] / 365.25)

    # 2. Autoregressive Lags (steps: 1h=4, 2h=8, 3h=12, 6h=24, 12h=48, 24h=96)
    lag_steps = [4, 8, 12, 24, 48, 96]
    for param in ["do_mg_l", "ph", "ammonia_mg_l", "water_temp_c"]:
        for lag in lag_steps:
            df[f"{param}_lag_{lag}"] = df[param].shift(lag)

        # Rolling window stats (24 steps = 6h; 96 steps = 24h)
        df[f"{param}_roll_mean_6h"] = df[param].rolling(window=24).mean()
        df[f"{param}_roll_std_6h"] = df[param].rolling(window=24).std()
        df[f"{param}_roll_min_24h"] = df[param].rolling(window=96).min()
        df[f"{param}_roll_max_24h"] = df[param].rolling(window=96).max()

    # 3. Targets (Forward Shift: Y at t + horizon_steps)
    df["target_do"] = df["do_mg_l"].shift(-horizon_steps)
    df["target_ph"] = df["ph"].shift(-horizon_steps)
    df["target_ammonia"] = df["ammonia_mg_l"].shift(-horizon_steps)

    # 4. Persistence Baselines for direct evaluation
    # Naive persistence: predicts Y(t) as future value
    df["baseline_naive_do"] = df["do_mg_l"]
    df["baseline_naive_ph"] = df["ph"]
    df["baseline_naive_ammonia"] = df["ammonia_mg_l"]

    # Diurnal persistence: predicts Y(t + horizon - 24h)
    # When horizon is 24h (96 steps), this equals Y(t)
    df["baseline_diurnal_do"] = df["do_mg_l"]

    # Drop incomplete boundary rows
    cleaned = df.dropna().reset_index(drop=True)

    feature_cols = [c for c in cleaned.columns if not c.startswith("target_") and not c.startswith("baseline_") and c not in ["timestamp"]]
    target_cols = ["target_do", "target_ph", "target_ammonia"]

    X = cleaned[feature_cols]
    y = cleaned[target_cols]
    baselines = cleaned[["baseline_naive_do", "baseline_naive_ph", "baseline_naive_ammonia"]]

    return X, y, baselines
