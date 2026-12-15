"""
Species Water Quality Reference Database
Sources: FAO Aquaculture Technical Papers, Boyd (1998, 2015), Eding & Kamstra (2001),
         Masser et al. (1999), Southgate & Lucas (Aquaculture: Farming Aquatic Animals and Plants).

Each validated profile defines scientific physiological thresholds:
- DO: critical hypoxia threshold, warning threshold, optimal minimum
- pH: critical lethal minimum, sub-optimal low, optimal range, sub-optimal high, critical lethal high
- Ammonia: toxic un-ionized NH3 warning & critical thresholds (mg/L NH3-N)
- Temperature: min tolerated, optimal low, optimal high, max tolerated (°C)
- Citation and explanatory physiological notes
"""

from typing import Dict, Any, Optional, List

SPECIES_DATABASE: Dict[str, Dict[str, Any]] = {
    "Tilapia": {
        "common_name": "Nile / Hybrid Tilapia",
        "scientific_name": "Oreochromis niloticus",
        "category": "finfish_cichlid",
        "reference_source": "FAO Fisheries Tech Paper 449; Boyd & Tucker (1998)",
        "do_mg_l": {
            "critical_hypoxia": 3.0,
            "warning": 4.5,
            "optimal_min": 5.0,
            "explanation": "Tilapia tolerate brief low oxygen down to 1.5 mg/L by surface respiration (piping), but prolonged levels below 3.0 mg/L cease feeding and induce immunosuppression."
        },
        "ph": {
            "critical_low": 5.5,
            "suboptimal_low": 6.5,
            "optimal_min": 6.8,
            "optimal_max": 8.5,
            "suboptimal_high": 9.0,
            "critical_high": 9.8,
            "explanation": "Tolerates wider pH fluctuations than carp, but growth retards below 6.5, and extreme mortality occurs at pH < 5.0 or > 10.0."
        },
        "unionized_nh3_mg_l": {
            "warning": 0.05,
            "critical": 0.10,
            "explanation": "48h LC50 is ~1.0-2.0 mg/L; chronic sub-lethal damage to gill lamellae occurs above 0.05 mg/L un-ionized NH3."
        },
        "water_temp_c": {
            "min_tolerated": 16.0,
            "optimal_min": 26.0,
            "optimal_max": 31.0,
            "max_tolerated": 36.0,
            "explanation": "Feeding and active growth cease below 20°C; severe mortality occurs below 13°C."
        }
    },
    "Catfish": {
        "common_name": "African / Hybrid Catfish",
        "scientific_name": "Clarias gariepinus / Clarias batrachus",
        "category": "air_breathing_finfish",
        "reference_source": "Viveen et al. (1985); FAO Training Manual on Catfish Culture",
        "do_mg_l": {
            "critical_hypoxia": 1.5,
            "warning": 3.0,
            "optimal_min": 4.0,
            "explanation": "Possesses suprabranchial arborescent accessory air-breathing organs enabling survival even at DO near 0 mg/L if atmospheric access is available; however, optimum growth requires DO > 3.5 mg/L."
        },
        "ph": {
            "critical_low": 6.0,
            "suboptimal_low": 6.5,
            "optimal_min": 6.8,
            "optimal_max": 8.5,
            "suboptimal_high": 9.0,
            "critical_high": 9.5,
            "explanation": "Acidic water impairs air-breathing mucosa and slime layer protection."
        },
        "unionized_nh3_mg_l": {
            "warning": 0.05,
            "critical": 0.15,
            "explanation": "Relatively tolerant to total ammonia, but chronic exposure > 0.10 mg/L un-ionized NH3 degrades feed conversion efficiency."
        },
        "water_temp_c": {
            "min_tolerated": 18.0,
            "optimal_min": 26.0,
            "optimal_max": 32.0,
            "max_tolerated": 38.0,
            "explanation": "Warmwater species; thermal optimum 28-30°C."
        }
    },
    "Milkfish": {
        "common_name": "Milkfish (Bangus)",
        "scientific_name": "Chanos chanos",
        "category": "coastal_estuarine_finfish",
        "reference_source": "SEAFDEC Aquaculture Department Extension Manual; Bagarinao (1994)",
        "do_mg_l": {
            "critical_hypoxia": 3.5,
            "warning": 4.5,
            "optimal_min": 5.5,
            "explanation": "Pelagic high-metabolism cruiser requiring continuous high oxygen saturation. Mass fish kills (flushing) occur rapidly when early morning DO dips below 3.0 mg/L."
        },
        "ph": {
            "critical_low": 6.0,
            "suboptimal_low": 6.5,
            "optimal_min": 7.0,
            "optimal_max": 8.5,
            "suboptimal_high": 9.0,
            "critical_high": 9.5,
            "explanation": "Neutral to slightly alkaline water typical of brackish ponds is preferred to sustain healthy lab-lab (benthic algal mat) food source."
        },
        "unionized_nh3_mg_l": {
            "warning": 0.03,
            "critical": 0.08,
            "explanation": "High sensitivity to un-ionized ammonia in intensive grow-out ponds."
        },
        "water_temp_c": {
            "min_tolerated": 20.0,
            "optimal_min": 26.0,
            "optimal_max": 32.0,
            "max_tolerated": 37.0,
            "explanation": "High thermal tolerance; sluggish feeding observed below 23°C."
        }
    },
    "Carp": {
        "common_name": "Common / Grass Carp",
        "scientific_name": "Cyprinus carpio / Ctenopharyngodon idella",
        "category": "cyprinid_finfish",
        "reference_source": "Horvath et al. (1992); FAO Fisheries Synopsis No. 31",
        "do_mg_l": {
            "critical_hypoxia": 3.0,
            "warning": 4.5,
            "optimal_min": 5.0,
            "explanation": "Can endure low oxygen by utilizing anaerobic glycolysis temporarily, but chronic low DO stops growth and fosters Aeromonas infections."
        },
        "ph": {
            "critical_low": 6.0,
            "suboptimal_low": 6.5,
            "optimal_min": 7.0,
            "optimal_max": 8.2,
            "suboptimal_high": 8.8,
            "critical_high": 9.4,
            "explanation": "Extremes degrade branchial ATPases and ionoregulation."
        },
        "unionized_nh3_mg_l": {
            "warning": 0.03,
            "critical": 0.06,
            "explanation": "Cyprinids are susceptible to un-ionized ammonia toxicity, which accelerates respiratory distress."
        },
        "water_temp_c": {
            "min_tolerated": 12.0,
            "optimal_min": 22.0,
            "optimal_max": 28.0,
            "max_tolerated": 34.0,
            "explanation": "Broad temperature tolerance; optimal metabolic efficiency in tropical culture is 24-28°C."
        }
    },
    "Crayfish": {
        "common_name": "Redclaw / Australian Freshwater Crayfish",
        "scientific_name": "Cherax quadricarinatus",
        "category": "crustacean_astacidea",
        "reference_source": "Jones (1995) Redclaw Biology & Farming; Masser & Rouse (1997)",
        "do_mg_l": {
            "critical_hypoxia": 4.0,
            "warning": 5.0,
            "optimal_min": 6.0,
            "explanation": "Benthic bottom dwellers vulnerable to stratified hypoxia at pond floor sediment. Low DO prevents successful ecdysis (molting), causing fatal molt trapping."
        },
        "ph": {
            "critical_low": 6.0,
            "suboptimal_low": 6.5,
            "optimal_min": 6.8,
            "optimal_max": 8.5,
            "suboptimal_high": 9.0,
            "critical_high": 9.5,
            "explanation": "Thrives in balanced neutral to slightly alkaline freshwater (pH 6.8 - 8.5) with sufficient calcium carbonate for carapace mineralization."
        },
        "unionized_nh3_mg_l": {
            "warning": 0.02,
            "critical": 0.05,
            "explanation": "Crustaceans accumulate un-ionized ammonia in hemolymph, causing neurological tremors and failure to molt."
        },
        "water_temp_c": {
            "min_tolerated": 16.0,
            "optimal_min": 24.0,
            "optimal_max": 30.0,
            "max_tolerated": 35.0,
            "explanation": "Growth ceases under 20°C; heat stress induces premature molting and mortality above 33°C."
        }
    },
    "Freshwater Shrimp": {
        "common_name": "Giant Freshwater Prawn (Ulang)",
        "scientific_name": "Macrobrachium rosenbergii",
        "category": "crustacean_palaemonidae",
        "reference_source": "FAO Fisheries Technical Paper 428 (New, 2002); New & Valenti (2000)",
        "do_mg_l": {
            "critical_hypoxia": 4.0,
            "warning": 5.5,
            "optimal_min": 6.0,
            "explanation": "Demersal animals concentrated on bottom surfaces where oxygen depletion occurs first. Hypoxia leads to cannibalism of newly molted soft prawns."
        },
        "ph": {
            "critical_low": 6.0,
            "suboptimal_low": 6.5,
            "optimal_min": 6.8,
            "optimal_max": 8.5,
            "suboptimal_high": 9.0,
            "critical_high": 9.5,
            "explanation": "Acidic water inhibits exoskeleton hardening; pH > 9.0 exacerbates ammonia toxicity drastically."
        },
        "unionized_nh3_mg_l": {
            "warning": 0.02,
            "critical": 0.05,
            "explanation": "High toxicity in juveniles; acute LC50 of un-ionized ammonia is substantially lower than finfish."
        },
        "water_temp_c": {
            "min_tolerated": 18.0,
            "optimal_min": 27.0,
            "optimal_max": 31.0,
            "max_tolerated": 34.0,
            "explanation": "Strict tropical crustacean; optimal growth occurs strictly at 28-31°C."
        }
    },
    "Pangasius": {
        "common_name": "Striped Catfish / Tra",
        "scientific_name": "Pangasianodon hypophthalmus",
        "category": "catfish_finfish",
        "reference_source": "Phuong & Oanh (2010); NACA Better Management Practices",
        "do_mg_l": {
            "critical_hypoxia": 2.5,
            "warning": 3.8,
            "optimal_min": 4.5,
            "explanation": "Secondary air-breathing capability via vascularized swim bladder allows survival during nocturnal DO dips, but sustained hypoxia lowers feed conversion ratio (FCR)."
        },
        "ph": {
            "critical_low": 6.0,
            "suboptimal_low": 6.5,
            "optimal_min": 6.8,
            "optimal_max": 8.2,
            "suboptimal_high": 8.7,
            "critical_high": 9.2,
            "explanation": "Tolerates intensive stocking in earthen ponds across neutral to slightly alkaline waters."
        },
        "unionized_nh3_mg_l": {
            "warning": 0.04,
            "critical": 0.08,
            "explanation": "Intensive feeding produces high organic loading; un-ionized ammonia > 0.08 mg/L triggers fin rot and stress."
        },
        "water_temp_c": {
            "min_tolerated": 20.0,
            "optimal_min": 26.0,
            "optimal_max": 32.0,
            "max_tolerated": 36.0,
            "explanation": "Tropical riverine catfish; feeding halts below 22°C."
        }
    }
}

