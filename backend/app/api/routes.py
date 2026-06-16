from __future__ import annotations

import shutil
from pathlib import Path
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from sqlalchemy.orm import Session

from ..config import settings
from ..deps import get_db
from ..models import Category, Upload, User
from ..schemas.transaction import TransactionCategoryUpdate
from ..services.statement_ingest import (
    build_report,
    ensure_user,
    ingest_statement,
    list_transactions,
    update_transaction_category,
)

router = APIRouter(prefix="/api/v1")


@router.post("/uploads")
def create_upload(
    telegram_id: int = Form(...),
    username: str | None = Form(default=None),
    first_name: str | None = Form(default=None),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
) -> dict:
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF statements are supported")

    settings.upload_dir.mkdir(parents=True, exist_ok=True)
    suffix = Path(file.filename).suffix or ".pdf"
    stored_path = settings.upload_dir / f"{uuid4().hex}{suffix}"
    with stored_path.open("wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    user = ensure_user(db, telegram_id=telegram_id, username=username, first_name=first_name)
    upload = ingest_statement(db, user=user, file_path=stored_path, file_name=file.filename)

    count = db.query(Upload).filter(Upload.id == upload.id).one()
    transactions_count = len(list_transactions(db, upload_id=str(upload.id)))
    return {
        "upload_id": str(count.id),
        "status": count.status,
        "transactions_count": transactions_count,
    }


@router.get("/my-reports")
def get_my_reports(
    telegram_id: int = Query(...),
    db: Session = Depends(get_db),
) -> list[dict]:
    user = db.query(User).filter(User.telegram_id == telegram_id).one_or_none()
    if user is None:
        return []

    rows = (
        db.query(Upload)
        .filter(Upload.user_id == user.id)
        .order_by(Upload.created_at.desc())
        .limit(20)
        .all()
    )
    return [
        {
            "upload_id": str(row.id),
            "file_name": row.file_name,
            "status": row.status,
            "period_start": row.period_start.isoformat() if row.period_start else None,
            "period_end": row.period_end.isoformat() if row.period_end else None,
            "income_total": float(row.income_total) if row.income_total is not None else None,
            "expense_total": float(row.expense_total) if row.expense_total is not None else None,
            "closing_balance": float(row.closing_balance) if row.closing_balance is not None else None,
        }
        for row in rows
    ]


@router.get("/reports/{upload_id}")
def get_report(upload_id: UUID, db: Session = Depends(get_db)) -> dict:
    return build_report(db, str(upload_id))


@router.get("/uploads/{upload_id}/transactions")
def get_transactions(
    upload_id: UUID,
    category_id: UUID | None = None,
    direction: str | None = Query(default=None),
    search: str | None = Query(default=None),
    only_uncategorized: bool = Query(default=False),
    db: Session = Depends(get_db),
) -> list[dict]:
    items = list_transactions(
        db,
        upload_id=str(upload_id),
        category_id=str(category_id) if category_id else None,
        direction=direction,
        search=search,
        only_uncategorized=only_uncategorized,
    )
    return [
        {
            "id": str(item.id),
            "operation_datetime": item.operation_datetime.isoformat(),
            "direction": item.direction,
            "amount": float(item.amount),
            "merchant_raw": item.merchant_raw,
            "merchant_normalized": item.merchant_normalized,
            "description": item.description,
            "category_id": str(item.category_id) if item.category_id else None,
            "confidence": float(item.confidence) if item.confidence is not None else None,
        }
        for item in items
    ]


@router.patch("/transactions/{transaction_id}/category")
def patch_transaction_category(
    transaction_id: UUID,
    payload: TransactionCategoryUpdate,
    db: Session = Depends(get_db),
) -> dict:
    transaction = update_transaction_category(
        db,
        transaction_id=str(transaction_id),
        category_id=str(payload.category_id),
        create_rule=payload.create_rule,
    )
    return {
        "transaction_id": str(transaction.id),
        "category_id": str(transaction.category_id) if transaction.category_id else None,
        "merchant_normalized": transaction.merchant_normalized,
    }


@router.get("/categories")
def get_categories(db: Session = Depends(get_db)) -> list[dict]:
    rows = db.query(Category).order_by(Category.sort_order.asc(), Category.name.asc()).all()
    return [
        {
            "id": str(row.id),
            "name": row.name,
            "type": row.type,
            "parent_id": str(row.parent_id) if row.parent_id else None,
        }
        for row in rows
    ]
