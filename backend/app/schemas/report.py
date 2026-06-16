import uuid
from decimal import Decimal

from pydantic import BaseModel


class PeriodRead(BaseModel):
    start: str | None = None
    end: str | None = None


class TotalsRead(BaseModel):
    income: Decimal | None = None
    expense: Decimal | None = None
    opening_balance: Decimal | None = None
    closing_balance: Decimal | None = None


class CategorySummaryRead(BaseModel):
    category_id: uuid.UUID
    name: str
    amount: Decimal
    transactions_count: int


class ReportRead(BaseModel):
    period: PeriodRead
    totals: TotalsRead
    categories: list[CategorySummaryRead]
    uncategorized_count: int
