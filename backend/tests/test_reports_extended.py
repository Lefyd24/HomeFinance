from datetime import date
from tests.factories import make_account, make_category, make_transaction, make_budget, make_debt


def test_top_merchants(client, db, seed_user):
    acc = make_account(db, seed_user)
    make_transaction(db, seed_user, acc, amount=30, type="expense", description="Lidl", tx_date=date.today())
    make_transaction(db, seed_user, acc, amount=70, type="expense", description="Lidl", tx_date=date.today())
    make_transaction(db, seed_user, acc, amount=20, type="expense", description="Cafe", tx_date=date.today())
    r = client.get("/api/reports/top-merchants?limit=5")
    assert r.status_code == 200
    body = r.json()
    assert body["labels"][0] == "Lidl"
    assert body["data"][0] == 100.0


def test_savings_rate(client, db, seed_user):
    acc = make_account(db, seed_user)
    make_transaction(db, seed_user, acc, amount=1000, type="income", tx_date=date.today())
    make_transaction(db, seed_user, acc, amount=400, type="expense", tx_date=date.today())
    r = client.get("/api/reports/savings-rate")
    assert r.status_code == 200
    body = r.json()
    assert body["rate"][-1] == 60.0


def test_weekday_heatmap_shape(client, db, seed_user):
    acc = make_account(db, seed_user)
    make_transaction(db, seed_user, acc, amount=10, type="expense", tx_date=date.today())
    r = client.get("/api/reports/weekday-heatmap")
    assert r.status_code == 200
    body = r.json()
    assert body["weekdays"] == ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    assert len(body["data"]) == 7


def test_spending_mom_shape(client, db, seed_user):
    acc = make_account(db, seed_user)
    make_transaction(db, seed_user, acc, amount=50, type="expense", tx_date=date.today())
    r = client.get("/api/reports/spending-mom")
    assert r.status_code == 200
    body = r.json()
    assert set(["labels", "data", "changes"]) <= set(body.keys())
    assert len(body["data"]) == len(body["labels"]) == len(body["changes"])
    assert body["changes"][0] == 0.0


def test_net_worth_shape(client, db, seed_user):
    acc = make_account(db, seed_user)
    make_transaction(db, seed_user, acc, amount=500, type="income", tx_date=date.today())
    r = client.get("/api/reports/net-worth")
    assert r.status_code == 200
    body = r.json()
    assert set(["labels", "data"]) <= set(body.keys())
    assert len(body["data"]) == len(body["labels"])


def test_budget_performance_uses_real_spend(client, db, seed_user):
    cat = make_category(db, seed_user, name="Groceries", type="expense")
    acc = make_account(db, seed_user)
    budget = make_budget(db, seed_user, name="Groceries Budget", amount=200.0, period="monthly")
    # attach the category to the budget so spend is scoped to it
    from app.models import BudgetCategory
    db.add(BudgetCategory(budget_id=budget.id, category_id=cat.id))
    db.commit()
    make_transaction(db, seed_user, acc, category=cat, amount=50, type="expense", tx_date=date.today())
    r = client.get("/api/reports/budget-performance")
    assert r.status_code == 200
    body = r.json()
    assert "budgets" in body
    entry = next(b for b in body["budgets"] if b["name"] == "Groceries Budget")
    assert entry["spent"] == 50.0
    assert entry["limit"] == 200.0
    assert entry["pct"] == 25.0


def test_debt_insights_shape(client, db, seed_user):
    make_debt(db, seed_user, name="Car Loan", original_balance=10000.0, current_balance=8000.0, interest_rate=0.05)
    r = client.get("/api/reports/debt-insights")
    assert r.status_code == 200
    body = r.json()
    assert set(["debts", "total_current", "total_interest_paid"]) <= set(body.keys())
    entry = body["debts"][0]
    assert entry["name"] == "Car Loan"
    assert entry["paid_pct"] == 20.0
    assert body["total_current"] == 8000.0


