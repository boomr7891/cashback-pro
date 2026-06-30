"""Business routes - dashboard, transactions, customers, cashback, payouts, reports, notifications, profile, webhook."""
import csv
import io
from datetime import datetime, timezone, timedelta
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import StreamingResponse

from auth import get_current_user
from models import (
    TransactionCreate, WebhookTransactionPayload, ProfileUpdate,
    CashbackSettingsUpdate, PayoutCreate, now_iso, new_id,
)

router = APIRouter(prefix="/api", tags=["app"])


# ---------- Helpers ----------
def _parse_iso(dt_str: str) -> datetime:
    return datetime.fromisoformat(dt_str.replace("Z", "+00:00"))


async def _create_transaction(db, merchant: dict, customer_name: str,
                              customer_phone: str, customer_email: Optional[str],
                              amount: float, payment_method: str, notes: str = "",
                              external_ref: str = "") -> dict:
    cb_pct = float(merchant.get("cashback_percentage", 5.0))
    min_amt = float(merchant.get("min_purchase_amount", 0.0))
    max_cb = float(merchant.get("max_cashback_amount", 1000.0))
    cashback = 0.0
    if amount >= min_amt:
        cashback = min(amount * (cb_pct / 100.0), max_cb)
    tx = {
        "id": new_id(),
        "merchant_id": merchant["id"],
        "customer_name": customer_name,
        "customer_phone": customer_phone or "",
        "customer_email": (customer_email or "").lower() if customer_email else "",
        "amount": float(amount),
        "cashback": round(cashback, 2),
        "payment_method": payment_method,
        "notes": notes or "",
        "external_ref": external_ref or "",
        "status": "completed",
        "created_at": now_iso(),
    }
    await db.transactions.insert_one(tx)
    tx.pop("_id", None)

    # Update/insert customer
    customer_key = (customer_phone or "").strip() or (customer_email or "").strip().lower() or customer_name.strip().lower()
    if customer_key:
        existing = await db.customers.find_one({
            "merchant_id": merchant["id"], "key": customer_key
        })
        if existing:
            await db.customers.update_one(
                {"id": existing["id"]},
                {"$inc": {"total_spent": amount, "total_cashback": cashback, "visits": 1},
                 "$set": {"last_visit": now_iso(), "name": customer_name}},
            )
        else:
            await db.customers.insert_one({
                "id": new_id(),
                "merchant_id": merchant["id"],
                "key": customer_key,
                "name": customer_name,
                "phone": customer_phone or "",
                "email": (customer_email or "").lower() if customer_email else "",
                "total_spent": float(amount),
                "total_cashback": cashback,
                "visits": 1,
                "first_visit": now_iso(),
                "last_visit": now_iso(),
            })

    # Update merchant cashback balance
    await db.merchants.update_one(
        {"id": merchant["id"]},
        {"$inc": {"cashback_balance": cashback}},
    )

    # Notification
    await db.notifications.insert_one({
        "id": new_id(),
        "merchant_id": merchant["id"],
        "title": "New transaction",
        "message": f"{customer_name} purchased ₹{amount:.2f}, earned ₹{cashback:.2f} cashback.",
        "type": "transaction",
        "read": False,
        "created_at": now_iso(),
    })
    return tx


# ---------- Dashboard ----------
@router.get("/dashboard/summary")
async def dashboard_summary(request: Request, user: dict = Depends(get_current_user)):
    db = request.app.state.db
    merchant_id = user["id"]
    today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    today_iso = today_start.isoformat()

    today_txs = await db.transactions.find(
        {"merchant_id": merchant_id, "created_at": {"$gte": today_iso}}, {"_id": 0}
    ).to_list(10000)
    today_sales = sum(t["amount"] for t in today_txs)
    today_cashback = sum(t["cashback"] for t in today_txs)

    total_tx = await db.transactions.count_documents({"merchant_id": merchant_id})
    total_customers = await db.customers.count_documents({"merchant_id": merchant_id})

    # Yesterday for delta
    yest_start = today_start - timedelta(days=1)
    yest_txs = await db.transactions.find(
        {"merchant_id": merchant_id,
         "created_at": {"$gte": yest_start.isoformat(), "$lt": today_iso}}, {"_id": 0}
    ).to_list(10000)
    yest_sales = sum(t["amount"] for t in yest_txs)

    delta = 0.0
    if yest_sales > 0:
        delta = ((today_sales - yest_sales) / yest_sales) * 100
    elif today_sales > 0:
        delta = 100.0

    fresh_merchant = await db.merchants.find_one({"id": merchant_id}, {"_id": 0, "password_hash": 0})

    return {
        "today_sales": round(today_sales, 2),
        "today_cashback": round(today_cashback, 2),
        "today_transactions": len(today_txs),
        "total_transactions": total_tx,
        "total_customers": total_customers,
        "cashback_balance": round(fresh_merchant.get("cashback_balance", 0.0), 2),
        "sales_delta_pct": round(delta, 1),
    }


