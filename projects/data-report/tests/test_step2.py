"""Шаг 2: очистка. Запуск: uv run pytest tests/test_step2.py"""

import pandas as pd
import pytest

from report.clean import CLEAN_COLUMNS, clean_sales, parse_dates


def test_parse_dates_multiple_formats() -> None:
    result = parse_dates(pd.Series(["2024-01-05", "15.01.2024", "oops", None]))
    assert pd.api.types.is_datetime64_any_dtype(result)
    assert result.iloc[0] == pd.Timestamp(2024, 1, 5)
    assert result.iloc[1] == pd.Timestamp(2024, 1, 15)
    assert result.isna().tolist() == [False, False, True, True]


def test_parse_dates_impossible_date_is_nat() -> None:
    assert parse_dates(pd.Series(["31.02.2024"])).isna().all()


def test_clean_keeps_only_valid_rows(raw_sales: pd.DataFrame) -> None:
    result = clean_sales(raw_sales)
    # остаются заказы 1, 2, 3, 8; остальные: дубль, нет количества, плохая дата,
    # нет цены, отрицательное количество
    assert result["order_id"].tolist() == [1, 2, 3, 8]


def test_clean_columns_and_index(raw_sales: pd.DataFrame) -> None:
    result = clean_sales(raw_sales)
    assert list(result.columns) == CLEAN_COLUMNS
    assert result.index.tolist() == [0, 1, 2, 3]


def test_clean_normalizes_text(raw_sales: pd.DataFrame) -> None:
    result = clean_sales(raw_sales)
    assert result["category"].tolist() == ["electronics", "electronics", "books", "books"]
    assert result["product"].tolist() == ["Headphones", "Headphones", "Novel", "Atlas"]


def test_clean_fills_missing_customer(raw_sales: pd.DataFrame) -> None:
    result = clean_sales(raw_sales)
    assert result.loc[result["order_id"] == 3, "customer"].item() == "unknown"


def test_clean_parses_dates(raw_sales: pd.DataFrame) -> None:
    result = clean_sales(raw_sales)
    assert pd.api.types.is_datetime64_any_dtype(result["date"])
    assert result["date"].iloc[1] == pd.Timestamp(2024, 1, 15)


def test_clean_types_and_revenue(raw_sales: pd.DataFrame) -> None:
    result = clean_sales(raw_sales)
    assert pd.api.types.is_integer_dtype(result["quantity"])
    assert pd.api.types.is_integer_dtype(result["order_id"])
    assert result["revenue"].tolist() == pytest.approx([100.0, 50.0, 30.0, 40.0])


def test_clean_does_not_modify_input(raw_sales: pd.DataFrame) -> None:
    before = raw_sales.copy(deep=True)
    clean_sales(raw_sales)
    pd.testing.assert_frame_equal(raw_sales, before)


def test_clean_is_idempotent_on_shape(raw_sales: pd.DataFrame) -> None:
    once = clean_sales(raw_sales)
    twice = clean_sales(once.assign(date=once["date"].dt.strftime("%Y-%m-%d")))
    assert len(once) == len(twice)
