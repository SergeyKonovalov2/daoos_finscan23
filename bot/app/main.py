from __future__ import annotations

import asyncio

from aiogram import Bot, Dispatcher, F
from aiogram.filters import Command
from aiogram.types import InlineKeyboardButton, InlineKeyboardMarkup, Message

from .client import fetch_my_reports, fetch_report, upload_statement
from .config import settings

dp = Dispatcher()


def _report_url(upload_id: str) -> str:
    return f"{settings.frontend_public_url.rstrip('/')}/?upload_id={upload_id}"


@dp.message(Command("start"))
async def start_handler(message: Message) -> None:
    await message.answer(
        "Пришлите PDF-выписку банка. Сейчас MVP разбирает Ozon Bank и показывает расходы в mobile-first интерфейсе."
    )


@dp.message(Command("help"))
async def help_handler(message: Message) -> None:
    await message.answer(
        "/start — инструкция\n"
        "/my_reports — последние разборы\n\n"
        "Поддерживаемый сценарий MVP: PDF Ozon Bank -> разбор операций -> категории -> ручная корректировка."
    )


@dp.message(Command("my_reports"))
async def my_reports_handler(message: Message) -> None:
    if not message.from_user:
        return
    items = await fetch_my_reports(message.from_user.id)
    if not items:
        await message.answer("Пока нет загруженных выписок.")
        return

    lines = []
    for item in items[:5]:
        period = "—"
        if item["period_start"] and item["period_end"]:
            period = f'{item["period_start"]} – {item["period_end"]}'
        lines.append(
            f'• {item["file_name"]}\n'
            f'  Период: {period}\n'
            f'  Расходы: {item["expense_total"]}\n'
            f'  Ссылка: {_report_url(item["upload_id"])}'
        )
    await message.answer("\n\n".join(lines))


@dp.message(F.document)
async def document_handler(message: Message, bot: Bot) -> None:
    if not message.from_user or not message.document:
        return
    if not (message.document.file_name or "").lower().endswith(".pdf"):
        await message.answer("Нужен PDF-файл выписки.")
        return

    await message.answer("Файл получен. Разбираю операции...")
    telegram_file = await bot.get_file(message.document.file_id)
    content = await bot.download_file(telegram_file.file_path)
    payload = await upload_statement(
        telegram_id=message.from_user.id,
        username=message.from_user.username,
        first_name=message.from_user.first_name,
        file_name=message.document.file_name or "statement.pdf",
        content=content.read(),
    )
    report = await fetch_report(payload["upload_id"])
    totals = report["totals"]
    text = (
        "Выписка разобрана ✅\n\n"
        f"Период: {report['period']['start']}–{report['period']['end']}\n"
        f"Операций: {payload['transactions_count']}\n"
        f"Доходы: {totals['income']} ₽\n"
        f"Расходы: {totals['expense']} ₽\n"
        f"Нераспределено: {report['uncategorized_count']}\n\n"
        "Нажмите кнопку ниже, чтобы разнести расходы по статьям."
    )
    keyboard = InlineKeyboardMarkup(
        inline_keyboard=[
            [InlineKeyboardButton(text="Открыть разбор", url=_report_url(payload["upload_id"]))]
        ]
    )
    await message.answer(text, reply_markup=keyboard)


async def _run() -> None:
    bot = Bot(token=settings.bot_token)
    await dp.start_polling(bot)


def main() -> None:
    asyncio.run(_run())


if __name__ == "__main__":
    main()
