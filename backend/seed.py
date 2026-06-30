"""Seed demo merchant + sample data."""
import os
import random
from datetime import datetime, timezone, timedelta
from auth import hash_password
from models import now_iso, new_id


SAMPLE_CUSTOMERS = [
    ("Aarav Patel", "9810000001", "aarav@example.com"),
    ("Priya Sharma", "9810000002", "priya@example.com"),
    ("Rohan Verma", "9810000003", "rohan@example.com"),
    ("Anika Iyer", "9810000004", "anika@example.com"),
    ("Vikram Singh", "9810000005", "vikram@example.com"),
    ("Meera Kapoor", "9810000006", "meera@example.com"),
    ("Karan Mehta", "9810000007", "karan@example.com"),
    ("Diya Nair", "9810000008", "diya@example.com"),
]
METHODS = ["qr", "upi", "card", "cash"]


async def seed_demo(db):
    """Idempotent: only seeds if demo merchant has no transactions yet."""
    email = os.environ.get("DEMO_EMAIL", "demo@merchant.com")
    password = os.environ.get("DEMO_PASSWORD", "Demo@123")
    business_name = os.environ.get("DEMO_BUSINESS_NAME", "Demo Sweet Shop")

    merchant = await db.merchants.find_one({"email": email})
    if not merchant:
        merchant = {
            "id": new_id(),
            "email": email,
            "password_hash": hash_password(password),
            "business_name": business_name,
            "owner_name": "Demo Owner",
            "phone": "9999999999",
            "role": "merchant",
            "cashback_percentage": 5.0,
            "min_purchase_amount": 100.0,
            "max_cashback_amount": 500.0,
            "cashback_balance": 0.0,
            "created_at": now_iso(),
        }
        await db.merchants.insert_one(merchant)
        print(f"[seed] Created demo merchant: {email}")
    else:
        # Sync password in case it changed
        await db.merchants.update_one(
            {"id": merchant["id"]},
            {"$set": {"password_hash": hash_password(password)}},
        )

    # Skip transactions if already seeded
    tx_count = await db.transactions.count_documents({"merchant_id": merchant["id"]})
    if tx_count > 0:
        print(f"[seed] Demo merchant already has {tx_count} transactions. Skipping data seed.")
        return

    rng = random.Random(42)
    txs = []
    customers_state = {}
    total_cashback = 0.0
    notifications = []

    for day_back in range(45, -1, -1):
        day_count = rng.randint(2, 12)
        for _ in range(day_count):
            cust = rng.choice(SAMPLE_CUSTOMERS)
            amount = round(rng.uniform(150, 2500), 2)
            cashback = round(min(amount * 0.05, 500.0), 2) if amount >= 100 else 0.0
            method = rng.choice(METHODS)
            created = datetime.now(timezone.utc) - timedelta(
                days=day_back, hours=rng.randint(0, 23), minutes=rng.randint(0, 59)
            )
            tx = {
                "id": new_id(),
                "merchant_id": merchant["id"],
                "customer_name": cust[0],
                "customer_phone": cust[1],
                "customer_email": cust[2],
                "amount": amount,
                "cashback": cashback,
                "payment_method": method,
                "notes": "",
                "external_ref": "",
                "status": "completed",
                "created_at": created.isoformat(),
            }
            txs.append(tx)
            total_cashback += cashback

            key = cust[1]
            if key in customers_state:
                customers_state[key]["total_spent"] += amount
                customers_state[key]["total_cashback"] += cashback
                customers_state[key]["visits"] += 1
                customers_state[key]["last_visit"] = max(customers_state[key]["last_visit"], tx["created_at"])
            else:
                customers_state[key] = {
                    "id": new_id(),
                    "merchant_id": merchant["id"],
                    "key": key,
                    "name": cust[0],
                    "phone": cust[1],
                    "email": cust[2],
                    "total_spent": amount,
                    "total_cashback": cashback,
                    "visits": 1,
                    "first_visit": tx["created_at"],
                    "last_visit": tx["created_at"],
                }

    if txs:
        await db.transactions.insert_many(txs)
    if customers_state:
        await db.customers.insert_many(list(customers_state.values()))

    notifications = [
        {"id": new_id(), "merchant_id": merchant["id"], "title": "Welcome to CashBack Pro",
         "message": "Your dashboard is ready. Explore your sales and customer insights.",
         "type": "system", "read": False, "created_at": now_iso()},
        {"id": new_id(), "merchant_id": merchant["id"], "title": "Cashback program activated",
         "message": "5% cashback is live for purchases above ₹100.",
         "type": "system", "read": False, "created_at": now_iso()},
    ]
    await db.notifications.insert_many(notifications)

    await db.audit_logs.insert_one({
        "id": new_id(), "merchant_id": merchant["id"],
        "action": "seed", "details": f"Seeded {len(txs)} transactions and {len(customers_state)} customers",
        "created_at": now_iso(),
    })

    # Update cashback balance
    await db.merchants.update_one(
        {"id": merchant["id"]},
        {"$set": {"cashback_balance": round(total_cashback, 2)}},
    )
    print(f"[seed] Seeded {len(txs)} transactions, {len(customers_state)} customers, cashback ₹{total_cashback:.2f}")
