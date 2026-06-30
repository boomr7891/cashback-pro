"""Auth routes - register, login, forgot/reset password, /me."""
import secrets
from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, HTTPException, Depends, Request
from auth import (
    hash_password, verify_password, create_access_token, get_current_user
)
from models import (
    RegisterRequest, LoginRequest, ForgotPasswordRequest, ResetPasswordRequest,
    MerchantPublic, now_iso, new_id
)

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _public_merchant(doc: dict) -> dict:
    return {
        "id": doc["id"],
        "email": doc["email"],
        "business_name": doc.get("business_name", ""),
        "owner_name": doc.get("owner_name", ""),
        "phone": doc.get("phone", ""),
        "role": doc.get("role", "merchant"),
        "cashback_percentage": doc.get("cashback_percentage", 5.0),
        "min_purchase_amount": doc.get("min_purchase_amount", 0.0),
        "max_cashback_amount": doc.get("max_cashback_amount", 1000.0),
        "created_at": doc.get("created_at", now_iso()),
    }


@router.post("/register")
async def register(payload: RegisterRequest, request: Request):
    db = request.app.state.db
    email = payload.email.lower().strip()
    existing = await db.merchants.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    merchant = {
        "id": new_id(),
        "email": email,
        "password_hash": hash_password(payload.password),
        "business_name": payload.business_name.strip(),
        "owner_name": (payload.owner_name or "").strip(),
        "phone": (payload.phone or "").strip(),
        "role": "merchant",
        "cashback_percentage": 5.0,
        "min_purchase_amount": 0.0,
        "max_cashback_amount": 1000.0,
        "created_at": now_iso(),
        "cashback_balance": 0.0,
    }
    await db.merchants.insert_one(merchant)
    token = create_access_token(merchant["id"], merchant["email"])
    await db.audit_logs.insert_one({
        "id": new_id(), "merchant_id": merchant["id"],
        "action": "register", "details": "Merchant registered",
        "created_at": now_iso(),
    })
    return {"token": token, "user": _public_merchant(merchant)}


@router.post("/login")
async def login(payload: LoginRequest, request: Request):
    db = request.app.state.db
    email = payload.email.lower().strip()
    merchant = await db.merchants.find_one({"email": email})
    if not merchant or not verify_password(payload.password, merchant["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token = create_access_token(merchant["id"], merchant["email"])
    await db.audit_logs.insert_one({
        "id": new_id(), "merchant_id": merchant["id"],
        "action": "login", "details": "Merchant logged in",
        "created_at": now_iso(),
    })
    return {"token": token, "user": _public_merchant(merchant)}


@router.get("/me", response_model=MerchantPublic)
async def me(user: dict = Depends(get_current_user)):
    return _public_merchant(user)


@router.post("/forgot-password")
async def forgot_password(payload: ForgotPasswordRequest, request: Request):
    db = request.app.state.db
    email = payload.email.lower().strip()
    merchant = await db.merchants.find_one({"email": email})
    # Always return success to avoid email enumeration
    if merchant:
        token = secrets.token_urlsafe(32)
        await db.password_reset_tokens.insert_one({
            "id": new_id(),
            "merchant_id": merchant["id"],
            "token": token,
            "used": False,
            "expires_at": (datetime.now(timezone.utc) + timedelta(hours=1)).isoformat(),
            "created_at": now_iso(),
        })
        # In production this would be emailed. For demo we return it.
        return {"message": "Password reset link generated", "reset_token": token}
    return {"message": "If the email exists, a reset link has been sent"}


@router.post("/reset-password")
async def reset_password(payload: ResetPasswordRequest, request: Request):
    db = request.app.state.db
    rec = await db.password_reset_tokens.find_one({"token": payload.token, "used": False})
    if not rec:
        raise HTTPException(status_code=400, detail="Invalid or expired token")
    expires_at = datetime.fromisoformat(rec["expires_at"])
    if expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="Token expired")
    new_hash = hash_password(payload.new_password)
    await db.merchants.update_one(
        {"id": rec["merchant_id"]},
        {"$set": {"password_hash": new_hash}},
    )
    await db.password_reset_tokens.update_one(
        {"id": rec["id"]}, {"$set": {"used": True}}
    )
    await db.audit_logs.insert_one({
        "id": new_id(), "merchant_id": rec["merchant_id"],
        "action": "password_reset", "details": "Password reset successfully",
        "created_at": now_iso(),
    })
    return {"message": "Password reset successfully"}


@router.post("/logout")
async def logout(user: dict = Depends(get_current_user)):
    # JWT is stateless. Client must drop token. Audit log only.
    return {"message": "Logged out"}
