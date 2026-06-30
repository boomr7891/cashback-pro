"""CashBack Pro - comprehensive backend tests (pytest)."""
import os
import time
import uuid
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://sales-hub-505.preview.emergentagent.com").rstrip("/")
DEMO_EMAIL = "demo@merchant.com"
DEMO_PASSWORD = "Demo@123"


# ---------- Fixtures ----------
@pytest.fixture(scope="session")
def api():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="session")
def demo_token(api):
    r = api.post(f"{BASE_URL}/api/auth/login", json={"email": DEMO_EMAIL, "password": DEMO_PASSWORD})
    assert r.status_code == 200, f"Demo login failed: {r.status_code} {r.text}"
    data = r.json()
    assert "token" in data and "user" in data
    return data["token"]


@pytest.fixture(scope="session")
def auth_headers(demo_token):
    return {"Authorization": f"Bearer {demo_token}", "Content-Type": "application/json"}


@pytest.fixture(scope="session")
def demo_merchant_id(api, auth_headers):
    r = api.get(f"{BASE_URL}/api/auth/me", headers=auth_headers)
    assert r.status_code == 200
    return r.json()["id"]


# ---------- Health ----------
class TestHealth:
    def test_health(self, api):
        r = api.get(f"{BASE_URL}/api/health")
        assert r.status_code == 200
        assert r.json().get("status") == "ok"


# ---------- Auth ----------
class TestAuth:
    def test_register_new_merchant(self, api):
        email = f"test_{uuid.uuid4().hex[:8]}@example.com"  # server lowercases
        r = api.post(f"{BASE_URL}/api/auth/register", json={
            "email": email, "password": "Pass@123",
            "business_name": "Test Biz", "owner_name": "Owner", "phone": "9999999999",
        })
        assert r.status_code == 200, r.text
        data = r.json()
        assert "token" in data and "user" in data
        assert data["user"]["email"] == email
        assert data["user"]["business_name"] == "Test Biz"

    def test_register_duplicate(self, api):
        r = api.post(f"{BASE_URL}/api/auth/register", json={
            "email": DEMO_EMAIL, "password": "whatever1",
            "business_name": "Dup", "owner_name": "x", "phone": ""
        })
        assert r.status_code == 400

    def test_login_demo(self, api):
        r = api.post(f"{BASE_URL}/api/auth/login", json={"email": DEMO_EMAIL, "password": DEMO_PASSWORD})
        assert r.status_code == 200
        body = r.json()
        assert body["user"]["email"] == DEMO_EMAIL
        assert body["user"]["business_name"]

    def test_login_wrong_password(self, api):
        r = api.post(f"{BASE_URL}/api/auth/login", json={"email": DEMO_EMAIL, "password": "wrong-pw"})
        assert r.status_code == 401

    def test_me_with_token(self, api, auth_headers):
        r = api.get(f"{BASE_URL}/api/auth/me", headers=auth_headers)
        assert r.status_code == 200
        assert r.json()["email"] == DEMO_EMAIL

    def test_me_without_token(self, api):
        r = api.get(f"{BASE_URL}/api/auth/me")
        assert r.status_code in (401, 403)

    def test_forgot_and_reset_password_flow(self, api):
        # forgot -> token
        r = api.post(f"{BASE_URL}/api/auth/forgot-password", json={"email": DEMO_EMAIL})
        assert r.status_code == 200
        token = r.json().get("reset_token")
        assert token, f"Expected reset_token in dev: {r.json()}"

        new_pw = "NewPass@456"
        r2 = api.post(f"{BASE_URL}/api/auth/reset-password", json={"token": token, "new_password": new_pw})
        assert r2.status_code == 200

        # Login with new password
        r3 = api.post(f"{BASE_URL}/api/auth/login", json={"email": DEMO_EMAIL, "password": new_pw})
        assert r3.status_code == 200

        # Old password fails
        r4 = api.post(f"{BASE_URL}/api/auth/login", json={"email": DEMO_EMAIL, "password": DEMO_PASSWORD})
        assert r4.status_code == 401

        # Restore to Demo@123
        r5 = api.post(f"{BASE_URL}/api/auth/forgot-password", json={"email": DEMO_EMAIL})
        token2 = r5.json().get("reset_token")
        assert token2
        r6 = api.post(f"{BASE_URL}/api/auth/reset-password", json={"token": token2, "new_password": DEMO_PASSWORD})
        assert r6.status_code == 200
        # verify
        r7 = api.post(f"{BASE_URL}/api/auth/login", json={"email": DEMO_EMAIL, "password": DEMO_PASSWORD})
        assert r7.status_code == 200


