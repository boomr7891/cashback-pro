"""CashBack Pro - Merchant Dashboard API."""
from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

import os
import logging
from fastapi import FastAPI
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient

from routes_auth import router as auth_router
from routes_app import router as app_router, webhook_router
from seed import seed_demo

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger("cashback_pro")

mongo_url = os.environ["MONGO_URL"]
db_name = os.environ["DB_NAME"]
client = AsyncIOMotorClient(mongo_url)
db = client[db_name]

app = FastAPI(title="CashBack Pro API", version="1.0.0")
app.state.db = db

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(app_router)
app.include_router(webhook_router)


@app.get("/api/")
async def root():
    return {"name": "CashBack Pro API", "status": "ok"}


@app.get("/api/health")
async def health():
    return {"status": "ok"}


@app.on_event("startup")
async def on_startup():
    await db.merchants.create_index("email", unique=True)
    await db.merchants.create_index("id", unique=True)
    await db.transactions.create_index([("merchant_id", 1), ("created_at", -1)])
    await db.customers.create_index([("merchant_id", 1), ("key", 1)], unique=True)
    await db.notifications.create_index([("merchant_id", 1), ("created_at", -1)])
    await db.audit_logs.create_index([("merchant_id", 1), ("created_at", -1)])
    await db.payouts.create_index([("merchant_id", 1), ("created_at", -1)])
    try:
        await seed_demo(db)
    except Exception as e:
        logger.exception("Seed failed: %s", e)


@app.on_event("shutdown")
async def on_shutdown():
    client.close()