# General fallback reference for unrecognized/new custom species
FALLBACK_SPECIES_PROFILE = {
    "common_name": "General Freshwater Aquaculture Reference",
    "scientific_name": "Teleostei / Decapoda general baseline",
    "category": "generic_baseline",
    "reference_source": "Boyd & Tucker (1998) Water Quality in Ponds for Aquaculture",
    "do_mg_l": {
        "critical_hypoxia": 3.5,
        "warning": 5.0,
        "optimal_min": 5.5,
        "explanation": "Standard conservative baseline applied because no species-specific profile was matched."
    },
    "ph": {
        "critical_low": 6.0,
        "suboptimal_low": 6.8,
        "optimal_min": 7.0,
        "optimal_max": 8.5,
        "suboptimal_high": 9.0,
        "critical_high": 9.5,
        "explanation": "Standard safe freshwater range."
    },
    "unionized_nh3_mg_l": {
        "warning": 0.03,
        "critical": 0.06,
        "explanation": "Conservative threshold to prevent un-ionized ammonia toxicity in unidentified species."
    },
    "water_temp_c": {
        "min_tolerated": 18.0,
        "optimal_min": 25.0,
        "optimal_max": 31.0,
        "max_tolerated": 35.0,
        "explanation": "Typical tropical freshwater temperature band."
    }
}

