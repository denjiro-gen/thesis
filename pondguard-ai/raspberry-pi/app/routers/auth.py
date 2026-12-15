from fastapi import APIRouter, HTTPException, status, Depends
import uuid
from app.database import get_db
from app.models import UserRegisterRequest, UserLoginRequest, AuthResponse
from app.auth import hash_password, verify_password, create_access_token, get_current_user

router = APIRouter(prefix="/api/auth", tags=["auth"])

@router.post("/register", status_code=status.HTTP_201_CREATED, response_model=AuthResponse)
def register_user(req: UserRegisterRequest):
    """
    Registers a new user with strictly:
    - full_name
    - username (unique)
    - password (hashed via bcrypt)
    """
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT id FROM users WHERE username = ?;", (req.username.lower(),))
        if cursor.fetchone():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Username '{req.username}' is already taken. Please choose another username."
            )

        user_id = str(uuid.uuid4())
        pwd_hash = hash_password(req.password)

        cursor.execute("""
            INSERT INTO users (id, username, full_name, password_hash, role)
            VALUES (?, ?, ?, ?, 'farmer');
        """, (user_id, req.username.lower(), req.full_name, pwd_hash))

        token = create_access_token(user_id=user_id, username=req.username.lower(), full_name=req.full_name)

        return {
            "status": "success",
            "token": token,
            "user": {
                "id": user_id,
                "username": req.username.lower(),
                "full_name": req.full_name,
                "role": "farmer"
            }
        }

@router.post("/login", response_model=AuthResponse)
def login_user(req: UserLoginRequest):
    """Authenticates username and password, returning JWT access token."""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT id, username, full_name, password_hash, role FROM users WHERE username = ?;", (req.username.lower(),))
        user = cursor.fetchone()

        if not user or not verify_password(req.password, user["password_hash"]):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid username or password."
            )

        token = create_access_token(user_id=user["id"], username=user["username"], full_name=user["full_name"])

        return {
            "status": "success",
            "token": token,
            "user": {
                "id": user["id"],
                "username": user["username"],
                "full_name": user["full_name"],
                "role": user["role"]
            }
        }

@router.get("/me")
def get_current_user_profile(user: dict = Depends(get_current_user)):
    """Returns currently authenticated user profile."""
    return {"status": "success", "user": user}