@router.get("/dashboard/sales-chart")
async def sales_chart(request: Request, days: int = Query(7, ge=1, le=365),
                      user: dict = Depends(get_current_user)):
    db = request.app.state.db
    merchant_id = user["id"]
    end = datetime.now(timezone.utc).replace(hour=23, minute=59, second=59, microsecond=0)
    start = (end - timedelta(days=days - 1)).replace(hour=0, minute=0, second=0, microsecond=0)
    txs = await db.transactions.find(
        {"merchant_id": merchant_id, "created_at": {"$gte": start.isoformat()}}, {"_id": 0}
    ).to_list(100000)

    buckets = {}
    for i in range(days):
        d = (start + timedelta(days=i)).date().isoformat()
        buckets[d] = 0.0
    for t in txs:
        d = _parse_iso(t["created_at"]).date().isoformat()
        if d in buckets:
            buckets[d] += t["amount"]

    return {"series": [{"date": d, "sales": round(v, 2)} for d, v in buckets.items()]}


@router.get("/dashboard/cashback-chart")
async def cashback_chart(request: Request, days: int = Query(7, ge=1, le=365),
                         user: dict = Depends(get_current_user)):
    db = request.app.state.db
    merchant_id = user["id"]
    end = datetime.now(timezone.utc).replace(hour=23, minute=59, second=59, microsecond=0)
    start = (end - timedelta(days=days - 1)).replace(hour=0, minute=0, second=0, microsecond=0)
    txs = await db.transactions.find(
        {"merchant_id": merchant_id, "created_at": {"$gte": start.isoformat()}}, {"_id": 0}
    ).to_list(100000)

    buckets = {}
    for i in range(days):
        d = (start + timedelta(days=i)).date().isoformat()
        buckets[d] = 0.0
    for t in txs:
        d = _parse_iso(t["created_at"]).date().isoformat()
        if d in buckets:
            buckets[d] += t["cashback"]

    return {"series": [{"date": d, "cashback": round(v, 2)} for d, v in buckets.items()]}


