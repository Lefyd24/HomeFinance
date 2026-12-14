from datetime import datetime

from sqlalchemy import Boolean, Column, Date, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from app.database import Base


class Obligation(Base):
    """A one-off amount owed by a date: "I owe Giorgos 50 by 5 January", or the
    reverse. Unlike a RecurringExpense it never repeats, and unlike a Debt it
    has no interest or instalments."""

    __tablename__ = "obligations"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    direction = Column(String(20), nullable=False)  # i_owe | owed_to_me
    counterparty = Column(String(200), nullable=False)
    description = Column(Text, nullable=True)
    amount = Column(Float, nullable=False)
    due_date = Column(Date, nullable=True)
    # Where the money is expected to leave from / arrive in; the default
    # account when settling.
    account_id = Column(Integer, ForeignKey("accounts.id"), nullable=True)
    category_id = Column(Integer, ForeignKey("categories.id"), nullable=True)
    notify_enabled = Column(Boolean, nullable=False, default=True)
    notify_days_before = Column(Integer, nullable=True)
    status = Column(String(20), nullable=False, default="open")  # open | settled | cancelled
    settled_at = Column(Date, nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    account = relationship("Account")
    category = relationship("Category")
    payments = relationship(
        "ObligationPayment",
        back_populates="obligation",
        cascade="all, delete-orphan",
        order_by="ObligationPayment.payment_date",
    )

    @property
    def paid_amount(self) -> float:
        return round(sum(float(p.amount or 0) for p in self.payments), 2)

    @property
    def remaining_amount(self) -> float:
        return round(max(float(self.amount or 0) - self.paid_amount, 0.0), 2)


class ObligationPayment(Base):
    __tablename__ = "obligation_payments"

    id = Column(Integer, primary_key=True, index=True)
    obligation_id = Column(Integer, ForeignKey("obligations.id"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    amount = Column(Float, nullable=False)
    payment_date = Column(Date, nullable=False)
    transaction_id = Column(Integer, ForeignKey("transactions.id"), nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    obligation = relationship("Obligation", back_populates="payments")
