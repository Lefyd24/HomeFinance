"""Overpaying a recurring bill can carry the excess into the next payment."""
from datetime import date

from app.models import RecurringExpense
from tests.factories import make_account, make_recurring, make_transaction


def _pay(client, rec_id, amount, carry=False, tx=None):
    body = {"amount": amount, "payment_date": date.today().isoformat(),
            "carry_over_excess": carry}
    if tx is not None:
        body["transaction_id"] = tx
    return client.post(f"/api/recurring-expenses/{rec_id}/payments", json=body)


def _get(client, rec_id):
    return next(r for r in client.get("/api/recurring-expenses/").json() if r["id"] == rec_id)


def test_overpayment_carried_reduces_next_payment(client, db, seed_user):
    rec = make_recurring(db, seed_user, make_account(db, seed_user), amount=20.0)

    r = _pay(client, rec.id, 30.0, carry=True)
    assert r.status_code == 201
    assert r.json()["credit_added"] == 10.0
    row = _get(client, rec.id)
    assert row["credit_balance"] == 10.0
    assert row["amount_due"] == 10.0

    upcoming = client.get("/api/recurring-expenses/upcoming?days=60").json()
    item = next(u for u in upcoming if u["recurring_expense_id"] == rec.id)
    assert item["amount"] == 10.0 and item["full_amount"] == 20.0

    r = _pay(client, rec.id, 10.0)
    assert r.json()["credit_used"] == 10.0
    row = _get(client, rec.id)
    assert row["credit_balance"] == 0.0 and row["amount_due"] == 20.0


def test_overpayment_not_carried_when_declined(client, db, seed_user):
    rec = make_recurring(db, seed_user, make_account(db, seed_user), amount=20.0)
    _pay(client, rec.id, 30.0, carry=False)
    assert _get(client, rec.id)["credit_balance"] == 0.0


def test_credit_larger_than_bill_spans_occurrences(client, db, seed_user):
    rec = make_recurring(db, seed_user, make_account(db, seed_user), amount=20.0)
    _pay(client, rec.id, 60.0, carry=True)
    assert _get(client, rec.id)["amount_due"] == 0.0
    # Nothing due: recording the occurrence with 0 is allowed and eats 20 credit.
    assert _pay(client, rec.id, 0).status_code == 201
    row = _get(client, rec.id)
    assert row["credit_balance"] == 20.0 and row["amount_due"] == 0.0


def test_zero_payment_rejected_when_something_is_due(client, db, seed_user):
    rec = make_recurring(db, seed_user, make_account(db, seed_user), amount=20.0)
    assert _pay(client, rec.id, 0).status_code == 422


def test_deleting_payment_restores_credit(client, db, seed_user):
    rec = make_recurring(db, seed_user, make_account(db, seed_user), amount=20.0)
    first = _pay(client, rec.id, 30.0, carry=True).json()
    second = _pay(client, rec.id, 10.0).json()

    client.delete(f"/api/recurring-expenses/{rec.id}/payments/{second['id']}")
    assert _get(client, rec.id)["credit_balance"] == 10.0
    client.delete(f"/api/recurring-expenses/{rec.id}/payments/{first['id']}")
    assert _get(client, rec.id)["credit_balance"] == 0.0


def test_deleting_linked_transaction_with_affect_linked_restores_credit(client, db, seed_user):
    acct = make_account(db, seed_user)
    rec = make_recurring(db, seed_user, acct, amount=20.0)
    tx = make_transaction(db, seed_user, acct, amount=30.0)
    _pay(client, rec.id, 30.0, carry=True, tx=tx.id)

    r = client.delete(f"/api/transactions/{tx.id}?affect_linked=true")
    assert r.status_code == 200
    db.expire_all()
    assert db.get(RecurringExpense, rec.id).credit_balance == 0.0


def test_reminder_uses_amount_after_credit(db, seed_user):
    from app.services import notification_service as ns

    rec = make_recurring(db, seed_user, make_account(db, seed_user), amount=20.0, notify=True)
    rec.credit_balance = 5.0
    db.commit()
    out = ns.due_recurring(db, seed_user, date.today(), default_days=3)
    assert out[0].meta["amount"] == 15.0


def test_no_reminder_when_credit_covers_the_bill(db, seed_user):
    from app.services import notification_service as ns

    rec = make_recurring(db, seed_user, make_account(db, seed_user), amount=20.0, notify=True)
    rec.credit_balance = 22.0
    db.commit()
    assert ns.due_recurring(db, seed_user, date.today(), default_days=3) == []


def test_two_point_one_times_the_bill_spreads_over_three_payments(client, db, seed_user):
    rec = make_recurring(db, seed_user, make_account(db, seed_user), amount=20.0)
    _pay(client, rec.id, 42.0, carry=True)
    assert _get(client, rec.id)["amount_due"] == 0.0
    _pay(client, rec.id, 0)
    row = _get(client, rec.id)
    assert row["credit_balance"] == 2.0 and row["amount_due"] == 18.0