# ---------- Transactions ----------
@router.get("/transactions")
async def list_transactions(
    request: Request,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=200),
    search: Optional[str] = None,
    payment_method: Optional[str] = None,
    user: dict = Depends(get_current_user),
):
    db = request.app.state.db
    query = {"merchant_id": user["id"]}
    if payment_method and payment_method != "all":
        query["payment_method"] = payment_method
    if search:
        s = search.strip()
        query["$or"] = [
            {"customer_name": {"$regex": s, "$options": "i"}},
            {"customer_phone": {"$regex": s, "$options": "i"}},
            {"customer_email": {"$regex": s, "$options": "i"}},
            {"external_ref": {"$regex": s, "$options": "i"}},
        ]
    total = await db.transactions.count_documents(query)
    cursor = db.transactions.find(query, {"_id": 0}).sort("created_at", -1).skip((page - 1) * limit).limit(limit)
    items = await cursor.to_list(limit)
    return {"items": items, "total": total, "page": page, "limit": limit,
            "pages": max(1, (total + limit - 1) // limit)}


@router.post("/transactions")
async def create_transaction(payload: TransactionCreate, request: Request,
                             user: dict = Depends(get_current_user)):
    db = request.app.state.db
    merchant = await db.merchants.find_one({"id": user["id"]})
    tx = await _create_transaction(
        db, merchant,
        customer_name=payload.customer_name,
        customer_phone=payload.customer_phone or "",
        customer_email=payload.customer_email,
        amount=payload.amount,
        payment_method=payload.payment_method,
        notes=payload.notes or "",
    )
    await db.audit_logs.insert_one({
        "id": new_id(), "merchant_id": merchant["id"],
        "action": "create_transaction",
        "details": f"Transaction {tx['id']} for ₹{payload.amount}",
        "created_at": now_iso(),
    })
    return tx


# ---------- Customers ----------
@router.get("/customers")
async def list_customers(
    request: Request,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=200),
    search: Optional[str] = None,
    user: dict = Depends(get_current_user),
):
    db = request.app.state.db
    query = {"merchant_id": user["id"]}
    if search:
        s = search.strip()
        query["$or"] = [
            {"name": {"$regex": s, "$options": "i"}},
            {"phone": {"$regex": s, "$options": "i"}},
            {"email": {"$regex": s, "$options": "i"}},
        ]
    total = await db.customers.count_documents(query)
    cursor = db.customers.find(query, {"_id": 0}).sort("total_spent", -1).skip((page - 1) * limit).limit(limit)
    items = await cursor.to_list(limit)
    return {"items": items, "total": total, "page": page, "limit": limit,
            "pages": max(1, (total + limit - 1) // limit)}


# ---------- Cashback Settings ----------
@router.get("/cashback/settings")
async def get_cashback_settings(user: dict = Depends(get_current_user)):
    return {
        "cashback_percentage": user.get("cashback_percentage", 5.0),
        "min_purchase_amount": user.get("min_purchase_amount", 0.0),
        "max_cashback_amount": user.get("max_cashback_amount", 1000.0),
    }


@router.put("/cashback/settings")
async def update_cashback_settings(payload: CashbackSettingsUpdate, request: Request,
                                   user: dict = Depends(get_current_user)):
    db = request.app.state.db
    update = {
        "cashback_percentage": payload.cashback_percentage,
        "min_purchase_amount": payload.min_purchase_amount,
        "max_cashback_amount": payload.max_cashback_amount,
    }
    await db.merchants.update_one({"id": user["id"]}, {"$set": update})
    await db.audit_logs.insert_one({
        "id": new_id(), "merchant_id": user["id"],
        "action": "update_cashback_settings",
        "details": f"Cashback updated: {payload.cashback_percentage}% (min ₹{payload.min_purchase_amount}, max ₹{payload.max_cashback_amount})",
        "created_at": now_iso(),
    })
    return update


# ---------- Profile ----------
@router.get("/profile")
async def get_profile(user: dict = Depends(get_current_user)):
    return user


@router.put("/profile")
async def update_profile(payload: ProfileUpdate, request: Request,
                         user: dict = Depends(get_current_user)):
    db = request.app.state.db
    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    if updates:
        await db.merchants.update_one({"id": user["id"]}, {"$set": updates})
        await db.audit_logs.insert_one({
            "id": new_id(), "merchant_id": user["id"],
            "action": "update_profile",
            "details": "Profile updated",
            "created_at": now_iso(),
        })
    merchant = await db.merchants.find_one({"id": user["id"]}, {"_id": 0, "password_hash": 0})
    return merchant


# ---------- Payouts ----------
@router.get("/payouts")
async def list_payouts(request: Request, user: dict = Depends(get_current_user)):
    db = request.app.state.db
    items = await db.payouts.find({"merchant_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(500)
    fresh = await db.merchants.find_one({"id": user["id"]}, {"_id": 0})
    return {"items": items, "available_balance": round(fresh.get("cashback_balance", 0.0), 2)}


@router.post("/payouts")
async def create_payout(payload: PayoutCreate, request: Request,
                        user: dict = Depends(get_current_user)):
    db = request.app.state.db
    merchant = await db.merchants.find_one({"id": user["id"]})
    bal = float(merchant.get("cashback_balance", 0.0))
    if payload.amount > bal:
        raise HTTPException(status_code=400, detail=f"Insufficient balance. Available ₹{bal:.2f}")
    payout = {
        "id": new_id(),
        "merchant_id": user["id"],
        "amount": payload.amount,
        "method": payload.method,
        "destination": payload.destination,
        "status": "processing",
        "created_at": now_iso(),
    }
    await db.payouts.insert_one(payout)
    payout.pop("_id", None)
    await db.merchants.update_one(
        {"id": user["id"]}, {"$inc": {"cashback_balance": -payload.amount}}
    )
    await db.audit_logs.insert_one({
        "id": new_id(), "merchant_id": user["id"],
        "action": "request_payout",
        "details": f"Payout ₹{payload.amount} via {payload.method}",
        "created_at": now_iso(),
    })
    await db.notifications.insert_one({
        "id": new_id(), "merchant_id": user["id"],
        "title": "Payout requested",
        "message": f"Payout of ₹{payload.amount:.2f} via {payload.method} is processing.",
        "type": "payout", "read": False, "created_at": now_iso(),
    })
    return payout


# ---------- Reports ----------
@router.get("/reports/summary")
async def reports_summary(
    request: Request,
    days: int = Query(30, ge=1, le=365),
    user: dict = Depends(get_current_user),
):
    db = request.app.state.db
    start = (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()
    txs = await db.transactions.find(
        {"merchant_id": user["id"], "created_at": {"$gte": start}}, {"_id": 0}
    ).to_list(100000)
    total_sales = sum(t["amount"] for t in txs)
    total_cashback = sum(t["cashback"] for t in txs)
    total_tx = len(txs)
    avg_tx = (total_sales / total_tx) if total_tx else 0.0

    # By payment method
    by_method = {}
    for t in txs:
        m = t.get("payment_method", "other")
        by_method[m] = by_method.get(m, 0) + t["amount"]
    method_breakdown = [{"method": k, "amount": round(v, 2)} for k, v in by_method.items()]

    # Top customers
    by_customer = {}
    for t in txs:
        k = t.get("customer_name", "Unknown")
        by_customer[k] = by_customer.get(k, 0) + t["amount"]
    top_customers = sorted(
        [{"name": k, "amount": round(v, 2)} for k, v in by_customer.items()],
        key=lambda x: x["amount"], reverse=True
    )[:5]

    return {
        "days": days,
        "total_sales": round(total_sales, 2),
        "total_cashback": round(total_cashback, 2),
        "total_transactions": total_tx,
        "avg_transaction": round(avg_tx, 2),
        "method_breakdown": method_breakdown,
        "top_customers": top_customers,
    }


@router.get("/reports/export/csv")
async def export_csv(request: Request, days: int = Query(30, ge=1, le=365),
                     user: dict = Depends(get_current_user)):
    db = request.app.state.db
    start = (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()
    txs = await db.transactions.find(
        {"merchant_id": user["id"], "created_at": {"$gte": start}}, {"_id": 0}
    ).sort("created_at", -1).to_list(100000)

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["Date", "Transaction ID", "Customer", "Phone", "Email",
                     "Amount", "Cashback", "Payment Method", "Status"])
    for t in txs:
        writer.writerow([
            t.get("created_at", ""), t.get("id", ""), t.get("customer_name", ""),
            t.get("customer_phone", ""), t.get("customer_email", ""),
            t.get("amount", 0), t.get("cashback", 0),
            t.get("payment_method", ""), t.get("status", ""),
        ])
    buf.seek(0)
    fname = f"transactions-{datetime.now().strftime('%Y%m%d')}.csv"
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{fname}"'},
    )


@router.get("/reports/export/pdf")
async def export_pdf(request: Request, days: int = Query(30, ge=1, le=365),
                     user: dict = Depends(get_current_user)):
    from reportlab.lib.pagesizes import A4
    from reportlab.lib import colors
    from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
    from reportlab.platypus import (
        SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
    )
    from reportlab.lib.units import cm

    db = request.app.state.db
    start = (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()
    txs = await db.transactions.find(
        {"merchant_id": user["id"], "created_at": {"$gte": start}}, {"_id": 0}
    ).sort("created_at", -1).to_list(10000)
    total_sales = sum(t["amount"] for t in txs)
    total_cashback = sum(t["cashback"] for t in txs)

    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, topMargin=2 * cm, bottomMargin=2 * cm)
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle("title", parent=styles["Title"], textColor=colors.HexColor("#0F172A"))
    h_style = ParagraphStyle("h", parent=styles["Heading2"], textColor=colors.HexColor("#10B981"))

    story = []
    story.append(Paragraph("CashBack Pro - Sales Report", title_style))
    story.append(Spacer(1, 0.3 * cm))
    story.append(Paragraph(
        f"Merchant: {user.get('business_name', '')} | Period: last {days} days | "
        f"Generated: {datetime.now().strftime('%Y-%m-%d %H:%M')}",
        styles["Normal"]
    ))
    story.append(Spacer(1, 0.6 * cm))
    story.append(Paragraph("Summary", h_style))
    summary_data = [
        ["Total Sales", f"Rs {total_sales:,.2f}"],
        ["Total Cashback", f"Rs {total_cashback:,.2f}"],
        ["Transactions", str(len(txs))],
        ["Avg Ticket", f"Rs {(total_sales / len(txs) if txs else 0):,.2f}"],
    ]
    summary_table = Table(summary_data, colWidths=[5 * cm, 5 * cm])
    summary_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#F8FAFC")),
        ("TEXTCOLOR", (0, 0), (-1, -1), colors.HexColor("#0F172A")),
        ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
        ("INNERGRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#E2E8F0")),
        ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
        ("PADDING", (0, 0), (-1, -1), 8),
    ]))
    story.append(summary_table)
    story.append(Spacer(1, 0.6 * cm))

    story.append(Paragraph("Recent Transactions", h_style))
    data = [["Date", "Customer", "Amount", "Cashback", "Method"]]
    for t in txs[:50]:
        data.append([
            (t.get("created_at", "")[:10]),
            t.get("customer_name", ""),
            f"Rs {t.get('amount', 0):,.2f}",
            f"Rs {t.get('cashback', 0):,.2f}",
            t.get("payment_method", ""),
        ])
    tx_table = Table(data, colWidths=[3 * cm, 5 * cm, 3 * cm, 3 * cm, 3 * cm])
    tx_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#10B981")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
        ("INNERGRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#E2E8F0")),
        ("PADDING", (0, 0), (-1, -1), 6),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
    ]))
    story.append(tx_table)

    doc.build(story)
    buf.seek(0)
    fname = f"cashback-report-{datetime.now().strftime('%Y%m%d')}.pdf"
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{fname}"'},
    )


