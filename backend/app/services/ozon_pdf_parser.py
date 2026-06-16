from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal
from pathlib import Path
from typing import Literal

import pdfplumber


DATE_RE = re.compile(r"^\d{2}\.\d{2}\.\d{4}$")
DATETIME_RE = re.compile(r"^(?P<date>\d{2}\.\d{2}\.\d{4})\s+(?P<time>\d{2}:\d{2}:\d{2})$")
DOC_RE = re.compile(r"^\d{10,}$")
AMOUNT_LINE_RE = re.compile(r"^(?P<sign>[+-])\s*(?P<amount>[\d ]+\.\d{2})\s*₽$")
PERIOD_RE = re.compile(r"Период выписки:\s*(\d{2}\.\d{2}\.\d{4})\s*[–-]\s*(\d{2}\.\d{2}\.\d{4})")
OPENING_RE = re.compile(r"Входящий остаток:\s*([\d ]+\.\d{2})\s*₽")
INCOME_RE = re.compile(r"Итого зачислений за период:\s*([\d ]+\.\d{2})\s*₽")
EXPENSE_RE = re.compile(r"Итого списаний за период:\s*([\d ]+\.\d{2})\s*₽")
CLOSING_RE = re.compile(r"Исходящий остаток:\s*([\d ]+\.\d{2})\s*₽")
CARD_RE = re.compile(r"по карте\s+(\d{4})", re.IGNORECASE)
MERCHANT_IN_RE = re.compile(
    r"\bв\s+(.+?)\s+(?:дата\s+\d{4}-\d{2}-\s*\d{2}|$)",
    re.IGNORECASE,
)
RECIPIENT_RE = re.compile(r"(?:Получатель|Отправитель):\s*(.+?)(?:\. Без|\.|$)", re.IGNORECASE)
PAYEE_RE = re.compile(r"Платеж в пользу\s+(.+?)(?:,|\.|$)", re.IGNORECASE)


@dataclass(slots=True)
class ParsedTransaction:
    operation_datetime: datetime
    document_id: str
    description: str
    amount: Decimal
    direction: Literal["income", "expense"]
    currency: str
    card_last4: str | None
    merchant_raw: str | None
    operation_type: str
    raw_text: str


@dataclass(slots=True)
class ParsedStatement:
    period_start: date
    period_end: date
    opening_balance: Decimal | None
    closing_balance: Decimal | None
    income_total: Decimal | None
    expense_total: Decimal | None
    transactions: list[ParsedTransaction]


def parse_ozon_statement(file_path: str) -> ParsedStatement:
    path = Path(file_path)
    text = _extract_text_pdfplumber(path)
    lines = _normalize_lines(text)
    transactions = _parse_transactions(lines)

    if not transactions:
        text = _extract_text_pymupdf(path)
        lines = _normalize_lines(text)
        transactions = _parse_transactions(lines)

    period_match = PERIOD_RE.search(text)
    if not period_match:
        raise ValueError("Could not parse statement period")

    return ParsedStatement(
        period_start=_parse_date(period_match.group(1)),
        period_end=_parse_date(period_match.group(2)),
        opening_balance=_search_decimal(OPENING_RE, text),
        closing_balance=_search_decimal(CLOSING_RE, text),
        income_total=_search_decimal(INCOME_RE, text),
        expense_total=_search_decimal(EXPENSE_RE, text),
        transactions=transactions,
    )


def _extract_text_pdfplumber(path: Path) -> str:
    with pdfplumber.open(path) as pdf:
        return "\n".join((page.extract_text() or "") for page in pdf.pages)


def _extract_text_pymupdf(path: Path) -> str:
    import fitz

    document = fitz.open(path)
    return "\n".join(page.get_text() for page in document)


def _normalize_lines(text: str) -> list[str]:
    cleaned: list[str] = []
    for raw_line in text.splitlines():
        line = " ".join(raw_line.replace("\xa0", " ").split())
        if not line:
            continue
        if line in {
            "Дата операции",
            "Документ",
            "Назначение платежа",
            "Сумма операции",
            "Российские рубли",
            "Валюта",
        }:
            continue
        if re.fullmatch(r"\d{1,2}", line):
            continue
        cleaned.append(line)
    return cleaned


