"""Status bookkeeping for one-off obligations (see app/models/obligation.py)."""

from datetime import date
from typing import Optional

from sqlalchemy.orm import Session

from app.models import Account, Transaction
from app.models.obligation import Obligation, ObligationPayment

# Float amounts: treat anything under half a cent as settled.
_EPS = 0.005


def settle_if_paid(obligation: Obligation, on: date) -> None:
    if obligation.status == "open" and obligation.remaining_amount <= _EPS:
        obligation.status = "settled"
        obligation.settled_at = on


def reopen_if_unsettled(obligation: Obligation) -> None:
    if obligation.status == "settled" and obligation.remaining_amount > _EPS:
        obligation.status = "open"
        obligation.settled_at = None


def _transaction_description(obligation: Obligation) -> str:
    if obligation.description:
        return f"{obligation.counterparty} — {obligation.description}"[:500]
    return obligation.counterparty


def create_settlement_transaction(
    db: Session, user_id: int, obligation: Obligation, account_id: int, amount: float, on: date
) -> Transaction:
    """Ledger row for a payment, moving the account balance the same way
    TransactionService.create_transaction does (without committing)."""
    tx_type = "expense" if obligation.direction == "i_owe" else "income"
    tx = Transaction(
        user_id=user_id,
        account_id=account_id,
        category_id=obligation.category_id,
        amount=amount,
        type=tx_type,
        description=_transaction_description(obligation),
        date=on,
    )
    db.add(tx)
    account = (
        db.query(Account).filter(Account.id == account_id, Account.user_id == user_id).first()
    )
    if account is not None:
        delta = -amount if tx_type == "expense" else amount
        account.balance = round(float(account.balance or 0) + delta, 2)
    db.flush()
    return tx


def record_payment(
    db: Session,
    user_id: int,
    obligation: Obligation,
    *,
    amount: float,
    payment_date: date,
    notes: Optional[str],
    transaction_id: Optional[int],
    create_transaction: bool,
    account_id: Optional[int],
) -> ObligationPayment:
    if obligation.status != "open":
        raise ValueError("Only open obligations can take payments")
    if amount > obligation.remaining_amount + _EPS:
        raise ValueError("Amount is more than what is left to pay")

    if transaction_id is None and create_transaction:
        target_account = account_id or obligation.account_id
        if target_account is None:
            raise ValueError("Choose an account to record the transaction in")
        transaction_id = create_settlement_transaction(
            db, user_id, obligation, target_account, amount, payment_date
        ).id

    payment = ObligationPayment(
        obligation_id=obligation.id,
        user_id=user_id,
        amount=round(amount, 2),
        payment_date=payment_date,
        transaction_id=transaction_id,
        notes=notes,
    )
    obligation.payments.append(payment)
    settle_if_paid(obligation, payment_date)
    return payment
