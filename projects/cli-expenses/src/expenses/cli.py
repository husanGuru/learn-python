"""Шаги 3–5. Командная строка: add / list / report / export."""

from __future__ import annotations

import argparse
import datetime as dt
import logging
import sys
from collections.abc import Sequence
from pathlib import Path

from expenses.storage import ExpenseStorage, StorageError, default_db_path

logger = logging.getLogger(__name__)


def parse_date(value: str) -> dt.date:
    """Тип для argparse: дата в формате ГГГГ-ММ-ДД."""
    try:
        return dt.date.fromisoformat(value)
    except ValueError:
        raise argparse.ArgumentTypeError(
            f"неверная дата {value!r}, нужен формат ГГГГ-ММ-ДД"
        ) from None


def configure_logging(verbose: bool) -> None:
    logging.basicConfig(
        level=logging.DEBUG if verbose else logging.WARNING,
        format="%(levelname)s %(name)s: %(message)s",
    )


def cmd_add(args: argparse.Namespace, storage: ExpenseStorage) -> int:
    """expenses add СУММА КАТЕГОРИЯ [--date ГГГГ-ММ-ДД] [--note ТЕКСТ]"""
    # TODO (шаг 3): дата по умолчанию — сегодня; storage.add(...);
    # напечатайте «Добавлено: #<id> ...»; logger.info(...); верните 0.
    raise NotImplementedError


def cmd_list(args: argparse.Namespace, storage: ExpenseStorage) -> int:
    """expenses list [--category КАТЕГОРИЯ]"""
    # TODO (шаг 3): загрузить, (отфильтровать), отсортировать по дате и id, напечатать.
    # Пусто -> «Трат пока нет.»
    raise NotImplementedError


# TODO (шаг 4): cmd_report(args, storage) — печатает format_report(...)
# TODO (шаг 5): cmd_export(args, storage) — вызывает export_csv(...)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="expenses", description="Трекер расходов")
    parser.add_argument("--file", type=Path, default=None, help="JSON-файл с данными")
    parser.add_argument("-v", "--verbose", action="store_true", help="подробные логи")
    sub = parser.add_subparsers(dest="command", required=True)

    # TODO (шаг 3): подкоманда add: аргументы amount (float), category,
    #   --date (type=parse_date), --note (default=""); p.set_defaults(handler=cmd_add)
    # TODO (шаг 3): подкоманда list: --category; p.set_defaults(handler=cmd_list)
    # TODO (шаг 4): подкоманда report: --month ГГГГ-ММ
    # TODO (шаг 5): подкоманда export -> csv ПУТЬ (вложенные подкоманды)
    _ = sub  # уберите эту строку, когда начнёте использовать sub
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    configure_logging(args.verbose)
    storage = ExpenseStorage(args.file or default_db_path())
    try:
        return int(args.handler(args, storage))
    except (ValueError, StorageError) as exc:
        print(f"Ошибка: {exc}", file=sys.stderr)
        return 1
