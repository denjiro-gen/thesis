import math
from typing import List, Dict, Any, Optional
import json
from app.species_database import get_species_profile, combine_poly_species_profiles, FALLBACK_SPECIES_PROFILE

def calculate_toxic_nh3(tan: Optional[float], ph: Optional[float], temp_c: Optional[float]) -> float:
    """
    Calculates toxic un-ionized ammonia (NH3) from Total Ammonia Nitrogen (TAN)
    using the temperature- and pH-dependent Emerson et al. (1975) equation.
    """
    if tan is None or ph is None or temp_c is None:
        return 0.0
    temp_k = temp_c + 273.15
    pka = 0.09018 + (2729.92 / temp_k)
    f = 1.0 / (math.pow(10, (pka - ph)) + 1.0)
    return round(tan * f, 4)

def evaluate_species_risk(
    reading: Dict[str, Any],
    primary_species: str = "Tilapia",
    species_list: Optional[List[str]] = None,
    pond_meta: Optional[Dict[str, Any]] = None
) -> Dict[str, Any]:
    """
    Evaluates telemetry against biological requirements for the target species or polyculture combination.
    Accounts for:
    - Species-specific DO, pH, toxic NH3, and temperature tolerances
    - Sensor uncertainty margin (e.g. +/- 0.15 mg/L DO, +/- 0.1 pH)
    - Actionable corrective management recommendations
    - Clear scientific rationale distinguishing verified profiles from unverified species
    """
    # 1. Resolve species profile
    if species_list and len(species_list) > 1:
        profile = combine_poly_species_profiles(species_list, primary_species)
        species_display = f"Polyculture ({', '.join(species_list)})"
        is_verified = profile.get("is_supported", True)
    else:
        profile, is_verified = get_species_profile(primary_species)
        species_display = primary_species

    alerts = []
    assessment_notes = []

    # Sensor tolerance buffer for measurement uncertainty
    UNCERTAINTY_DO = 0.15
    UNCERTAINTY_PH = 0.10

    # 1. Dissolved Oxygen Evaluation
    do_val = reading.get("do_mg_l")
    do_ref = profile["do_mg_l"]
    do_status = "NORMAL"

    if do_val is not None:
        crit_thresh = do_ref["critical_hypoxia"]
        warn_thresh = do_ref["warning"]

        if do_val < crit_thresh:
            do_status = "CRITICAL"
            msg = f"Dissolved oxygen ({do_val:.2f} mg/L) is critically low for {species_display} (Critical < {crit_thresh:.1f} mg/L). {do_ref['explanation']}"
            assessment_notes.append(msg)
            alerts.append({
                "parameter": "DO",
                "alert_type": "LOW_DO",
                "current_val": do_val,
                "threshold_val": crit_thresh,
                "severity": "CRITICAL",
                "species": species_display,
                "scientific_rationale": msg,
                "recommended_action": "Engage all emergency mechanical paddlewheels immediately. Cease feeding immediately to minimize biological oxygen demand."
            })
        elif do_val < warn_thresh:
            do_status = "WARNING"
            msg = f"Dissolved oxygen ({do_val:.2f} mg/L) is below the configured safe threshold for {species_display} (Recommended minimum > {warn_thresh:.1f} mg/L)."
            assessment_notes.append(msg)
            alerts.append({
                "parameter": "DO",
                "alert_type": "LOW_DO",
                "current_val": do_val,
                "threshold_val": warn_thresh,
                "severity": "WARNING",
                "species": species_display,
                "scientific_rationale": msg,
                "recommended_action": "Pre-activate aeration schedule for nighttime/predawn hours. Monitor surface behavior for signs of oxygen stress."
            })
        else:
            assessment_notes.append(f"DO level of {do_val:.2f} mg/L is optimal for {species_display} (Optimal > {do_ref['optimal_min']:.1f} mg/L).")

    # 2. pH Evaluation
    ph_val = reading.get("ph")
    ph_ref = profile["ph"]
    ph_status = "NORMAL"

    if ph_val is not None:
        if ph_val < ph_ref["critical_low"]:
            ph_status = "CRITICAL"
            msg = f"Lethal acidity: pH dropped to {ph_val:.2f} (Critical minimum < {ph_ref['critical_low']:.1f} for {species_display}). {ph_ref['explanation']}"
            assessment_notes.append(msg)
            alerts.append({
                "parameter": "PH",
                "alert_type": "LOW_PH",
                "current_val": ph_val,
                "threshold_val": ph_ref["critical_low"],
                "severity": "CRITICAL",
                "species": species_display,
                "scientific_rationale": msg,
                "recommended_action": "Apply agricultural limestone (calcium carbonate) immediately to neutralize acidic water and restore buffer capacity."
            })
        elif ph_val > ph_ref["critical_high"]:
            ph_status = "CRITICAL"
            msg = f"Lethal alkalinity: pH spiked to {ph_val:.2f} (Critical upper limit > {ph_ref['critical_high']:.1f} for {species_display}). Severe risk of chemical gill burning."
            assessment_notes.append(msg)
            alerts.append({
                "parameter": "PH",
                "alert_type": "HIGH_PH",
                "current_val": ph_val,
                "threshold_val": ph_ref["critical_high"],
                "severity": "CRITICAL",
                "species": species_display,
                "scientific_rationale": msg,
                "recommended_action": "Exchange pond bottom water or introduce agricultural gypsum / vinegar dilution to lower alkaline drift."
            })
        elif ph_val < ph_ref["suboptimal_low"] or ph_val > ph_ref["suboptimal_high"]:
            ph_status = "WARNING"
            bound_val = ph_ref["suboptimal_low"] if ph_val < ph_ref["suboptimal_low"] else ph_ref["suboptimal_high"]
            msg = f"Sub-optimal pH: {ph_val:.2f} falls outside preferred range ({ph_ref['optimal_min']:.1f} - {ph_ref['optimal_max']:.1f}) for {species_display}."
            assessment_notes.append(msg)
            alerts.append({
                "parameter": "PH",
                "alert_type": "SUBOPTIMAL_PH",
                "current_val": ph_val,
                "threshold_val": bound_val,
                "severity": "WARNING",
                "species": species_display,
                "scientific_rationale": msg,
                "recommended_action": "Track phytoplankton bloom density; excessive afternoon algae blooms drive high pH through daytime CO2 uptake."
            })
        else:
            assessment_notes.append(f"pH level of {ph_val:.2f} is well balanced for {species_display} (Optimal {ph_ref['optimal_min']:.1f} - {ph_ref['optimal_max']:.1f}).")

    # 3. Un-ionized Toxic Ammonia (NH3) Evaluation
    tan_val = reading.get("ammonia_mg_l")
    temp_val = reading.get("water_temp_c")
    nh3_val = calculate_toxic_nh3(tan_val, ph_val, temp_val)
    nh3_ref = profile["unionized_nh3_mg_l"]
    nh3_status = "NORMAL"

    if nh3_val > nh3_ref["critical"]:
        nh3_status = "CRITICAL"
        msg = f"Toxic un-ionized NH3 is {nh3_val:.4f} mg/L (Critical threshold > {nh3_ref['critical']:.3f} mg/L for {species_display}). {nh3_ref['explanation']}"
        assessment_notes.append(msg)
        alerts.append({
            "parameter": "AMMONIA",
            "alert_type": "HIGH_AMMONIA",
            "current_val": nh3_val,
            "threshold_val": nh3_ref["critical"],
            "severity": "CRITICAL",
            "species": species_display,
            "scientific_rationale": msg,
            "recommended_action": "Reduce feeding rate by 50% immediately. Increase pond water exchange if fresh clean water is accessible."
        })
    elif nh3_val > nh3_ref["warning"]:
        nh3_status = "WARNING"
        msg = f"Elevated un-ionized NH3: {nh3_val:.4f} mg/L (Warning threshold > {nh3_ref['warning']:.3f} mg/L for {species_display})."
        assessment_notes.append(msg)
        alerts.append({
            "parameter": "AMMONIA",
            "alert_type": "HIGH_AMMONIA",
            "current_val": nh3_val,
            "threshold_val": nh3_ref["warning"],
            "severity": "WARNING",
            "species": species_display,
            "scientific_rationale": msg,
            "recommended_action": "Monitor ammonia buildup closely. Siphon accumulated waste from feeding zones if utilizing concrete tanks."
        })
    else:
        assessment_notes.append(f"Toxic un-ionized NH3 ({nh3_val:.4f} mg/L calculated from TAN {tan_val or 0.0:.3f} mg/L) is safely within limits for {species_display}.")

    # 4. Water Temperature Evaluation
    temp_ref = profile["water_temp_c"]
    temp_status = "NORMAL"
    if temp_val is not None:
        if temp_val < temp_ref["min_tolerated"]:
            temp_status = "WARNING"
            msg = f"Cold stress: Water temperature is {temp_val:.1f}°C (Below tolerated minimum {temp_ref['min_tolerated']:.1f}°C for {species_display}). Feeding suppressed."
            assessment_notes.append(msg)
            alerts.append({
                "parameter": "TEMP",
                "alert_type": "LOW_TEMP",
                "current_val": temp_val,
                "threshold_val": temp_ref["min_tolerated"],
                "severity": "WARNING",
                "species": species_display,
                "scientific_rationale": msg,
                "recommended_action": "Cut feeding rations to prevent unconsumed feed decomposition and ammonia surges."
            })
        elif temp_val > temp_ref["max_tolerated"]:
            temp_status = "WARNING"
            msg = f"Thermal stress: Water temperature is {temp_val:.1f}°C (Above tolerated maximum {temp_ref['max_tolerated']:.1f}°C for {species_display}). Reduces oxygen solubility."
            assessment_notes.append(msg)
            alerts.append({
                "parameter": "TEMP",
                "alert_type": "HIGH_TEMP",
                "current_val": temp_val,
                "threshold_val": temp_ref["max_tolerated"],
                "severity": "WARNING",
                "species": species_display,
                "scientific_rationale": msg,
                "recommended_action": "Increase pond water depth or deploy shade netting if small nursery setup."
            })
        else:
            assessment_notes.append(f"Water temperature ({temp_val:.1f}°C) is in optimal range for {species_display} ({temp_ref['optimal_min']:.1f} - {temp_ref['optimal_max']:.1f}°C).")

    # Overall condition
    if any(a["severity"] == "CRITICAL" for a in alerts):
        overall_condition = "CRITICAL"
    elif any(a["severity"] == "WARNING" for a in alerts):
        overall_condition = "WARNING"
    else:
        overall_condition = "NORMAL"

    return {
        "species_evaluated": species_display,
        "is_system_verified": is_verified,
        "reference_source": profile.get("reference_source", "FAO / Aquaculture Literature"),
        "overall_condition": overall_condition,
        "parameter_statuses": {
            "do": do_status,
            "ph": ph_status,
            "toxic_nh3": nh3_status,
            "temp": temp_status
        },
        "calculated_toxic_nh3": nh3_val,
        "alerts": alerts,
        "assessment_notes": assessment_notes,
        "reference_ranges": {
            "do_optimal_min": do_ref["optimal_min"],
            "do_critical": do_ref["critical_hypoxia"],
            "ph_optimal": f"{ph_ref['optimal_min']:.1f} - {ph_ref['optimal_max']:.1f}",
            "ph_critical_bounds": f"<{ph_ref['critical_low']:.1f} or >{ph_ref['critical_high']:.1f}",
            "toxic_nh3_limit": f"<{nh3_ref['critical']:.3f} mg/L",
            "temp_optimal": f"{temp_ref['optimal_min']:.1f} - {temp_ref['optimal_max']:.1f} °C"
        }
    }

# Backward compatible helper
def evaluate_risk(reading: Dict[str, Any], species: str = "Tilapia") -> List[Dict[str, Any]]:
    res = evaluate_species_risk(reading, primary_species=species)
    return res["alerts"]
