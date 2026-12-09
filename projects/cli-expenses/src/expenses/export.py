"""Шаг 5. Экспорт в CSV."""

from __future__ import annotations

from collections.abc import Iterable
from pathlib import Path

from expenses.models import Expense

CSV_FIELDS = ["id", "date", "amount", "category", "note"]


def export_csv(expenses: Iterable[Expense], path: Path) -> int:
    """Записать траты в CSV (заголовок CSV_FIELDS) и вернуть число записанных строк.

    Используйте модуль csv; файл открывайте с newline="" и encoding="utf-8".
    """
    # TODO (шаг 5)
    raise NotImplementedError
