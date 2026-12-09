from pathlib import Path

import matplotlib
import numpy as np
import pandas as pd
import pytest

matplotlib.use("Agg")  # рисуем без окон: так тесты работают и на сервере CI

ROOT = Path(__file__).resolve().parent.parent
REAL_DATA = ROOT / "data" / "sales.csv"


@pytest.fixture
def raw_sales() -> pd.DataFrame:
    """Маленькая «грязная» таблица: по одной проблеме на строку."""
    return pd.DataFrame(
        {
            "order_id": [1, 2, 3, 3, 4, 5, 6, 7, 8],
            "date": [
                "2024-01-05",
                "15.01.2024",
                "2024-02-10",
                "2024-02-10",
                "2024-02-11",
                "not a date",
                "2024-03-01",
                "2024-03-02",
                "2024-03-05",
            ],
            "customer": ["Anna", "Boris", None, None, "Clara", "Dan", "Eve", "Frank", "Gina"],
            "category": [
                "Electronics",
                "electronics ",
                "Books",
                "Books",
                "BOOKS",
                "Toys",
                "Toys",
                "Toys",
                "Books",
            ],
            "product": [
                "Headphones",
                "Headphones ",
                "Novel",
                "Novel",
                "Novel",
                "Robot",
                "Robot",
                "Robot",
                "Atlas",
            ],
            "quantity": [2, 1, 3, 3, np.nan, 1, 2, -1, 1],
            "unit_price": [50.0, 50.0, 10.0, 10.0, 10.0, 25.0, np.nan, 25.0, 40.0],
        }
    )


@pytest.fixture
def clean_df() -> pd.DataFrame:
    """Уже очищенная таблица (собрана вручную, не зависит от clean_sales)."""
    df = pd.DataFrame(
        {
            "order_id": [1, 2, 3, 4, 5],
            "date": pd.to_datetime(
                ["2024-01-05", "2024-01-15", "2024-02-10", "2024-02-20", "2024-03-01"]
            ),
            "customer": ["Anna", "Boris", "unknown", "Gina", "Eve"],
            "category": ["electronics", "electronics", "books", "books", "toys"],
            "product": ["Headphones", "Headphones", "Novel", "Atlas", "Robot"],
            "quantity": [2, 1, 3, 1, 2],
            "unit_price": [50.0, 50.0, 10.0, 40.0, 25.0],
        }
    )
    df["revenue"] = df["quantity"] * df["unit_price"]
    return df


@pytest.fixture
def raw_csv(tmp_path: Path, raw_sales: pd.DataFrame) -> Path:
    path = tmp_path / "sales.csv"
    raw_sales.to_csv(path, index=False)
    return path
