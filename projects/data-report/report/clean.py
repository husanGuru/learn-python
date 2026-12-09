"""Шаг 2. Очистка данных."""

from __future__ import annotations

import pandas as pd

DATE_FORMATS = ("%Y-%m-%d", "%d.%m.%Y")

CLEAN_COLUMNS = [
    "order_id",
    "date",
    "customer",
    "category",
    "product",
    "quantity",
    "unit_price",
    "revenue",
]


def parse_dates(values: pd.Series) -> pd.Series:
    """Разобрать даты в нескольких форматах (DATE_FORMATS).

    Всё, что не удалось разобрать (мусор, пропуски), становится NaT.
    """
    # TODO (шаг 2): для каждого формата pd.to_datetime(values, format=..., errors="coerce"),
    # результаты объедините через .fillna(...)
    raise NotImplementedError


def clean_sales(df: pd.DataFrame) -> pd.DataFrame:
    """Вернуть очищенную копию таблицы (исходную не меняем!).

    Что нужно сделать:
      1. category: убрать пробелы по краям, привести к нижнему регистру;
         product: убрать пробелы по краям;
      2. customer: пропуски заменить на "unknown";
      3. date: parse_dates; строки с нераспознанной датой удалить;
      4. quantity и unit_price: удалить строки с пропусками;
      5. удалить строки с quantity <= 0 (возвраты и ошибки) или unit_price <= 0;
      6. удалить дубликаты заказов по order_id (оставить первый);
      7. quantity привести к int, order_id — к int;
      8. добавить колонку revenue = quantity * unit_price;
      9. сбросить индекс; колонки — ровно CLEAN_COLUMNS в этом порядке.
    """
    # TODO (шаг 2)
    raise NotImplementedError
