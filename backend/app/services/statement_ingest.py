from __future__ import annotations

from collections import defaultdict
from datetime import datetime
from pathlib import Path
from typing import Any

from sqlalchemy import func
from sqlalchemy.orm import Session

from ..models import Category, CategoryRule, Transaction, Upload, User
from .category_engine import categorize_transaction
from .ozon_pdf_parser import parse_ozon_statement
from .transaction_normalizer import normalize_merchant


def ensure_user(
    db: Session,
    *,
    telegram_id: int,
    username: str | None = None,
    first_name: str | None = None,
) -> User:
    user = db.query(User).filter(User.telegram_id == telegram_id).one_or_none()
    if user:
        return user

    user = User(telegram_id=telegram_id, username=username, first_name=first_name)
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def ingest_statement(
    db: Session,
    *,
    user: User,
    file_path: Path,
    file_name: str,
) -> Upload:
    parsed = parse_ozon_statement(str(file_path))

    upload = Upload(
        user_id=user.id,
        file_name=file_name,
        file_path=str(file_path),
        file_type="application/pdf",
        source_type="pdf",
        status="processing",
        period_start=parsed.period_start,
        period_end=parsed.period_end,
        income_total=parsed.income_total,
        expense_total=parsed.expense_total,
        opening_balance=parsed.opening_balance,
        closing_balance=parsed.closing_balance,
    )
    db.add(upload)
    db.flush()

    user_rules = {
        row.merchant_pattern: row.category.name
        for row in db.query(CategoryRule).join(Category).filter(CategoryRule.user_id == user.id).all()
    }
    category_index = {(row.name, row.type): row for row in db.query(Category).all()}

    for item in parsed.transactions:
        merchant_normalized = normalize_merchant(item.merchant_raw, item.description)
        categorization = categorize_transaction(
            merchant_normalized,
            operation_type=item.operation_type,
            description=item.description,
            user_rules=user_rules,
        )
        category_type = "income" if item.direction == "income" else "expense"
        category = category_index.get((categorization.category_name, category_type))
        if category is None and categorization.category_name == "Нераспределённое":
            category = category_index.get(("Нераспределённое", "expense"))

        transaction = Transaction(
            user_id=user.id,
            upload_id=upload.id,
            operation_datetime=item.operation_datetime,
            document_id=item.document_id,
            direction=item.direction,
            amount=item.amount,
            currency=item.currency,
            card_last4=item.card_last4,
            merchant_raw=item.merchant_raw,
            merchant_normalized=merchant_normalized,
            description=item.description,
            operation_type=item.operation_type,
            category_id=category.id if category else None,
            raw_text=item.raw_text,
            confidence=categorization.confidence,
        )
        db.add(transaction)

    upload.status = "processed"
    upload.processed_at = datetime.utcnow()
    db.commit()
    db.refresh(upload)
    return upload


def build_report(db: Session, upload_id: str) -> dict[str, Any]:
    upload = db.query(Upload).filter(Upload.id == upload_id).one()
    rows = (
        db.query(
            Category.id,
            Category.name,
            func.sum(Transaction.amount),
            func.count(Transaction.id),
        )
        .join(Category, Category.id == Transaction.category_id)
        .filter(Transaction.upload_id == upload.id, Transaction.direction == "expense")
        .group_by(Category.id, Category.name)
        .order_by(func.sum(Transaction.amount).desc())
        .all()
    )
    uncategorized_count = (
        db.query(func.count(Transaction.id))
        .outerjoin(Category, Category.id == Transaction.category_id)
        .filter(Transaction.upload_id == upload.id, Category.name == "Нераспределённое")
        .scalar()
    )

    return {
        "period": {
            "start": upload.period_start.isoformat() if upload.period_start else None,
            "end": upload.period_end.isoformat() if upload.period_end else None,
        },
        "totals": {
            "income": upload.income_total,
            "expense": upload.expense_total,
            "opening_balance": upload.opening_balance,
            "closing_balance": upload.closing_balance,
        },
        "categories": [
            {
                "category_id": category_id,
                "name": name,
                "amount": amount,
                "transactions_count": count,
            }
            for category_id, name, amount, count in rows
        ],
        "uncategorized_count": uncategorized_count or 0,
    }


def list_transactions(
    db: Session,
    *,
    upload_id: str,
    category_id: str | None = None,
    direction: str | None = None,
    search: str | None = None,
    only_uncategorized: bool = False,
) -> list[Transaction]:
    query = db.query(Transaction).filter(Transaction.upload_id == upload_id)
    if category_id:
        query = query.filter(Transaction.category_id == category_id)
    if direction:
        query = query.filter(Transaction.direction == direction)
    if search:
        like = f"%{search}%"
        query = query.filter(
            (Transaction.merchant_raw.ilike(like))
            | (Transaction.merchant_normalized.ilike(like))
            | (Transaction.description.ilike(like))
        )
    if only_uncategorized:
        uncategorized = db.query(Category.id).filter(Category.name == "Нераспределённое").scalar_subquery()
        query = query.filter(Transaction.category_id == uncategorized)
    return query.order_by(Transaction.operation_datetime.desc()).all()


def update_transaction_category(
    db: Session,
    *,
    transaction_id: str,
    category_id: str,
    create_rule: bool,
) -> Transaction:
    transaction = db.query(Transaction).filter(Transaction.id == transaction_id).one()
    transaction.category_id = category_id

    if create_rule and transaction.merchant_normalized:
        exists = (
            db.query(CategoryRule)
            .filter(
                CategoryRule.user_id == transaction.user_id,
                CategoryRule.merchant_pattern == transaction.merchant_normalized,
            )
            .one_or_none()
        )
        if exists is None:
            db.add(
                CategoryRule(
                    user_id=transaction.user_id,
                    merchant_pattern=transaction.merchant_normalized,
                    category_id=category_id,
                    priority=10,
                )
            )

    db.commit()
    db.refresh(transaction)
    return transaction
