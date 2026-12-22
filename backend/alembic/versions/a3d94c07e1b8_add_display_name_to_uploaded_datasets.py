"""Let people give an uploaded file their own name."""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


revision: str = "a3d94c07e1b8"
down_revision: Union[str, None] = "7c1e0b9a4f52"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("uploaded_datasets", sa.Column("display_name", sa.String(length=120), nullable=True))


def downgrade() -> None:
    op.drop_column("uploaded_datasets", "display_name")
