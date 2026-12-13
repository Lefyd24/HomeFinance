from datetime import date, datetime
from typing import List, Literal, Optional

from pydantic import BaseModel, Field

Direction = Literal["i_owe", "owed_to_me"]


class ObligationBase(BaseModel):
    direction: Direction
    counterparty: str = Field(..., min_length=1, max_length=200)
    description: Optional[str] = Field(None, max_length=2000)
    amount: float = Field(..., gt=0)
    due_date: Optional[date] = None
    account_id: Optional[int] = None
    category_id: Optional[int] = None
    notify_enabled: bool = True
    notify_days_before: Optional[int] = Field(None, ge=0, le=90)
    notes: Optional[str] = None


class ObligationCreate(ObligationBase):
    pass


class ObligationUpdate(BaseModel):
    direction: Optional[Direction] = None
    counterparty: Optional[str] = Field(None, min_length=1, max_length=200)
    description: Optional[str] = Field(None, max_length=2000)
    amount: Optional[float] = Field(None, gt=0)
    due_date: Optional[date] = None
    account_id: Optional[int] = None
    category_id: Optional[int] = None
    notify_enabled: Optional[bool] = None
    notify_days_before: Optional[int] = Field(None, ge=0, le=90)
    notes: Optional[str] = None
    # open <-> cancelled only; "settled" follows from the payments.
    status: Optional[Literal["open", "cancelled"]] = None


class ObligationPaymentCreate(BaseModel):
    amount: float = Field(..., gt=0)
    payment_date: date
    notes: Optional[str] = None
    # Link an existing transaction (e.g. one that arrived via bank sync) ...
    transaction_id: Optional[int] = None
    # ... or record a new one in this account.
    create_transaction: bool = False
    account_id: Optional[int] = None


class ObligationPaymentResponse(BaseModel):
    id: int
    obligation_id: int
    amount: float
    payment_date: date
    transaction_id: Optional[int] = None
    notes: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class ObligationResponse(ObligationBase):
    id: int
    user_id: int
    status: str
    settled_at: Optional[date] = None
    paid_amount: float
    remaining_amount: float
    days_until_due: Optional[int] = None
    is_overdue: bool = False
    payments: List[ObligationPaymentResponse] = []
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
