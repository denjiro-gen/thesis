from pydantic import BaseModel, Field, field_validator
from typing import Optional, List, Dict, Any
from datetime import datetime

# --- Authentication Models ---
class UserRegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=1, max_length=100)
    username: str = Field(..., min_length=1, max_length=100)
    password: str = Field(..., min_length=1, max_length=128)

class UserLoginRequest(BaseModel):
    username: str
    password: str

class AuthResponse(BaseModel):
    status: str
    token: str
    user: Dict[str, Any]

# --- Species Models ---
class SpeciesCreateRequest(BaseModel):
    common_name: str = Field(..., min_length=2, max_length=100)
    scientific_name: Optional[str] = None
    category: str = "finfish"  # finfish, crustacean, other
    reference_source: Optional[str] = "User Custom Reference Range"
    do_crit_hypoxia: float = Field(..., ge=0.5, le=10.0)
    do_warning: float = Field(..., ge=1.0, le=12.0)
    do_optimal_min: float = Field(..., ge=2.0, le=14.0)
    ph_crit_low: float = Field(..., ge=3.0, le=7.0)
    ph_suboptimal_low: float = Field(..., ge=4.0, le=7.5)
    ph_optimal_min: float = Field(..., ge=5.0, le=8.5)
    ph_optimal_max: float = Field(..., ge=6.0, le=9.5)
    ph_suboptimal_high: float = Field(..., ge=7.0, le=10.5)
    ph_crit_high: float = Field(..., ge=8.0, le=12.0)
    nh3_warning: float = Field(..., ge=0.005, le=1.0)
    nh3_critical: float = Field(..., ge=0.01, le=2.0)
    temp_min_tolerated: float = Field(..., ge=5.0, le=30.0)
    temp_optimal_min: float = Field(..., ge=15.0, le=35.0)
    temp_optimal_max: float = Field(..., ge=20.0, le=40.0)
    temp_max_tolerated: float = Field(..., ge=25.0, le=45.0)

# --- Pond Models ---
class PondCreateRequest(BaseModel):
    user_id: Optional[str] = None
    pond_id: Optional[str] = None
    name: str
    primary_species: str
    species_list: Optional[List[str]] = None
    is_polyculture: Optional[bool] = False
    species_custom_name: Optional[str] = None
    pond_type: str = "earthen"
    water_source: str = "groundwater"
    surface_area_sqm: float = Field(..., gt=0)
    depth_meters: float = Field(..., gt=0)
    fish_count: int = Field(..., gt=0)
    production_stage: str = "growout"
    stocking_density: Optional[float] = None
    aeration_schedule_json: Optional[List[Dict[str, Any]]] = None
    feeding_schedule_json: Optional[List[Dict[str, Any]]] = None
    maintenance_schedule_json: Optional[Dict[str, Any]] = None
    region: Optional[str] = None
    device_id: Optional[str] = None

class PondUpdateRequest(BaseModel):
    name: Optional[str] = None
    primary_species: Optional[str] = None
    species_list: Optional[List[str]] = None
    is_polyculture: Optional[bool] = None
    species_custom_name: Optional[str] = None
    pond_type: Optional[str] = None
    water_source: Optional[str] = None
    surface_area_sqm: Optional[float] = None
    depth_meters: Optional[float] = None
    fish_count: Optional[int] = None
    production_stage: Optional[str] = None
    stocking_density: Optional[float] = None
    device_id: Optional[str] = None

# --- Ingestion & Alerts ---
class ReadingIngest(BaseModel):
    id: Optional[str] = None
    device_id: str
    pond_id: Optional[str] = None
    timestamp: str  # ISO-8601 UTC
    do_mg_l: Optional[float] = Field(None, ge=0.0, le=25.0)
    ph: Optional[float] = Field(None, ge=0.0, le=14.0)
    ammonia_mg_l: Optional[float] = Field(None, ge=0.0, le=10.0)
    ammonia_type: Optional[str] = "TAN"
    water_temp_c: Optional[float] = Field(None, ge=-5.0, le=55.0)
    battery_voltage_v: Optional[float] = Field(None, ge=0.0, le=20.0)
    solar_current_ma: Optional[float] = Field(None, ge=-500.0, le=5000.0)
    is_simulated: Optional[bool] = False

    @field_validator("timestamp")
    @classmethod
    def validate_timestamp(cls, v: str) -> str:
        try:
            datetime.fromisoformat(v.replace("Z", "+00:00"))
        except ValueError:
            raise ValueError("Timestamp must be valid ISO-8601 format (e.g. 2026-10-12T13:00:00Z)")
        return v

class DeviceClaimRequest(BaseModel):
    device_id: str
    claim_token: str
    pond_id: Optional[str] = None
    device_name: Optional[str] = None

class AlertAcknowledgeRequest(BaseModel):
    acknowledged_by: Optional[str] = None
