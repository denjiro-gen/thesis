-- ============================================================================
-- PondGuard AI — Supabase PostgreSQL Cloud Schema Migration
-- Migration: 001_initial_schema.sql
-- Features: UUID Primary Keys, Row-Level Security (RLS), Cloud-Edge Synchronization
-- ============================================================================

-- Enable pgcrypto for UUID generation if needed
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- Table: profiles (Extends auth.users)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    role TEXT DEFAULT 'farmer' CHECK (role IN ('farmer', 'technician', 'researcher', 'admin')),
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own profile"
    ON public.profiles FOR SELECT
    USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
    ON public.profiles FOR UPDATE
    USING (auth.uid() = id);

-- ----------------------------------------------------------------------------
-- Table: devices
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.devices (
    device_id TEXT PRIMARY KEY,
    hardware_version TEXT DEFAULT 'ESP32-V1',
    firmware_version TEXT DEFAULT '1.0.0',
    claim_status TEXT DEFAULT 'UNCLAIMED' CHECK (claim_status IN ('UNCLAIMED', 'CLAIMED', 'REVOKED')),
    claim_token_hash TEXT,
    claimed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    claimed_at TIMESTAMPTZ,
    last_seen_at TIMESTAMPTZ,
    ip_address TEXT,
    mac_address TEXT,
    battery_voltage_v NUMERIC(5,2),
    solar_current_ma NUMERIC(7,2),
    status TEXT DEFAULT 'AWAITING_SETUP' CHECK (status IN ('ONLINE', 'OFFLINE', 'AWAITING_SETUP', 'ATTENTION')),
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.devices ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view devices they own"
    ON public.devices FOR SELECT
    USING (auth.uid() = claimed_by);

CREATE POLICY "Authenticated users can claim unclaimed devices via claim function"
    ON public.devices FOR UPDATE
    USING (auth.uid() = claimed_by OR claim_status = 'UNCLAIMED');

-- ----------------------------------------------------------------------------
-- Table: ponds
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ponds (
    pond_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    device_id TEXT REFERENCES public.devices(device_id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    species TEXT NOT NULL,
    species_custom_name TEXT,
    pond_type TEXT NOT NULL,
    water_source TEXT NOT NULL,
    surface_area_sqm NUMERIC(10,2) NOT NULL,
    depth_meters NUMERIC(5,2) NOT NULL,
    fish_count INTEGER NOT NULL,
    production_stage TEXT NOT NULL,
    stocking_density NUMERIC(8,2),
    aeration_schedule_json JSONB,
    feeding_schedule_json JSONB,
    maintenance_schedule_json JSONB,
    region TEXT,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.ponds ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own ponds"
    ON public.ponds FOR ALL
    USING (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- Table: pond_configurations (Version history for ML tracking)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.pond_configurations (
    config_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pond_id UUID NOT NULL REFERENCES public.ponds(pond_id) ON DELETE CASCADE,
    version_num INTEGER NOT NULL,
    config_json JSONB NOT NULL,
    effective_from TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
    effective_to TIMESTAMPTZ,
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    UNIQUE(pond_id, version_num)
);

ALTER TABLE public.pond_configurations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view configs for their own ponds"
    ON public.pond_configurations FOR SELECT
    USING (EXISTS (
        SELECT 1 FROM public.ponds
        WHERE ponds.pond_id = pond_configurations.pond_id
        AND ponds.user_id = auth.uid()
    ));

-- ----------------------------------------------------------------------------
-- Table: sensors
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.sensors (
    sensor_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_id TEXT NOT NULL REFERENCES public.devices(device_id) ON DELETE CASCADE,
    pond_id UUID REFERENCES public.ponds(pond_id) ON DELETE SET NULL,
    parameter_type TEXT NOT NULL CHECK (parameter_type IN ('DO', 'PH', 'AMMONIA', 'TEMP', 'BATTERY', 'SOLAR')),
    model TEXT NOT NULL,
    unit TEXT NOT NULL,
    sampling_interval_seconds INTEGER DEFAULT 300,
    calibration_data_json JSONB,
    valid_min NUMERIC(8,3) NOT NULL,
    valid_max NUMERIC(8,3) NOT NULL,
    compensation_formula TEXT,
    status TEXT DEFAULT 'HEALTHY',
    last_calibrated_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.sensors ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view sensors for owned devices"
    ON public.sensors FOR SELECT
    USING (EXISTS (
        SELECT 1 FROM public.devices
        WHERE devices.device_id = sensors.device_id
        AND devices.claimed_by = auth.uid()
    ));

-- ----------------------------------------------------------------------------
-- Table: readings
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.readings (
    id UUID PRIMARY KEY,
    device_id TEXT NOT NULL REFERENCES public.devices(device_id) ON DELETE CASCADE,
    pond_id UUID REFERENCES public.ponds(pond_id) ON DELETE SET NULL,
    timestamp TIMESTAMPTZ NOT NULL,
    do_mg_l NUMERIC(6,3),
    ph NUMERIC(5,2),
    ammonia_mg_l NUMERIC(6,3),
    ammonia_type TEXT DEFAULT 'TAN',
    water_temp_c NUMERIC(5,2),
    battery_voltage_v NUMERIC(5,2),
    solar_current_ma NUMERIC(7,2),
    is_simulated BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE(device_id, timestamp)
);

ALTER TABLE public.readings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view readings for owned devices"
    ON public.readings FOR SELECT
    USING (EXISTS (
        SELECT 1 FROM public.devices
        WHERE devices.device_id = readings.device_id
        AND devices.claimed_by = auth.uid()
    ));

-- ----------------------------------------------------------------------------
-- Table: forecasts
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.forecasts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pond_id UUID NOT NULL REFERENCES public.ponds(pond_id) ON DELETE CASCADE,
    model_name TEXT NOT NULL,
    model_version TEXT NOT NULL,
    horizon_hours INTEGER NOT NULL CHECK (horizon_hours IN (24, 48)),
    generated_at TIMESTAMPTZ NOT NULL,
    forecast_timestamp TIMESTAMPTZ NOT NULL,
    predicted_do NUMERIC(6,3),
    predicted_ph NUMERIC(5,2),
    predicted_ammonia NUMERIC(6,3),
    confidence_interval_json JSONB,
    is_provisional BOOLEAN DEFAULT FALSE,
    mae_metric NUMERIC(6,3),
    rmse_metric NUMERIC(6,3),
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.forecasts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view forecasts for owned ponds"
    ON public.forecasts FOR SELECT
    USING (EXISTS (
        SELECT 1 FROM public.ponds
        WHERE ponds.pond_id = forecasts.pond_id
        AND ponds.user_id = auth.uid()
    ));

-- ----------------------------------------------------------------------------
-- Table: alerts
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pond_id UUID NOT NULL REFERENCES public.ponds(pond_id) ON DELETE CASCADE,
    device_id TEXT REFERENCES public.devices(device_id) ON DELETE SET NULL,
    parameter TEXT NOT NULL,
    current_val NUMERIC(8,3),
    predicted_val NUMERIC(8,3),
    forecast_horizon_hours INTEGER,
    severity TEXT NOT NULL CHECK (severity IN ('NORMAL', 'WARNING', 'CRITICAL')),
    trigger_reason TEXT NOT NULL,
    recommended_action TEXT NOT NULL,
    status TEXT DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'ACKNOWLEDGED', 'RESOLVED')),
    acknowledged_at TIMESTAMPTZ,
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.alerts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view and update alerts for owned ponds"
    ON public.alerts FOR ALL
    USING (EXISTS (
        SELECT 1 FROM public.ponds
        WHERE ponds.pond_id = alerts.pond_id
        AND ponds.user_id = auth.uid()
    ));

-- ----------------------------------------------------------------------------
-- Stored Function: Claim Device Securely
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION claim_device(
    p_device_id TEXT,
    p_claim_token TEXT,
    p_user_id UUID
) RETURNS JSONB AS $$
DECLARE
    v_token_hash TEXT;
    v_device RECORD;
BEGIN
    v_token_hash := encode(digest(p_claim_token, 'sha256'), 'hex');
    
    SELECT * INTO v_device FROM public.devices WHERE device_id = p_device_id FOR UPDATE;
    
    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Device not found');
    END IF;
    
    IF v_device.claim_status = 'CLAIMED' THEN
        IF v_device.claimed_by = p_user_id THEN
            RETURN jsonb_build_object('success', true, 'message', 'Already claimed by this user');
        ELSE
            RETURN jsonb_build_object('success', false, 'error', 'Device is already claimed by another user');
        END IF;
    END IF;
    
    IF v_device.claim_token_hash IS NOT NULL AND v_device.claim_token_hash != v_token_hash THEN
        RETURN jsonb_build_object('success', false, 'error', 'Invalid claim token');
    END IF;
    
    UPDATE public.devices
    SET claim_status = 'CLAIMED',
        claimed_by = p_user_id,
        claimed_at = now(),
        status = 'AWAITING_SETUP',
        updated_at = now()
    WHERE device_id = p_device_id;
    
    RETURN jsonb_build_object('success', true, 'message', 'Device claimed successfully');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
