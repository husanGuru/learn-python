"""Шаг 1: загрузка. Запуск: uv run pytest tests/test_step1.py"""

from pathlib import Path

import pandas as pd
import pytest

from report.load import describe_problems, load_sales
from tests.conftest import REAL_DATA


def test_load_returns_dataframe(raw_csv: Path) -> None:
    df = load_sales(raw_csv)
    assert isinstance(df, pd.DataFrame)
    assert list(df.columns) == [
        "order_id",
        "date",
        "customer",
        "category",
        "product",
        "quantity",
        "unit_price",
    ]
    assert len(df) == 9


def test_load_accepts_str_path(raw_csv: Path) -> None:
    assert len(load_sales(str(raw_csv))) == 9


def test_load_keeps_dates_raw(raw_csv: Path) -> None:
    df = load_sales(raw_csv)
    assert not pd.api.types.is_datetime64_any_dtype(df["date"])
    assert "15.01.2024" in set(df["date"])


def test_load_missing_file(tmp_path: Path) -> None:
    with pytest.raises(FileNotFoundError):
        load_sales(tmp_path / "nope.csv")


def test_describe_problems(raw_sales: pd.DataFrame) -> None:
    info = describe_problems(raw_sales)
    assert info["rows"] == 9
    assert info["duplicates"] == 1
    assert info["missing"] == {"customer": 2, "quantity": 1, "unit_price": 1}


def test_describe_problems_clean_table(clean_df: pd.DataFrame) -> None:
    info = describe_problems(clean_df)
    assert info["duplicates"] == 0
    assert info["missing"] == {}


def test_real_dataset_is_loadable() -> None:
    df = load_sales(REAL_DATA)
    assert len(df) > 300
    info = describe_problems(df)
    assert info["duplicates"] > 0
    assert info["missing"]
