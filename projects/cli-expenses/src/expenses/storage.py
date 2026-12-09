"""Шаг 2. Хранилище: траты лежат в JSON-файле."""

from __future__ import annotations

import datetime as dt
import logging
from pathlib import Path

from expenses.models import Expense

logger = logging.getLogger(__name__)


class StorageError(Exception):
    """Файл с данными повреждён или не читается."""


def default_db_path() -> Path:
    """Путь к файлу по умолчанию.

    Если задана переменная окружения EXPENSES_FILE — берём её,
    иначе ~/.expenses.json.
    """
    # TODO (шаг 2): os.environ.get(...) и Path.home() (не забудьте import os)
    raise NotImplementedError


class ExpenseStorage:
    def __init__(self, path: Path) -> None:
        self.path = path

    def load(self) -> list[Expense]:
        """Прочитать все траты. Нет файла — пустой список.

        Битый JSON или неверная структура — StorageError.
        """
        # TODO (шаг 2)
        raise NotImplementedError

    def save(self, expenses: list[Expense]) -> None:
        """Записать все траты (создайте родительские папки, JSON с indent=2,
        ensure_ascii=False, кодировка utf-8)."""
        # TODO (шаг 2)
        raise NotImplementedError

    def add(
        self,
        *,
        date: dt.date,
        amount: float,
        category: str,
        note: str = "",
    ) -> Expense:
        """Создать трату с новым id (максимальный + 1), сохранить и вернуть её."""
        # TODO (шаг 2): load → создать Expense → save; не забудьте logger.info(...)
        raise NotImplementedError

