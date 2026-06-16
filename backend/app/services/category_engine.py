from __future__ import annotations

from dataclasses import dataclass


SYSTEM_CATEGORY_RULES = {
    "Магнит": "Продукты",
    "Супермаркет": "Продукты",
    "Пятёрочка": "Продукты",
    "Перекрёсток": "Продукты",
    "Лента": "Продукты",
    "Монетка": "Продукты",
    "Галамарт": "Прочие покупки",
    "Rich Family": "Семья и дети",
    "Яндекс Go": "Такси",
    "Cars7": "Каршеринг",
    "Тюмень Билет": "Общественный транспорт",
    "Ozon": "Ozon",
    "Ozon Travel": "Путешествия",
    "Beget": "Хостинг",
    "PayMaster": "Бизнес",
    "ProxyAPI": "API / AI-сервисы",
    "HeadHunter": "Найм",
    "Мегафон": "Связь",
    "Т-Мобайл": "Связь",
    "Аптека": "Здоровье",
    "Яндекс Благотворительность": "Благотворительность",
    "Burger King": "Кафе и рестораны",
    "Pizza Mia": "Кафе и рестораны",
}


@dataclass(slots=True)
class CategorizationResult:
    category_name: str
    confidence: float
    source: str


def categorize_transaction(
    merchant_normalized: str | None,
    *,
    operation_type: str | None = None,
    description: str | None = None,
    user_rules: dict[str, str] | None = None,
) -> CategorizationResult:
    if merchant_normalized and user_rules and merchant_normalized in user_rules:
        return CategorizationResult(category_name=user_rules[merchant_normalized], confidence=0.99, source="user_rule")

    if merchant_normalized and merchant_normalized in SYSTEM_CATEGORY_RULES:
        return CategorizationResult(
            category_name=SYSTEM_CATEGORY_RULES[merchant_normalized],
            confidence=0.85,
            source="system_rule",
        )

    text = f"{merchant_normalized or ''} {description or ''}"
    if operation_type == "internal_transfer":
        return CategorizationResult(category_name="Внутренние переводы", confidence=0.9, source="operation_type")
    if operation_type == "bill_payment":
        return CategorizationResult(category_name="Связь", confidence=0.75, source="operation_type")
    if "Получатель:" in (description or ""):
        return CategorizationResult(category_name="Переводы людям", confidence=0.7, source="description_rule")
    if "Отправитель:" in (description or ""):
        return CategorizationResult(category_name="Переводы", confidence=0.7, source="description_rule")
    if "АО Тандер" in text or "АО ТОРГОВЫЙ ДОМ ПЕРЕКРЕ" in text:
        return CategorizationResult(category_name="Продукты", confidence=0.72, source="description_rule")

    return CategorizationResult(category_name="Нераспределённое", confidence=0.1, source="fallback")
