import os
import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import TimeSeriesSplit
from sklearn.metrics import mean_absolute_error, mean_squared_error

from multi_species_dataset import generate_multi_species_dataset
from multi_species_features import build_species_feature_dataframe

def train_multi_species_models():
    print("=================================================================")
    print("PondGuard AI — Multi-Species Aquaculture ML Engine Training")
    print("Thesis: Species-Aware Predictive Water Quality Monitoring")
    print("=================================================================\n")

    # 1. Generate 30 days of data across each major species (180 days total synthetic telemetry)
    print("[1/4] Generating multi-species aquaculture dataset (Tilapia, Catfish, Milkfish, Carp, Crayfish, Shrimp)...")
    raw_df = generate_multi_species_dataset(days_per_species=30, seed=101)
    print(f"      Acquired {len(raw_df)} timestamped multi-species observations.")

    # 2. Extract features
    print("[2/4] Engineering species one-hot identities, autoregressive lags, and solar harmonics...")
    X, y, baselines = build_species_feature_dataframe(raw_df, horizon_steps=96)
    print(f"      Feature matrix: {X.shape[0]} rows x {X.shape[1]} features.")

    # 3. Walk-Forward Chronological Cross-Validation
    print("[3/4] Evaluating walk-forward TimeSeriesSplit (3 folds)...")
    tscv = TimeSeriesSplit(n_splits=3)
    rf_model = RandomForestRegressor(n_estimators=100, max_depth=12, random_state=42, n_jobs=-1)

    fold = 1
    for train_idx, test_idx in tscv.split(X):
        X_train, X_test = X.iloc[train_idx], X.iloc[test_idx]
        y_train, y_test = y.iloc[train_idx], y.iloc[test_idx]
        base_test = baselines.iloc[test_idx]

        rf_model.fit(X_train, y_train)
        y_pred = rf_model.predict(X_test)

        do_rmse = np.sqrt(mean_squared_error(y_test["target_do"], y_pred[:, 0]))
        base_rmse = np.sqrt(mean_squared_error(y_test["target_do"], base_test["baseline_naive_do"]))
        skill_score = ((base_rmse - do_rmse) / base_rmse) * 100.0

        print(f"      Fold {fold}: Model DO RMSE = {do_rmse:.3f} | Baseline DO RMSE = {base_rmse:.3f} | Skill Score = {skill_score:+.1f}%")
        fold += 1

    # 4. Fit on full multi-species dataset and serialize
    print("\n[4/4] Fitting final production model and saving artifacts...")
    rf_model.fit(X, y)

    artifact_dir = os.path.dirname(os.path.abspath(__file__))
    model_path = os.path.join(artifact_dir, "multi_species_rf_model.joblib")
    features_path = os.path.join(artifact_dir, "multi_species_features.joblib")

    joblib.dump(rf_model, model_path)
    joblib.dump(list(X.columns), features_path)
    print(f"      Model artifact saved: {model_path}")
    print(f"      Feature schema saved: {features_path}")
    print("\nMulti-species training cycle complete!")

if __name__ == "__main__":
    train_multi_species_models()
