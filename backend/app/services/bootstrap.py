from __future__ import annotations

import uuid
from decimal import Decimal
from datetime import date, datetime, timedelta
from sqlalchemy.orm import Session

from ..database import Base, engine
from ..models import Category, User, Upload, Transaction
from .category_seed import CATEGORY_TREE


def init_database() -> None:
    Base.metadata.create_all(bind=engine)


def seed_categories(db: Session) -> None:
    if db.query(Category).first():
        return

    created_by_name: dict[tuple[str, str], Category] = {}

    for sort_order, (name, category_type, parent_name) in enumerate(CATEGORY_TREE, start=1):
        parent = created_by_name.get((parent_name, category_type)) if parent_name else None
        category = Category(
            name=name,
            type=category_type,
            parent_id=parent.id if parent else None,
            sort_order=sort_order,
        )
        db.add(category)
        db.flush()
        created_by_name[(name, category_type)] = category

    db.commit()


def seed_demo_data(db: Session) -> None:
    demo_upload_id = uuid.UUID("b04d55f6-f671-4453-899e-9b6fff99e8a2")
    
    if db.query(Upload).filter(Upload.id == demo_upload_id).first():
        return

    demo_user = db.query(User).filter(User.telegram_id == 123456789).first()
    if not demo_user:
        demo_user = User(
            telegram_id=123456789,
            username="demo_user",
            first_name="Demo",
        )
        db.add(demo_user)
        db.flush()

    demo_upload = Upload(
        id=demo_upload_id,
        user_id=demo_user.id,
        file_name="demo_statement.pdf",
        file_path="/dummy/path/demo_statement.pdf",
        file_type="application/pdf",
        status="processed",
        period_start=date(2026, 5, 1),
        period_end=date(2026, 5, 19),
        income_total=Decimal("150000.00"),
        expense_total=Decimal("45600.50"),
        opening_balance=Decimal("10000.00"),
        closing_balance=Decimal("114399.50"),
        processed_at=datetime.now()
    )
    db.add(demo_upload)
    db.flush()

    cat_salary = db.query(Category).filter(Category.name == "Зарплата", Category.type == "income").first()
    cat_groceries = db.query(Category).filter(Category.name == "Продукты", Category.type == "expense").first()
    cat_cafe = db.query(Category).filter(Category.name == "Кафе и рестораны", Category.type == "expense").first()
    cat_transport = db.query(Category).filter(Category.name == "Общественный транспорт", Category.type == "expense").first()
    cat_taxi = db.query(Category).filter(Category.name == "Такси", Category.type == "expense").first()
    cat_ozon = db.query(Category).filter(Category.name == "Ozon", Category.type == "expense").first()

    transactions_data = [
        {"direction": "income", "amount": Decimal("150000.00"), "merchant_raw": "Зарплата ООО Ромашка", "merchant_normalized": "ООО Ромашка", "description": "Зачисление заработной платы", "category_id": cat_salary.id if cat_salary else None, "days_offset": 1},
        {"direction": "expense", "amount": Decimal("5200.00"), "merchant_raw": "Пятерочка", "merchant_normalized": "Пятерочка", "description": "Покупка продуктов", "category_id": cat_groceries.id if cat_groceries else None, "days_offset": 2},
        {"direction": "expense", "amount": Decimal("1500.50"), "merchant_raw": "Вкусно и Точка", "merchant_normalized": "Вкусно и Точка", "description": "Обед", "category_id": cat_cafe.id if cat_cafe else None, "days_offset": 3},
        {"direction": "expense", "amount": Decimal("120.00"), "merchant_raw": "Московский Метрополитен", "merchant_normalized": "Метро", "description": "Оплата проезда", "category_id": cat_transport.id if cat_transport else None, "days_offset": 3},
        {"direction": "expense", "amount": Decimal("850.00"), "merchant_raw": "Яндекс Go", "merchant_normalized": "Яндекс Такси", "description": "Поездка на такси", "category_id": cat_taxi.id if cat_taxi else None, "days_offset": 4},
        {"direction": "expense", "amount": Decimal("12000.00"), "merchant_raw": "OZON.RU", "merchant_normalized": "Ozon", "description": "Покупка товаров", "category_id": cat_ozon.id if cat_ozon else None, "days_offset": 5},
        {"direction": "expense", "amount": Decimal("800.00"), "merchant_raw": "Кофемания", "merchant_normalized": "Кофемания", "description": "Кофе", "category_id": cat_cafe.id if cat_cafe else None, "days_offset": 6},
        {"direction": "expense", "amount": Decimal("3500.00"), "merchant_raw": "Азбука Вкуса", "merchant_normalized": "Азбука Вкуса", "description": "Покупка продуктов", "category_id": cat_groceries.id if cat_groceries else None, "days_offset": 7},
        {"direction": "expense", "amount": Decimal("900.00"), "merchant_raw": "Ситимобил", "merchant_normalized": "Ситимобил", "description": "Такси", "category_id": cat_taxi.id if cat_taxi else None, "days_offset": 8},
        {"direction": "expense", "amount": Decimal("120.00"), "merchant_raw": "Московский Метрополитен", "merchant_normalized": "Метро", "description": "Оплата проезда", "category_id": cat_transport.id if cat_transport else None, "days_offset": 9},
        {"direction": "expense", "amount": Decimal("18000.00"), "merchant_raw": "OZON.RU", "merchant_normalized": "Ozon", "description": "Покупка товаров", "category_id": cat_ozon.id if cat_ozon else None, "days_offset": 10},
        {"direction": "expense", "amount": Decimal("2610.00"), "merchant_raw": "Перекресток", "merchant_normalized": "Перекресток", "description": "Продукты", "category_id": cat_groceries.id if cat_groceries else None, "days_offset": 11},
    ]

    base_date = datetime(2026, 5, 1, 10, 0, 0)
    for t_data in transactions_data:
        op_date = base_date + timedelta(days=t_data["days_offset"])
        txn = Transaction(
            user_id=demo_user.id,
            upload_id=demo_upload.id,
            operation_datetime=op_date,
            direction=t_data["direction"],
            amount=t_data["amount"],
            currency="RUB",
            merchant_raw=t_data["merchant_raw"],
            merchant_normalized=t_data["merchant_normalized"],
            description=t_data["description"],
            operation_type="card_payment" if t_data["direction"] == "expense" else "transfer_in",
            category_id=t_data["category_id"],
            raw_text=f"{op_date.strftime('%d.%m.%Y')} {t_data['merchant_raw']} {t_data['amount']}",
            confidence=Decimal("0.95")
        )
        db.add(txn)
    
    db.commit()
