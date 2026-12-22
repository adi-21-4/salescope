"""Scope duplicate-row detection to a single dataset instead of the whole shop."""

from typing import Sequence, Union

from alembic import op


revision: str = "7c1e0b9a4f52"
down_revision: Union[str, None] = "5a6dd62d05df"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.drop_constraint("uq_sales_records_shop_hash", "sales_records", type_="unique")
    op.create_unique_constraint("uq_sales_records_dataset_hash", "sales_records", ["dataset_id", "row_hash"])


def downgrade() -> None:
    # Fails if the same row now exists in two datasets of one shop; resolve those first.
    op.drop_constraint("uq_sales_records_dataset_hash", "sales_records", type_="unique")
    op.create_unique_constraint("uq_sales_records_shop_hash", "sales_records", ["shop_id", "row_hash"])
