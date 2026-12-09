"""Шаг 1: модель данных. Запуск: uv run pytest tests/test_step1.py"""

import dataclasses
import datetime as dt

import pytest

from expenses.models import Expense


def make(**overrides: object) -> Expense:
    params: dict[str, object] = {
        "id": 1,
        "date": dt.date(2025, 3, 1),
        "amount": 12.5,
        "category": "food",
        "note": "lunch",
    }
    params.update(overrides)
    return Expense(**params)  # type: ignore[arg-type]


def test_to_dict_uses_iso_date() -> None:
    assert make().to_dict() == {
        "id": 1,
        "date": "2025-03-01",
        "amount": 12.5,
        "category": "food",
        "note": "lunch",
    }


def test_from_dict_roundtrip() -> None:
    expense = make()
    assert Expense.from_dict(expense.to_dict()) == expense


def test_from_dict_note_is_optional() -> None:
    data = {"id": 7, "date": "2025-01-31", "amount": 3, "category": "fun"}
    expense = Expense.from_dict(data)
    assert expense.note == ""
    assert expense.date == dt.date(2025, 1, 31)
    assert expense.amount == 3.0


@pytest.mark.parametrize("amount", [0, -1, -0.01])
def test_amount_must_be_positive(amount: float) -> None:
    with pytest.raises(ValueError):
        make(amount=amount)


@pytest.mark.parametrize("category", ["", "   "])
def test_category_must_not_be_empty(category: str) -> None:
    with pytest.raises(ValueError):
        make(category=category)


def test_category_is_normalized() -> None:
    assert make(category="  Food ").category == "food"


def test_expense_is_frozen() -> None:
    expense = make()
    with pytest.raises(dataclasses.FrozenInstanceError):
        expense.amount = 1.0  # type: ignore[misc]