def test_budget_performance_follows_window_and_filters(client, db, seed_user):
    from app.models import BudgetCategory
    cat = make_category(db, seed_user, name="Groceries", type="expense")
    other = make_category(db, seed_user, name="Fuel", type="expense")
    acc = make_account(db, seed_user)
    budget = make_budget(db, seed_user, name="Food", amount=100.0, period="monthly")
    db.add(BudgetCategory(budget_id=budget.id, category_id=cat.id))
    db.commit()
    from datetime import timedelta
    today = date.today()
    make_transaction(db, seed_user, acc, category=cat, amount=30, type="expense", tx_date=today)
    make_transaction(db, seed_user, acc, category=cat, amount=70, type="expense", tx_date=today - timedelta(days=90))

    wide = client.get("/api/reports/budget-performance", params={
        "start_date": (today - timedelta(days=120)).isoformat(), "end_date": today.isoformat()})
    entry = wide.json()["budgets"][0]
    assert entry["spent"] == 100.0
    assert entry["limit"] > 300  # roughly four months of a 100 monthly limit

    narrow = client.get("/api/reports/budget-performance", params={
        "start_date": (today - timedelta(days=10)).isoformat(), "end_date": today.isoformat()})
    assert narrow.json()["budgets"][0]["spent"] == 30.0

    missed = client.get("/api/reports/budget-performance", params={
        "start_date": (today - timedelta(days=10)).isoformat(), "end_date": today.isoformat(),
        "category_ids": str(other.id)})
    assert missed.json()["budgets"] == []


def test_report_transactions_drilldown_paginates(client, db, seed_user):
    cat = make_category(db, seed_user, name="Groceries", type="expense")
    acc = make_account(db, seed_user)
    for i in range(12):
        make_transaction(db, seed_user, acc, category=cat, amount=10, type="expense", tx_date=date.today())
    today = date.today().isoformat()
    r = client.get("/api/reports/transactions", params={
        "start_date": today, "end_date": today, "drill_category_id": cat.id, "per_page": 5, "page": 3})
    body = r.json()
    assert r.status_code == 200
    assert body["total"] == 12 and len(body["items"]) == 2
    assert body["total_amount"] == 120.0


def test_transfers_never_count_as_income_or_expense(client, db, seed_user):
    """A move between own accounts (plain or retagged) must not show up as spend or income."""
    from app.models import BudgetCategory
    cat = make_category(db, seed_user, name="Groceries", type="expense")
    a = make_account(db, seed_user, name="Checking")
    b = make_account(db, seed_user, name="Savings")
    budget = make_budget(db, seed_user, name="Food", amount=500.0, period="monthly")
    db.add(BudgetCategory(budget_id=budget.id, category_id=cat.id))
    db.commit()

    make_transaction(db, seed_user, a, category=cat, amount=40, type="expense")
    make_transaction(db, seed_user, a, category=cat, amount=1000, type="transfer", description="To savings")
    make_transaction(db, seed_user, b, category=cat, amount=1000, type="transfer", description="From checking")

    today = date.today().isoformat()
    window = {"start_date": today, "end_date": today}

    cash = client.get("/api/reports/cashflow", params=window).json()
    assert sum(cash["expenses"]) == 40.0 and sum(cash["income"]) == 0.0
    cats = client.get("/api/reports/category-breakdown", params=window).json()["categories"]
    assert sum(c["amount"] for c in cats) == 40.0
    assert sum(client.get("/api/reports/weekday-heatmap", params=window).json()["data"]) == 40.0
    assert client.get("/api/reports/budget-performance", params=window).json()["budgets"][0]["spent"] == 40.0
    for kind in ("expense", "income"):
        rows = client.get("/api/reports/transactions", params={**window, "type": kind}).json()
        assert all(item["description"] not in ("To savings", "From checking") for item in rows["items"])
    assert client.get("/api/reports/transactions", params=window).json()["total_amount"] == 40.0