# ---------- Notifications ----------
@router.get("/notifications")
async def list_notifications(request: Request, user: dict = Depends(get_current_user)):
    db = request.app.state.db
    items = await db.notifications.find(
        {"merchant_id": user["id"]}, {"_id": 0}
    ).sort("created_at", -1).limit(100).to_list(100)
    unread = await db.notifications.count_documents({"merchant_id": user["id"], "read": False})
    return {"items": items, "unread": unread}


@router.post("/notifications/{notification_id}/read")
async def mark_notification_read(notification_id: str, request: Request,
                                 user: dict = Depends(get_current_user)):
    db = request.app.state.db
    res = await db.notifications.update_one(
        {"id": notification_id, "merchant_id": user["id"]},
        {"$set": {"read": True}},
    )
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Notification not found")
    return {"message": "Marked as read"}


@router.post("/notifications/read-all")
async def mark_all_read(request: Request, user: dict = Depends(get_current_user)):
    db = request.app.state.db
    await db.notifications.update_many(
        {"merchant_id": user["id"], "read": False},
        {"$set": {"read": True}},
    )
    return {"message": "All marked as read"}


# ---------- Audit Log ----------
@router.get("/audit-logs")
async def list_audit_logs(
    request: Request,
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=200),
    user: dict = Depends(get_current_user),
):
    db = request.app.state.db
    query = {"merchant_id": user["id"]}
    total = await db.audit_logs.count_documents(query)
    items = await db.audit_logs.find(query, {"_id": 0}).sort("created_at", -1) \
        .skip((page - 1) * limit).limit(limit).to_list(limit)
    return {"items": items, "total": total, "page": page, "limit": limit}


# ---------- Webhook (PUBLIC) ----------
webhook_router = APIRouter(prefix="/api/webhooks", tags=["webhooks"])


@webhook_router.post("/transaction")
async def webhook_transaction(payload: WebhookTransactionPayload, request: Request):
    db = request.app.state.db
    merchant = await db.merchants.find_one({"id": payload.merchant_id})
    if not merchant:
        raise HTTPException(status_code=404, detail="Merchant not found")
    if payload.amount <= 0:
        raise HTTPException(status_code=400, detail="Amount must be positive")
    tx = await _create_transaction(
        db, merchant,
        customer_name=payload.customer_name,
        customer_phone=payload.customer_phone or "",
        customer_email=payload.customer_email,
        amount=payload.amount,
        payment_method=payload.payment_method,
        external_ref=payload.external_ref or "",
    )
    await db.audit_logs.insert_one({
        "id": new_id(), "merchant_id": merchant["id"],
        "action": "webhook_transaction",
        "details": f"Webhook tx {tx['id']} amount ₹{payload.amount}",
        "created_at": now_iso(),
    })
    return {"ok": True, "transaction_id": tx["id"], "cashback": tx["cashback"]}