# ---------- Dashboard ----------
class TestDashboard:
    def test_summary_shape(self, api, auth_headers):
        r = api.get(f"{BASE_URL}/api/dashboard/summary", headers=auth_headers)
        assert r.status_code == 200
        d = r.json()
        for k in ["today_sales", "today_cashback", "today_transactions",
                  "total_transactions", "total_customers", "cashback_balance", "sales_delta_pct"]:
            assert k in d, f"Missing {k}"
        assert isinstance(d["total_transactions"], int)

    @pytest.mark.parametrize("days", [7, 30, 90])
    def test_sales_chart_points(self, api, auth_headers, days):
        r = api.get(f"{BASE_URL}/api/dashboard/sales-chart?days={days}", headers=auth_headers)
        assert r.status_code == 200
        s = r.json()["series"]
        assert len(s) == days
        assert "date" in s[0] and "sales" in s[0]

    def test_cashback_chart(self, api, auth_headers):
        r = api.get(f"{BASE_URL}/api/dashboard/cashback-chart?days=7", headers=auth_headers)
        assert r.status_code == 200
        s = r.json()["series"]
        assert len(s) == 7
        assert "cashback" in s[0]


# ---------- Transactions ----------
class TestTransactions:
    def test_list_pagination(self, api, auth_headers):
        r = api.get(f"{BASE_URL}/api/transactions?page=1&limit=5", headers=auth_headers)
        assert r.status_code == 200
        d = r.json()
        for k in ["items", "total", "pages", "page", "limit"]:
            assert k in d
        assert len(d["items"]) <= 5

    def test_search_filter(self, api, auth_headers):
        r = api.get(f"{BASE_URL}/api/transactions?search=Aarav", headers=auth_headers)
        assert r.status_code == 200
        items = r.json()["items"]
        if items:
            assert any("aarav" in (i["customer_name"] or "").lower() for i in items)

    def test_payment_method_filter(self, api, auth_headers):
        r = api.get(f"{BASE_URL}/api/transactions?payment_method=upi&limit=20", headers=auth_headers)
        assert r.status_code == 200
        for i in r.json()["items"]:
            assert i["payment_method"] == "upi"

    def test_create_transaction_and_cashback(self, api, auth_headers):
        # Demo settings: 5%, min 100, max 500. amount=1000 → 50 cashback
        # amount=20000 → 1000*0.05=1000 -> capped to 500
        # First, get pre balance
        pre = api.get(f"{BASE_URL}/api/dashboard/summary", headers=auth_headers).json()
        pre_balance = pre["cashback_balance"]

        r = api.post(f"{BASE_URL}/api/transactions", headers=auth_headers, json={
            "customer_name": "TEST_Buyer", "customer_phone": "9000000099",
            "amount": 1000, "payment_method": "qr", "notes": "pytest"
        })
        assert r.status_code == 200, r.text
        tx = r.json()
        assert tx["amount"] == 1000
        assert tx["cashback"] == 50.0

        # cap test
        r2 = api.post(f"{BASE_URL}/api/transactions", headers=auth_headers, json={
            "customer_name": "TEST_Buyer", "customer_phone": "9000000099",
            "amount": 20000, "payment_method": "qr"
        })
        assert r2.status_code == 200
        assert r2.json()["cashback"] == 500.0  # capped

        # min purchase test (50 < min 100 -> 0 cashback)
        r3 = api.post(f"{BASE_URL}/api/transactions", headers=auth_headers, json={
            "customer_name": "TEST_Small", "customer_phone": "9000000098",
            "amount": 50, "payment_method": "cash"
        })
        assert r3.status_code == 200
        assert r3.json()["cashback"] == 0.0

        # Balance should have increased by at least 50+500
        post = api.get(f"{BASE_URL}/api/dashboard/summary", headers=auth_headers).json()
        assert post["cashback_balance"] >= pre_balance + 550 - 0.01

        # Notification created
        notif = api.get(f"{BASE_URL}/api/notifications", headers=auth_headers).json()
        titles = [n["title"] for n in notif["items"]]
        assert "New transaction" in titles


