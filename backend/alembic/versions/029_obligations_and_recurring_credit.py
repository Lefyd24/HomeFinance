"""obligations (one-off amounts owed by a date) and recurring overpayment credit

Revision ID: 029
Revises: 028
Create Date: 2026-12-01
"""

import sqlalchemy as sa
from alembic import op

revision = "029"
down_revision = "028"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "obligations",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("direction", sa.String(length=20), nullable=False),
        sa.Column("counterparty", sa.String(length=200), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("amount", sa.Float(), nullable=False),
        sa.Column("due_date", sa.Date(), nullable=True),
        sa.Column("account_id", sa.Integer(), nullable=True),
        sa.Column("category_id", sa.Integer(), nullable=True),
        sa.Column("notify_enabled", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("notify_days_before", sa.Integer(), nullable=True),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="open"),
        sa.Column("settled_at", sa.Date(), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=True),
        sa.Column("updated_at", sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"]),
        sa.ForeignKeyConstraint(["account_id"], ["accounts.id"]),
        sa.ForeignKeyConstraint(["category_id"], ["categories.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_obligations_id"), "obligations", ["id"], unique=False)
    op.create_index(op.f("ix_obligations_user_id"), "obligations", ["user_id"], unique=False)

    op.create_table(
        "obligation_payments",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("obligation_id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("amount", sa.Float(), nullable=False),
        sa.Column("payment_date", sa.Date(), nullable=False),
        sa.Column("transaction_id", sa.Integer(), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(["obligation_id"], ["obligations.id"]),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"]),
        sa.ForeignKeyConstraint(["transaction_id"], ["transactions.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_obligation_payments_id"), "obligation_payments", ["id"], unique=False)
    op.create_index(
        op.f("ix_obligation_payments_obligation_id"),
        "obligation_payments",
        ["obligation_id"],
        unique=False,
    )

    with op.batch_alter_table("recurring_expenses") as batch:
        batch.add_column(
            sa.Column("credit_balance", sa.Float(), nullable=False, server_default="0")
        )
    with op.batch_alter_table("recurring_expense_payments") as batch:
        batch.add_column(sa.Column("credit_used", sa.Float(), nullable=False, server_default="0"))
        batch.add_column(sa.Column("credit_added", sa.Float(), nullable=False, server_default="0"))


def downgrade():
    with op.batch_alter_table("recurring_expense_payments") as batch:
        batch.drop_column("credit_added")
        batch.drop_column("credit_used")
    with op.batch_alter_table("recurring_expenses") as batch:
        batch.drop_column("credit_balance")
    op.drop_index(op.f("ix_obligation_payments_obligation_id"), table_name="obligation_payments")
    op.drop_index(op.f("ix_obligation_payments_id"), table_name="obligation_payments")
    op.drop_table("obligation_payments")
    op.drop_index(op.f("ix_obligations_user_id"), table_name="obligations")
    op.drop_index(op.f("ix_obligations_id"), table_name="obligations")
    op.drop_table("obligations")
