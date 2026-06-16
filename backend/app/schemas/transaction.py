import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel


class TransactionRead(BaseModel):
    id: uuid.UUID
    operation_datetime: datetime
    direction: str
    amount: Decimal
    merchant_raw: str | None = None
    merchant_normalized: str | None = None
    description: str
    category_id: uuid.UUID | None = None


class TransactionCategoryUpdate(BaseModel):
    category_id: uuid.UUID
    create_rule: bool = True
