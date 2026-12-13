from datetime import date, timedelta

from app.models import Account, Obligation
from tests.factories import make_account, make_category, make_transaction

DUE = (date.today() + timedelta(days=5)).isoformat()


def _create(client, **kw):
    body = {"direction": "i_owe", "counterparty": "Giorgos", "amount": 50.0, "due_date": DUE}
    body.update(kw)
    r = client.post("/api/obligations/", json=body)
    assert r.status_code == 201, r.text
    return r.json()


def _pay(client, oid, **kw):
    body = {"amount": 50.0, "payment_date": date.today().isoformat()}
    body.update(kw)
    return client.post(f"/api/obligations/{oid}/payments", json=body)


def test_create_and_list(client):
    o = _create(client, description="Concert tickets")
    assert o["status"] == "open"
    assert o["remaining_amount"] == 50.0
    assert o["days_until_due"] == 5 and o["is_overdue"] is False
    listed = client.get("/api/obligations/").json()
    assert [x["id"] for x in listed] == [o["id"]]


def test_partial_then_full_payment_settles(client):
    o = _create(client)
    r = _pay(client, o["id"], amount=20.0)
    assert r.status_code == 201
    assert r.json()["remaining_amount"] == 30.0 and r.json()["status"] == "open"
    r = _pay(client, o["id"], amount=30.0).json()
    assert r["status"] == "settled" and r["settled_at"] == date.today().isoformat()


def test_overpayment_rejected(client):
    o = _create(client)
    r = _pay(client, o["id"], amount=60.0)
    assert r.status_code == 400


def test_create_transaction_moves_balance(client, db, seed_user):
    acct = make_account(db, seed_user, balance=100.0)
    o = _create(client, account_id=acct.id)
    r = _pay(client, o["id"], create_transaction=True)
    assert r.status_code == 201
    tx_id = r.json()["payments"][0]["transaction_id"]
    tx = client.get(f"/api/transactions/{tx_id}").json()
    assert tx["type"] == "expense" and tx["amount"] == 50.0
    db.expire_all()
    assert db.get(Account, acct.id).balance == 50.0


def test_owed_to_me_creates_income(client, db, seed_user):
    acct = make_account(db, seed_user, balance=100.0)
    o = _create(client, direction="owed_to_me", counterparty="Maria")
    r = _pay(client, o["id"], create_transaction=True, account_id=acct.id).json()
    tx = client.get(f"/api/transactions/{r['payments'][0]['transaction_id']}").json()
    assert tx["type"] == "income"
    db.expire_all()
    assert db.get(Account, acct.id).balance == 150.0


def test_create_transaction_needs_an_account(client):
    o = _create(client)
    assert _pay(client, o["id"], create_transaction=True).status_code == 400


def test_link_existing_transaction(client, db, seed_user):
    acct = make_account(db, seed_user)
    tx = make_transaction(db, seed_user, acct, amount=50.0)
    o = _create(client)
    r = _pay(client, o["id"], transaction_id=tx.id).json()
    assert r["payments"][0]["transaction_id"] == tx.id


def test_delete_payment_reopens(client):
    o = _create(client)
    r = _pay(client, o["id"]).json()
    pid = r["payments"][0]["id"]
    r = client.delete(f"/api/obligations/{o['id']}/payments/{pid}")
    assert r.status_code == 200
    assert r.json()["status"] == "open" and r.json()["remaining_amount"] == 50.0


def test_deleting_transaction_with_affect_linked_reopens(client, db, seed_user):
    acct = make_account(db, seed_user)
    o = _create(client, account_id=acct.id)
    tx_id = _pay(client, o["id"], create_transaction=True).json()["payments"][0]["transaction_id"]
    client.delete(f"/api/transactions/{tx_id}?affect_linked=true")
    db.expire_all()
    ob = db.get(Obligation, o["id"])
    assert ob.status == "open" and ob.payments == []


def test_deleting_transaction_without_affect_linked_keeps_payment(client, db, seed_user):
    acct = make_account(db, seed_user)
    o = _create(client, account_id=acct.id)
    tx_id = _pay(client, o["id"], create_transaction=True).json()["payments"][0]["transaction_id"]
    client.delete(f"/api/transactions/{tx_id}")
    db.expire_all()
    ob = db.get(Obligation, o["id"])
    assert ob.status == "settled" and ob.payments[0].transaction_id is None


def test_cancel_and_reopen(client):
    o = _create(client)
    r = client.put(f"/api/obligations/{o['id']}", json={"status": "cancelled"}).json()
    assert r["status"] == "cancelled"
    assert _pay(client, o["id"]).status_code == 400
    r = client.put(f"/api/obligations/{o['id']}", json={"status": "open"}).json()
    assert r["status"] == "open"


def test_raising_amount_reopens_settled(client):
    o = _create(client)
    _pay(client, o["id"])
    r = client.put(f"/api/obligations/{o['id']}", json={"amount": 80.0}).json()
    assert r["status"] == "open" and r["remaining_amount"] == 30.0


def test_foreign_refs_rejected(client, db):
    from app.models import User
    other = User(email="o@example.com", hashed_password="x", is_active=True)
    db.add(other); db.commit()
    acct = make_account(db, other)
    cat = make_category(db, other)
    r = client.post("/api/obligations/", json={
        "direction": "i_owe", "counterparty": "x", "amount": 1, "account_id": acct.id})
    assert r.status_code == 404
    r = client.post("/api/obligations/", json={
        "direction": "i_owe", "counterparty": "x", "amount": 1, "category_id": cat.id})
    assert r.status_code == 404


def test_reminders(db, seed_user):
    from app.services import notification_service as ns

    today = date.today()
    soon = Obligation(user_id=seed_user.id, direction="i_owe", counterparty="Giorgos",
                      amount=50, due_date=today + timedelta(days=2), status="open")
    late = Obligation(user_id=seed_user.id, direction="owed_to_me", counterparty="Maria",
                      amount=20, due_date=today - timedelta(days=1), status="open")
    far = Obligation(user_id=seed_user.id, direction="i_owe", counterparty="Far",
                     amount=5, due_date=today + timedelta(days=30), status="open")
    muted = Obligation(user_id=seed_user.id, direction="i_owe", counterparty="Muted",
                       amount=5, due_date=today, status="open", notify_enabled=False)
    db.add_all([soon, late, far, muted]); db.commit()

    out = {n.dedupe_key: n for n in ns.due_obligations(db, seed_user, today, default_days=3)}
    assert set(out) == {
        f"obligation:{soon.id}:{soon.due_date.isoformat()}",
        f"obligation:{late.id}:{late.due_date.isoformat()}:overdue",
    }
    assert "Pay Giorgos" in out[f"obligation:{soon.id}:{soon.due_date.isoformat()}"].title
    html, text = ns._render_email(next(iter(out.values())))
    assert "€" in text
