"""Шаг 1. Модель данных: одна трата."""

from __future__ import annotations

import datetime as dt
from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True)
class Expense:
    """Одна трата. Неизменяемая: чтобы «поменять» трату, создаём новую."""

    id: int
    date: dt.date
    amount: float
    category: str
    note: str = ""

    def __post_init__(self) -> None:
        # TODO (шаг 1): проверьте данные и выбросьте ValueError, если
        #   - amount <= 0;
        #   - категория пустая (после .strip()).
        # Категорию приведите к нижнему регистру без пробелов по краям.
        # Подсказка: у frozen-датакласса поле меняется через
        #   object.__setattr__(self, "category", новое_значение)
        pass

    def to_dict(self) -> dict[str, Any]:
        """Превратить трату в словарь, пригодный для json.dump (дата — строка ISO)."""
        # TODO (шаг 1): ключи id, date, amount, category, note
        raise NotImplementedError

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> Expense:
        """Собрать трату из словаря (обратное к to_dict). Ключ note может отсутствовать."""
        # TODO (шаг 1)
        raise NotImplementedError
