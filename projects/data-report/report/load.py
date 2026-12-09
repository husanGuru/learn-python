"""Шаг 1. Загрузка данных и первый взгляд на проблемы."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import pandas as pd


def load_sales(path: str | Path) -> pd.DataFrame:
    """Прочитать CSV «как есть», без исправлений (чистка — на шаге 2).

    Файла нет — FileNotFoundError (pandas сделает это сам).
    """
    # TODO (шаг 1): pd.read_csv(...)
    raise NotImplementedError


def describe_problems(df: pd.DataFrame) -> dict[str, Any]:
    """Короткая «диагностика» таблицы. Верните словарь:

    {
        "rows": число строк,
        "duplicates": число полностью повторяющихся строк (df.duplicated()),
        "missing": {колонка: число пропусков} — только для колонок, где пропуски есть,
    }
    """
    # TODO (шаг 1)
    raise NotImplementedError