# ---------- Customers ----------
class TestCustomers:
    def test_list(self, api, auth_headers):
        r = api.get(f"{BASE_URL}/api/customers?page=1&limit=10", headers=auth_headers)
        assert r.status_code == 200
        d = r.json()
        assert "items" in d and "total" in d

    def test_search(self, api, auth_headers):
        r = api.get(f"{BASE_URL}/api/customers?search=TEST_Buyer", headers=auth_headers)
        assert r.status_code == 200
        items = r.json()["items"]
        assert any("TEST_Buyer" in i["name"] for i in items)


# ---------- Cashback settings ----------
class TestCashbackSettings:
    def test_get_settings(self, api, auth_headers):
        r = api.get(f"{BASE_URL}/api/cashback/settings", headers=auth_headers)
        assert r.status_code == 200
        d = r.json()
        for k in ["cashback_percentage", "min_purchase_amount", "max_cashback_amount"]:
            assert k in d

    def test_update_settings_and_persist(self, api, auth_headers):
        new_settings = {"cashback_percentage": 7.5, "min_purchase_amount": 120, "max_cashback_amount": 600}
        r = api.put(f"{BASE_URL}/api/cashback/settings", headers=auth_headers, json=new_settings)
        assert r.status_code == 200

        me = api.get(f"{BASE_URL}/api/auth/me", headers=auth_headers).json()
        assert me["cashback_percentage"] == 7.5
        assert me["min_purchase_amount"] == 120
        assert me["max_cashback_amount"] == 600

        # restore
        restore = {"cashback_percentage": 5.0, "min_purchase_amount": 100, "max_cashback_amount": 500}
        r2 = api.put(f"{BASE_URL}/api/cashback/settings", headers=auth_headers, json=restore)
        assert r2.status_code == 200


# ---------- Payouts ----------
class TestPayouts:
    def test_list_payouts(self, api, auth_headers):
        r = api.get(f"{BASE_URL}/api/payouts", headers=auth_headers)
        assert r.status_code == 200
        d = r.json()
        assert "items" in d and "available_balance" in d
        me = api.get(f"{BASE_URL}/api/auth/me", headers=auth_headers)
        # available equals merchant.cashback_balance (compare to summary which uses same value)
        summary = api.get(f"{BASE_URL}/api/dashboard/summary", headers=auth_headers).json()
        assert abs(d["available_balance"] - summary["cashback_balance"]) < 0.01

    def test_payout_insufficient_balance(self, api, auth_headers):
        r = api.post(f"{BASE_URL}/api/payouts", headers=auth_headers, json={
            "amount": 999999999, "method": "bank_transfer", "destination": "TEST"
        })
        assert r.status_code == 400

    def test_payout_success_deducts(self, api, auth_headers):
        bal = api.get(f"{BASE_URL}/api/payouts", headers=auth_headers).json()["available_balance"]
        if bal < 10:
            pytest.skip("Not enough balance for payout test")
        amt = 10.0
        r = api.post(f"{BASE_URL}/api/payouts", headers=auth_headers, json={
            "amount": amt, "method": "upi", "destination": "test@upi"
        })
        assert r.status_code == 200
        new_bal = api.get(f"{BASE_URL}/api/payouts", headers=auth_headers).json()["available_balance"]
        assert abs((bal - amt) - new_bal) < 0.01


