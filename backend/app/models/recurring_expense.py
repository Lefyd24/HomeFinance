from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey, Float, Text, Date
from sqlalchemy.orm import relationship
from datetime import datetime

from app.database import Base


class RecurringExpense(Base):
    """Recurring expense model – bills, subscriptions, and periodic costs."""

    __tablename__ = "recurring_expenses"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    name = Column(String(200), nullable=False)
    amount = Column(Float, nullable=False)
    category_id = Column(Integer, ForeignKey("categories.id"), nullable=True)
    account_id = Column(Integer, ForeignKey("accounts.id"), nullable=True)
    recurrence_interval = Column(Integer, nullable=False, default=1)
    recurrence_unit = Column(String(20), nullable=False)  # 'days', 'weeks', 'months'
    start_date = Column(Date, nullable=False)
    next_due_date = Column(Date, nullable=False)
    notes = Column(Text)
    is_active = Column(Boolean, default=True)
    notify_enabled = Column(Boolean, default=False)
    notify_days_before = Column(Integer, nullable=True)
    # Overpayment carried forward: paying 30 on a 20 bill (when the user opts
    # in) leaves 10 here, and the next payment is due `amount - credit_balance`.
    credit_balance = Column(Float, nullable=False, default=0.0, server_default="0")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = relationship("User")
    category = relationship("Category")
    account = relationship("Account")
    payments = relationship(
        "RecurringExpensePayment",
        back_populates="recurring_expense",
        cascade="all, delete-orphan",
    )

    @property
    def amount_due(self) -> float:
        return round(max(float(self.amount or 0) - float(self.credit_balance or 0), 0.0), 2)

    def apply_payment_credit(self, paid: float, carry_over_excess: bool) -> tuple[float, float]:
        """Consume credit for one occurrence and optionally bank any overpayment.

        Returns (credit_used, credit_added) for the payment row.
        """
        credit = float(self.credit_balance or 0)
        used = round(min(credit, float(self.amount or 0)), 2)
        excess = round(float(paid) - self.amount_due, 2)
        added = excess if carry_over_excess and excess > 0 else 0.0
        self.credit_balance = round(credit - used + added, 2)
        return used, added

    def revert_payment_credit(self, payment: "RecurringExpensePayment") -> None:
        credit = float(self.credit_balance or 0)
        restored = credit + float(payment.credit_used or 0) - float(payment.credit_added or 0)
        self.credit_balance = round(max(restored, 0.0), 2)


class RecurringExpensePayment(Base):
    """Individual payment record for a recurring expense."""

    __tablename__ = "recurring_expense_payments"

    id = Column(Integer, primary_key=True, index=True)
    recurring_expense_id = Column(Integer, ForeignKey("recurring_expenses.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    amount = Column(Float, nullable=False)
    payment_date = Column(Date, nullable=False)
    transaction_id = Column(Integer, ForeignKey("transactions.id"), nullable=True)
    notes = Column(Text)
    # How this payment moved the parent's credit_balance, so deleting the
    # payment can put it back exactly.
    credit_used = Column(Float, nullable=False, default=0.0, server_default="0")
    credit_added = Column(Float, nullable=False, default=0.0, server_default="0")
    created_at = Column(DateTime, default=datetime.utcnow)

    recurring_expense = relationship("RecurringExpense", back_populates="payments")
    user = relationship("User")
    transaction = relationship("Transaction")
