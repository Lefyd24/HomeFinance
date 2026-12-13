from datetime import date
from typing import List, Literal

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.models.obligation import Obligation, ObligationPayment
from app.models.user import User
from app.schemas.obligation import (
    ObligationCreate,
    ObligationPaymentCreate,
    ObligationResponse,
    ObligationUpdate,
)
from app.services import obligation_service
from app.utils.linked_accounts import assert_owned_refs
from app.utils.security import get_current_user_authenticated as get_current_user

router = APIRouter(prefix="/obligations", tags=["Obligations"])


def _get_owned(db: Session, user: User, obligation_id: int) -> Obligation:
    obligation = (
        db.query(Obligation)
        .filter(Obligation.id == obligation_id, Obligation.user_id == user.id)
        .first()
    )
    if not obligation:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Obligation not found")
    return obligation


def _serialize(obligation: Obligation) -> dict:
    data = {c.name: getattr(obligation, c.name) for c in obligation.__table__.columns}
    data["paid_amount"] = obligation.paid_amount
    data["remaining_amount"] = obligation.remaining_amount
    data["payments"] = list(obligation.payments)
    if obligation.due_date is not None:
        delta = (obligation.due_date - date.today()).days
        data["days_until_due"] = delta
        data["is_overdue"] = obligation.status == "open" and delta < 0
    return data


@router.get("/", response_model=List[ObligationResponse])
def list_obligations(
    status_filter: Literal["open", "settled", "cancelled", "all"] = "all",
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = (
        db.query(Obligation)
        .options(selectinload(Obligation.payments))
        .filter(Obligation.user_id == current_user.id)
    )
    if status_filter != "all":
        query = query.filter(Obligation.status == status_filter)
    rows = query.all()
    # Open first, then by due date (undated last), newest settled after.
    rows.sort(
        key=lambda o: (
            o.status != "open",
            o.due_date is None,
            o.due_date or date.max,
            -(o.id or 0),
        )
    )
    return [_serialize(o) for o in rows]


@router.post("/", response_model=ObligationResponse, status_code=status.HTTP_201_CREATED)
def create_obligation(
    data: ObligationCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    assert_owned_refs(
        db, current_user.id, account_ids=(data.account_id,), category_ids=(data.category_id,)
    )
    obligation = Obligation(user_id=current_user.id, status="open", **data.model_dump())
    db.add(obligation)
    db.commit()
    db.refresh(obligation)
    return _serialize(obligation)


@router.put("/{obligation_id}", response_model=ObligationResponse)
def update_obligation(
    obligation_id: int,
    data: ObligationUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    obligation = _get_owned(db, current_user, obligation_id)
    changes = data.model_dump(exclude_unset=True)
    assert_owned_refs(
        db,
        current_user.id,
        account_ids=(changes.get("account_id"),),
        category_ids=(changes.get("category_id"),),
    )
    new_status = changes.pop("status", None)
    for field, value in changes.items():
        setattr(obligation, field, value)

    if new_status == "cancelled" and obligation.status == "open":
        obligation.status = "cancelled"
    elif new_status == "open" and obligation.status == "cancelled":
        obligation.status = "open"

    # A changed amount can settle or reopen it.
    obligation_service.reopen_if_unsettled(obligation)
    obligation_service.settle_if_paid(obligation, date.today())
    db.commit()
    db.refresh(obligation)
    return _serialize(obligation)


@router.delete("/{obligation_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_obligation(
    obligation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Hard delete with its payment records. Linked transactions are kept."""
    obligation = _get_owned(db, current_user, obligation_id)
    db.delete(obligation)
    db.commit()


@router.post(
    "/{obligation_id}/payments",
    response_model=ObligationResponse,
    status_code=status.HTTP_201_CREATED,
)
def add_payment(
    obligation_id: int,
    data: ObligationPaymentCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    obligation = _get_owned(db, current_user, obligation_id)
    assert_owned_refs(
        db,
        current_user.id,
        account_ids=(data.account_id,),
        transaction_ids=(data.transaction_id,),
    )
    try:
        obligation_service.record_payment(
            db,
            current_user.id,
            obligation,
            amount=data.amount,
            payment_date=data.payment_date,
            notes=data.notes,
            transaction_id=data.transaction_id,
            create_transaction=data.create_transaction,
            account_id=data.account_id,
        )
    except ValueError as exc:
        db.rollback()
        # Messages are our own fixed strings above, never exception text from a library.
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    db.commit()
    db.refresh(obligation)
    return _serialize(obligation)


@router.delete("/{obligation_id}/payments/{payment_id}", response_model=ObligationResponse)
def delete_payment(
    obligation_id: int,
    payment_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Remove a payment record (reopening the obligation if needed). A linked
    transaction stays in the ledger."""
    obligation = _get_owned(db, current_user, obligation_id)
    payment = (
        db.query(ObligationPayment)
        .filter(
            ObligationPayment.id == payment_id,
            ObligationPayment.obligation_id == obligation.id,
            ObligationPayment.user_id == current_user.id,
        )
        .first()
    )
    if not payment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment not found")
    obligation.payments.remove(payment)
    db.flush()
    obligation_service.reopen_if_unsettled(obligation)
    db.commit()
    db.refresh(obligation)
    return _serialize(obligation)