# ---------- Reports ----------
class TestReports:
    def test_summary(self, api, auth_headers):
        r = api.get(f"{BASE_URL}/api/reports/summary?days=30", headers=auth_headers)
        assert r.status_code == 200
        d = r.json()
        for k in ["total_sales", "total_cashback", "total_transactions",
                  "method_breakdown", "top_customers"]:
            assert k in d
        assert isinstance(d["method_breakdown"], list)
        assert isinstance(d["top_customers"], list)

    def test_csv_export(self, api, auth_headers):
        r = api.get(f"{BASE_URL}/api/reports/export/csv?days=30", headers=auth_headers)
        assert r.status_code == 200
        assert "text/csv" in r.headers.get("content-type", "")
        body = r.text.splitlines()
        assert body[0].startswith("Date,Transaction ID")

    def test_pdf_export(self, api, auth_headers):
        r = api.get(f"{BASE_URL}/api/reports/export/pdf?days=30", headers=auth_headers)
        assert r.status_code == 200
        assert "application/pdf" in r.headers.get("content-type", "")
        assert r.content[:5] == b"%PDF-"


# ---------- Notifications ----------
class TestNotifications:
    def test_list_and_mark(self, api, auth_headers):
        r = api.get(f"{BASE_URL}/api/notifications", headers=auth_headers)
        assert r.status_code == 200
        d = r.json()
        assert "items" in d and "unread" in d
        if d["items"]:
            nid = d["items"][0]["id"]
            r2 = api.post(f"{BASE_URL}/api/notifications/{nid}/read", headers=auth_headers)
            assert r2.status_code == 200
        r3 = api.post(f"{BASE_URL}/api/notifications/read-all", headers=auth_headers)
        assert r3.status_code == 200
        d4 = api.get(f"{BASE_URL}/api/notifications", headers=auth_headers).json()
        assert d4["unread"] == 0


# ---------- Audit logs ----------
class TestAuditLogs:
    def test_list(self, api, auth_headers):
        r = api.get(f"{BASE_URL}/api/audit-logs", headers=auth_headers)
        assert r.status_code == 200
        d = r.json()
        assert "items" in d and "total" in d
        assert d["total"] > 0


# ---------- Profile ----------
class TestProfile:
    def test_get_and_update(self, api, auth_headers):
        r = api.get(f"{BASE_URL}/api/profile", headers=auth_headers)
        assert r.status_code == 200
        original_name = r.json().get("business_name", "Demo Sweet Shop")

        r2 = api.put(f"{BASE_URL}/api/profile", headers=auth_headers, json={
            "business_name": "TEST_Updated Sweet Shop", "owner_name": "TEST_Owner", "phone": "9111111111"
        })
        assert r2.status_code == 200
        assert r2.json()["business_name"] == "TEST_Updated Sweet Shop"

        # restore
        r3 = api.put(f"{BASE_URL}/api/profile", headers=auth_headers, json={
            "business_name": original_name, "owner_name": "Demo Owner", "phone": "9999999999"
        })
        assert r3.status_code == 200


# ---------- Webhook ----------
class TestWebhook:
    def test_webhook_invalid_merchant(self, api):
        r = requests.post(f"{BASE_URL}/api/webhooks/transaction", json={
            "merchant_id": "nonexistent-id", "customer_name": "X",
            "amount": 100, "payment_method": "qr"
        })
        assert r.status_code == 404

    def test_webhook_invalid_amount(self, api, demo_merchant_id):
        r = requests.post(f"{BASE_URL}/api/webhooks/transaction", json={
            "merchant_id": demo_merchant_id, "customer_name": "X",
            "amount": 0, "payment_method": "qr"
        })
        assert r.status_code == 400

    def test_webhook_success(self, api, demo_merchant_id, auth_headers):
        pre = api.get(f"{BASE_URL}/api/transactions?limit=1", headers=auth_headers).json()["total"]
        r = requests.post(f"{BASE_URL}/api/webhooks/transaction", json={
            "merchant_id": demo_merchant_id,
            "customer_name": "TEST_Webhook Cust",
            "customer_phone": "9123456780",
            "amount": 500, "payment_method": "card",
            "external_ref": "ext-123",
        })
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["ok"] is True
        assert "transaction_id" in body
        # cashback 5% of 500 = 25, min 100 met
        assert body["cashback"] == 25.0
        post = api.get(f"{BASE_URL}/api/transactions?limit=1", headers=auth_headers).json()["total"]
        assert post == pre + 1
