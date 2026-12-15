from fastapi import APIRouter, HTTPException, status, Depends
import uuid
from app.database import get_db
from app.models import SpeciesCreateRequest
from app.auth import get_optional_user
from app.species_database import SPECIES_DATABASE

router = APIRouter(prefix="/api/species", tags=["species"])

@router.get("")
def list_species():
    """Lists all available aquatic species in the catalog (verified FAO & user-custom)."""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            SELECT species_id, common_name, scientific_name, category, reference_source,
                   do_crit_hypoxia, do_warning, do_optimal_min,
                   ph_crit_low, ph_suboptimal_low, ph_optimal_min, ph_optimal_max, ph_suboptimal_high, ph_crit_high,
                   nh3_warning, nh3_critical,
                   temp_min_tolerated, temp_optimal_min, temp_optimal_max, temp_max_tolerated,
                   is_system_verified
            FROM species_catalog
            ORDER BY is_system_verified DESC, common_name ASC;
        """)
        rows = cursor.fetchall()
        return {"status": "success", "count": len(rows), "data": rows}

@router.get("/{species_name}")
def get_species_details(species_name: str):
    """Retrieves full biological reference range for a specific species."""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            SELECT * FROM species_catalog 
            WHERE LOWER(common_name) = LOWER(?) OR LOWER(species_id) = LOWER(?);
        """, (species_name, species_name))
        row = cursor.fetchone()
        if not row:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Species '{species_name}' not found in catalog. Users can add custom species via POST /api/species."
            )
        return {"status": "success", "data": row}

@router.post("", status_code=status.HTTP_201_CREATED)
def add_custom_species(req: SpeciesCreateRequest, user: dict = Depends(get_optional_user)):
    """Allows users to register a new aquatic species with customized reference ranges."""
    species_id = f"custom_{str(uuid.uuid4())[:8]}"
    creator_id = user["sub"] if user else None

    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT species_id FROM species_catalog WHERE LOWER(common_name) = LOWER(?);", (req.common_name.strip(),))
        if cursor.fetchone():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Species '{req.common_name}' already exists in the catalog."
            )

        cursor.execute("""
            INSERT INTO species_catalog (
                species_id, common_name, scientific_name, category, reference_source,
                do_crit_hypoxia, do_warning, do_optimal_min,
                ph_crit_low, ph_suboptimal_low, ph_optimal_min, ph_optimal_max, ph_suboptimal_high, ph_crit_high,
                nh3_warning, nh3_critical,
                temp_min_tolerated, temp_optimal_min, temp_optimal_max, temp_max_tolerated,
                is_system_verified, created_by
            ) VALUES (
                ?, ?, ?, ?, ?,
                ?, ?, ?,
                ?, ?, ?, ?, ?, ?,
                ?, ?,
                ?, ?, ?, ?,
                0, ?
            );
        """, (
            species_id, req.common_name.strip(), req.scientific_name, req.category, req.reference_source,
            req.do_crit_hypoxia, req.do_warning, req.do_optimal_min,
            req.ph_crit_low, req.ph_suboptimal_low, req.ph_optimal_min, req.ph_optimal_max, req.ph_suboptimal_high, req.ph_crit_high,
            req.nh3_warning, req.nh3_critical,
            req.temp_min_tolerated, req.temp_optimal_min, req.temp_optimal_max, req.temp_max_tolerated,
            creator_id
        ))

        return {
            "status": "success",
            "message": f"Custom aquatic species '{req.common_name}' added to catalog.",
            "species_id": species_id,
            "is_system_verified": False,
            "disclosure": "Preliminary user-defined reference profile active. ML training will incorporate observations as telemetry accumulates."
        }