def _parse_transactions(lines: list[str]) -> list[ParsedTransaction]:
    items: list[ParsedTransaction] = []
    i = 0
    while i < len(lines):
        parsed_start = _consume_datetime(lines, i)
        if not parsed_start:
            i += 1
            continue

        operation_dt, next_idx = parsed_start
        if next_idx >= len(lines):
            break

        doc_line = lines[next_idx]
        document_id, description_seed = _split_document_and_description(doc_line)
        if not document_id:
            i += 1
            continue

        description_lines = []
        if description_seed:
            description_lines.append(description_seed)
        i = next_idx + 1

        amount: Decimal | None = None
        direction: Literal["income", "expense"] | None = None

        while i < len(lines):
            amount_match = AMOUNT_LINE_RE.match(lines[i])
            if amount_match:
                direction = "income" if amount_match.group("sign") == "+" else "expense"
                amount = _parse_decimal(amount_match.group("amount"))
                if i + 1 < len(lines) and AMOUNT_LINE_RE.match(lines[i + 1]):
                    i += 2
                else:
                    i += 1
                break
            description_lines.append(lines[i])
            i += 1

        if amount is None or direction is None:
            continue

        description = " ".join(description_lines).strip()
        items.append(
            ParsedTransaction(
                operation_datetime=operation_dt,
                document_id=document_id,
                description=description,
                amount=amount,
                direction=direction,
                currency="RUB",
                card_last4=_extract_card_last4(description),
                merchant_raw=_extract_merchant(description),
                operation_type=_detect_operation_type(description),
                raw_text="\n".join([operation_dt.strftime("%d.%m.%Y %H:%M:%S"), document_id, *description_lines]),
            )
        )

    return items


def _consume_datetime(lines: list[str], index: int) -> tuple[datetime, int] | None:
    direct = DATETIME_RE.match(lines[index])
    if direct:
        return (
            datetime.strptime(
                f"{direct.group('date')} {direct.group('time')}",
                "%d.%m.%Y %H:%M:%S",
            ),
            index + 1,
        )

    if index + 1 < len(lines) and DATE_RE.match(lines[index]) and re.match(r"^\d{2}:\d{2}:\d{2}$", lines[index + 1]):
        return (
            datetime.strptime(f"{lines[index]} {lines[index + 1]}", "%d.%m.%Y %H:%M:%S"),
            index + 2,
        )

    return None


def _split_document_and_description(line: str) -> tuple[str | None, str | None]:
    if DOC_RE.match(line):
        return line, None
    match = re.match(r"^(\d{10,})(.+)$", line)
    if match:
        return match.group(1), match.group(2).strip()
    return None, None


def _extract_card_last4(description: str) -> str | None:
    match = CARD_RE.search(description)
    return match.group(1) if match else None


def _extract_merchant(description: str) -> str | None:
    for pattern in (RECIPIENT_RE, PAYEE_RE, MERCHANT_IN_RE):
        match = pattern.search(description)
        if match:
            return _clean_merchant(match.group(1))
    if "Платформе Ozon" in description or "Платформе Ozon" in description:
        return "Ozon"
    return None


def _detect_operation_type(description: str) -> str:
    if description.startswith("Оплата товаров по карте"):
        return "card_purchase"
    if description.startswith("Возврат оплаты товаров по карте"):
        return "card_refund"
    if description.startswith("Возврат оплаты за товары/услуги"):
        return "refund"
    if description.startswith("Перевод собственных средств"):
        return "internal_transfer"
    if description.startswith("Перевод"):
        return "sbp_transfer"
    if description.startswith("Взнос наличных"):
        return "cash_deposit"
    if description.startswith("Платеж в пользу"):
        return "bill_payment"
    if description.startswith("Оплата товаров/услуг на Платформе Ozon"):
        return "marketplace_purchase"
    return "other"


def _parse_date(value: str) -> date:
    return datetime.strptime(value, "%d.%m.%Y").date()


def _search_decimal(pattern: re.Pattern[str], text: str) -> Decimal | None:
    match = pattern.search(text)
    if not match:
        return None
    return _parse_decimal(match.group(1))


def _parse_decimal(value: str) -> Decimal:
    normalized = value.replace(" ", "")
    return Decimal(normalized)


def _clean_merchant(value: str) -> str:
    cleaned = value.strip().strip('"').strip()
    cleaned = cleaned.rstrip(".").strip()
    if cleaned.count('"') == 1:
        cleaned = cleaned.replace('"', "")
    return cleaned
