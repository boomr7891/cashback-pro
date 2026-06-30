"""Pydantic models for CashBack Pro."""
from datetime import datetime, timezone
from typing import Optional, List
from pydantic import BaseModel, EmailStr, Field, ConfigDict
import uuid


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def new_id() -> str:
    return str(uuid.uuid4())


# ----- Auth -----
class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    business_name: str = Field(min_length=2)
    owner_name: Optional[str] = ""
    phone: Optional[str] = ""


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str = Field(min_length=6)


class MerchantPublic(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    email: EmailStr
    business_name: str
    owner_name: Optional[str] = ""
    phone: Optional[str] = ""
    role: str = "merchant"
    cashback_percentage: float = 5.0
    min_purchase_amount: float = 0.0
    max_cashback_amount: float = 1000.0
    created_at: str


# ----- Cashback Settings -----
class CashbackSettingsUpdate(BaseModel):
    cashback_percentage: float = Field(ge=0, le=100)
    min_purchase_amount: float = Field(ge=0)
    max_cashback_amount: float = Field(ge=0)


# ----- Transaction -----
class TransactionCreate(BaseModel):
    customer_name: str
    customer_phone: Optional[str] = ""
    customer_email: Optional[EmailStr] = None
    amount: float = Field(gt=0)
    payment_method: str = "qr"  # qr, card, cash, upi
    notes: Optional[str] = ""


class WebhookTransactionPayload(BaseModel):
    merchant_id: str
    customer_name: str
    customer_phone: Optional[str] = ""
    customer_email: Optional[str] = None
    amount: float
    payment_method: str = "qr"
    external_ref: Optional[str] = ""


# ----- Profile -----
class ProfileUpdate(BaseModel):
    business_name: Optional[str] = None
    owner_name: Optional[str] = None
    phone: Optional[str] = None


# ----- Payouts -----
class PayoutCreate(BaseModel):
    amount: float = Field(gt=0)
    method: str = "bank_transfer"  # bank_transfer, upi, paypal
    destination: str
