import pytest
import os
import joblib
import numpy as np
import pandas as pd
from dataset_generator import generate_pond_dataset
from features import build_feature_dataframe

def test_dataset_generator():
    df = generate_pond_dataset(days=5, seed=42)
    assert len(df) == (5 * 24 * 4)  # 480 samples @ 15 min
    assert "do_mg_l" in df.columns
    assert "ph" in df.columns
    assert "ammonia_mg_l" in df.columns
    assert df["do_mg_l"].min() > 0.0
    assert df["ph"].between(5.0, 10.0).all()

def test_features_pipeline():
    df = generate_pond_dataset(days=10, seed=42)
    X, y, baselines = build_feature_dataframe(df, horizon_steps=96)
    assert len(X) == len(y)
    assert "sin_hour" in X.columns
    assert "do_mg_l_lag_96" in X.columns
    assert "target_do" in y.columns
    assert "baseline_naive_do" in baselines.columns
    assert not X.isnull().values.any()
    assert not y.isnull().values.any()

def test_saved_model_artifact():
    model_path = os.path.join(os.path.dirname(__file__), "models", "pondguard_rf_24h.joblib")
    assert os.path.exists(model_path)
    bundle = joblib.load(model_path)
    assert "model" in bundle
    assert "metrics" in bundle
    assert bundle["metrics"]["do_mae"] < 0.50
    assert bundle["metrics"]["skill_score"] > 0.0
