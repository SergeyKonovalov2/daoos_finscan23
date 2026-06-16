from __future__ import annotations

import re


MERCHANT_ALIASES = {
    "MAGNIT": "Магнит",
    "АО ТАНДЕР": "Магнит",
    "PYATEROCHKA": "Пятёрочка",
    "ООО АГРОТОРГ": "Пятёрочка",
    "ПЕРЕКРЕ": "Перекрёсток",
    "MONETKA": "Монетка",
    "YANDEX*4121*GO": "Яндекс Go",
    "CARSHARING CARS7": "Cars7",
    "OZON": "Ozon",
    "OZON TRAVEL": "Ozon Travel",
    "TYUMEN.BILET": "Тюмень Билет",
    "WWW.CBILETOM.RU": "Тюмень Билет",
    "БЕГЕТ": "Beget",
    "ООО БЕГЕТ": "Beget",
    "ПЭЙМАСТЕР": "PayMaster",
    "PIKE PAYMENT SERVICES PROVIDER": "PayMaster",
    "PROXYAPI": "ProxyAPI",
    "ХЭДХАНТЕР": "HeadHunter",
    "ООО ХЭДХАНТЕР": "HeadHunter",
    "МЕГАФОН": "Мегафон",
    "Т-МОБАЙЛ": "Т-Мобайл",
    "APTECHNOE": "Аптека",
    "Y.M*YACHARITY": "Яндекс Благотворительность",
    "BURGER KING": "Burger King",
    "PIZZA MIA": "Pizza Mia",
    "SUPERMARKET": "Супермаркет",
    "GALAMART": "Галамарт",
    "GIPERMARKET RICH FEMIL": "Rich Family",
}


def normalize_merchant(merchant_raw: str | None, description: str) -> str | None:
    candidate = (merchant_raw or "").strip()
    if not candidate:
        candidate = _fallback_candidate(description)
    if not candidate:
        return None

    upper_candidate = _normalize_key(candidate)
    for needle, normalized in MERCHANT_ALIASES.items():
        if needle in upper_candidate:
            return normalized
    return candidate.strip()


def _fallback_candidate(description: str) -> str | None:
    in_match = re.search(r"\bв\s+(.+?)\s+(?:дата\s+\d{4}-\d{2}-\d{2}|$)", description)
    if in_match:
        return in_match.group(1).strip().strip('"')
    for label in ("Получатель:", "Отправитель:", "Платеж в пользу"):
        if label in description:
            fragment = description.split(label, 1)[1]
            return fragment.split(".")[0].split(",")[0].strip().strip('"')
    if "Платформе Ozon" in description:
        return "Ozon"
    return None


def _normalize_key(value: str) -> str:
    compact = " ".join(value.upper().split())
    return compact.replace("Ё", "Е")
