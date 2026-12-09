"""Шаг 4. Отчёт за месяц."""

from __future__ import annotations

from collections.abc import Iterable

from expenses.models import Expense


def filter_by_month(expenses: Iterable[Expense], month: str) -> list[Expense]:
    """Оставить траты за месяц вида "2025-03".

    Неверный формат месяца -> ValueError("Неверный месяц ...").
    """
    # TODO (шаг 4): datetime.strptime(month, "%Y-%m") проверит формат
    raise NotImplementedError


def totals_by_category(expenses: Iterable[Expense]) -> dict[str, float]:
    """Сумма по категориям, от большей к меньшей (округлите до 2 знаков)."""
    # TODO (шаг 4)
    raise NotImplementedError


def format_report(month: str, expenses: Iterable[Expense]) -> str:
    """Текст отчёта.

    Нет трат -> "Нет трат за 2025-03". Иначе заголовок «Расходы за 2025-03»,
    по строке на категорию (название и сумма с двумя знаками) и строка «Итого».
    """
    # TODO (шаг 4)
    raise NotImplementedError
