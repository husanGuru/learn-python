import datetime as dt
from pathlib import Path

import pytest

from expenses.models import Expense


@pytest.fixture
def db_file(tmp_path: Path) -> Path:
    return tmp_path / "expenses.json"


@pytest.fixture
def sample() -> list[Expense]:
    return [
        Expense(1, dt.date(2025, 3, 1), 12.5, "food", "lunch"),
        Expense(2, dt.date(2025, 3, 5), 25.0, "transport"),
        Expense(3, dt.date(2025, 3, 20), 17.5, "food", "dinner, with friends"),
        Expense(4, dt.date(2025, 4, 2), 99.99, "fun"),
    ]
