"""Шаг 3. Метрики. Все функции принимают ОЧИЩЕННУЮ таблицу (см. clean_sales)."""

from __future__ import annotations

import pandas as pd


def revenue_by_month(df: pd.DataFrame) -> pd.Series:
    """Выручка по месяцам: индекс — строки "2024-01", по возрастанию; name="revenue"."""
    # TODO (шаг 3): df["date"].dt.to_period("M"), groupby, sum
    raise NotImplementedError


def revenue_by_category(df: pd.DataFrame) -> pd.Series:
    """Выручка по категориям, от большей к меньшей; name="revenue"."""
    # TODO (шаг 3)
    raise NotImplementedError


def top_products(df: pd.DataFrame, n: int = 5) -> pd.DataFrame:
    """Топ-n товаров по выручке.

    Колонки: product, revenue, quantity (суммы по товару); сортировка по revenue
    по убыванию; индекс обычный 0..n-1.
    """
    # TODO (шаг 3): groupby("product").agg(...)
    raise NotImplementedError


def average_order_value(df: pd.DataFrame) -> float:
    """Средний чек: средняя выручка на заказ (сначала сложите строки по order_id)."""
    # TODO (шаг 3)
    raise NotImplementedError
