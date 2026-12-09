"""Шаг 3: метрики. Запуск: uv run pytest tests/test_step3.py"""

import pandas as pd
import pytest

from report.metrics import (
    average_order_value,
    revenue_by_category,
    revenue_by_month,
    top_products,
)


def test_revenue_by_month(clean_df: pd.DataFrame) -> None:
    result = revenue_by_month(clean_df)
    assert result.to_dict() == pytest.approx({"2024-01": 150.0, "2024-02": 70.0, "2024-03": 50.0})
    assert list(result.index) == ["2024-01", "2024-02", "2024-03"]
    assert result.name == "revenue"


def test_revenue_by_month_is_sorted_by_time(clean_df: pd.DataFrame) -> None:
    shuffled = clean_df.sample(frac=1, random_state=1)
    assert list(revenue_by_month(shuffled).index) == ["2024-01", "2024-02", "2024-03"]


def test_revenue_by_category_sorted_desc(clean_df: pd.DataFrame) -> None:
    result = revenue_by_category(clean_df)
    assert list(result.index) == ["electronics", "books", "toys"]
    assert result["electronics"] == pytest.approx(150.0)
    assert result.name == "revenue"


def test_top_products(clean_df: pd.DataFrame) -> None:
    result = top_products(clean_df, n=2)
    assert list(result.columns) == ["product", "revenue", "quantity"]
    assert result["product"].tolist() == ["Headphones", "Robot"]
    assert result["revenue"].tolist() == pytest.approx([150.0, 50.0])
    assert result["quantity"].tolist() == [3, 2]
    assert result.index.tolist() == [0, 1]


def test_top_products_default_n(clean_df: pd.DataFrame) -> None:
    assert len(top_products(clean_df)) == 4  # в фикстуре всего 4 разных товара


def test_average_order_value(clean_df: pd.DataFrame) -> None:
    assert average_order_value(clean_df) == pytest.approx(54.0)


def test_average_order_value_sums_lines_of_one_order(clean_df: pd.DataFrame) -> None:
    extra = clean_df.iloc[[0]].copy()  # вторая позиция в заказе 1: ещё 100
    df = pd.concat([clean_df, extra], ignore_index=True)
    assert average_order_value(df) == pytest.approx(74.0)  # 370 / 5 заказов