def get_species_profile(species_name: str) -> tuple[Dict[str, Any], bool]:
    """
    Returns (profile, is_known_supported).
    Case-insensitive matching. If unknown, returns (FALLBACK_SPECIES_PROFILE, False).
    """
    if not species_name:
        return FALLBACK_SPECIES_PROFILE, False
    
    clean_name = species_name.strip()
    for key, profile in SPECIES_DATABASE.items():
        if key.lower() == clean_name.lower():
            return profile, True
            
    # Substring matching (e.g. "African Catfish" -> "Catfish", "Australian Crayfish" -> "Crayfish")
    for key, profile in SPECIES_DATABASE.items():
        if key.lower() in clean_name.lower() or clean_name.lower() in key.lower():
            return profile, True
            
    return FALLBACK_SPECIES_PROFILE, False

def combine_poly_species_profiles(species_list: List[str], primary_species: Optional[str] = None) -> Dict[str, Any]:
    """
    Computes conservative envelope for polyculture ponds (e.g. Tilapia + Freshwater Shrimp).
    The combined profile uses the MOST RESTRICTIVE threshold among all species in the pond.
    """
    if not species_list:
        return FALLBACK_SPECIES_PROFILE

    profiles = []
    known_flags = []
    for s in species_list:
        prof, is_known = get_species_profile(s)
        profiles.append(prof)
        known_flags.append(is_known)

    all_known = all(known_flags)
    primary_prof = None
    if primary_species:
        primary_prof, _ = get_species_profile(primary_species)
    else:
        primary_prof = profiles[0]

    # Strictest (safest) envelope:
    # Highest critical DO required, lowest allowed pH high, highest allowed pH low, lowest NH3 tolerance
    strictest_do_crit = max(p["do_mg_l"]["critical_hypoxia"] for p in profiles)
    strictest_do_warn = max(p["do_mg_l"]["warning"] for p in profiles)
    strictest_do_opt = max(p["do_mg_l"]["optimal_min"] for p in profiles)

    strictest_ph_crit_low = max(p["ph"]["critical_low"] for p in profiles)
    strictest_ph_sub_low = max(p["ph"]["suboptimal_low"] for p in profiles)
    strictest_ph_opt_min = max(p["ph"]["optimal_min"] for p in profiles)
    strictest_ph_opt_max = min(p["ph"]["optimal_max"] for p in profiles)
    strictest_ph_sub_high = min(p["ph"]["suboptimal_high"] for p in profiles)
    strictest_ph_crit_high = min(p["ph"]["critical_high"] for p in profiles)

    strictest_nh3_warn = min(p["unionized_nh3_mg_l"]["warning"] for p in profiles)
    strictest_nh3_crit = min(p["unionized_nh3_mg_l"]["critical"] for p in profiles)

    strictest_temp_min = max(p["water_temp_c"]["min_tolerated"] for p in profiles)
    strictest_temp_opt_min = max(p["water_temp_c"]["optimal_min"] for p in profiles)
    strictest_temp_opt_max = min(p["water_temp_c"]["optimal_max"] for p in profiles)
    strictest_temp_max = min(p["water_temp_c"]["max_tolerated"] for p in profiles)

    return {
        "common_name": f"Polyculture: {', '.join(species_list)}",
        "scientific_name": "Mixed Aquatic Assemblage",
        "is_polyculture": True,
        "is_supported": all_known,
        "primary_species": primary_species or species_list[0],
        "species_count": len(species_list),
        "reference_source": "Conservative Multi-Species Environmental Overlap (Boyd, 1998)",
        "do_mg_l": {
            "critical_hypoxia": strictest_do_crit,
            "warning": strictest_do_warn,
            "optimal_min": strictest_do_opt,
            "explanation": f"Conservative envelope protecting most oxygen-sensitive species in pond ({strictest_do_crit:.1f} mg/L threshold)."
        },
        "ph": {
            "critical_low": strictest_ph_crit_low,
            "suboptimal_low": strictest_ph_sub_low,
            "optimal_min": strictest_ph_opt_min,
            "optimal_max": strictest_ph_opt_max,
            "suboptimal_high": strictest_ph_sub_high,
            "critical_high": strictest_ph_crit_high,
            "explanation": f"Combined safe pH bracket between {strictest_ph_opt_min:.1f} and {strictest_ph_opt_max:.1f}."
        },
        "unionized_nh3_mg_l": {
            "warning": strictest_nh3_warn,
            "critical": strictest_nh3_crit,
            "explanation": f"Protected to the most ammonia-sensitive species tolerance ({strictest_nh3_crit:.3f} mg/L)."
        },
        "water_temp_c": {
            "min_tolerated": strictest_temp_min,
            "optimal_min": strictest_temp_opt_min,
            "optimal_max": strictest_temp_opt_max,
            "max_tolerated": strictest_temp_max,
            "explanation": "Optimal temperature window satisfying all co-cultured species."
        }
    }
