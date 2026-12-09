"""Шаг 5. Итоговый отчёт в формате Markdown."""

from __future__ import annotations

from collections.abc import Mapping

import pandas as pd


def to_markdown_table(df: pd.DataFrame) -> str:
    """Превратить DataFrame в Markdown-таблицу.

    Пример для DataFrame({"a": [1], "b": ["x"], "c": [1.5]}):

        | a | b | c |
        | --- | --- | --- |
        | 1 | x | 1.50 |

    Числа с плавающей точкой печатаем с двумя знаками. Индекс не выводим.
    """
    # TODO (шаг 5)
    raise NotImplementedError


def render_report(df: pd.DataFrame, charts: Mapping[str, str] | None = None) -> str:
    """Собрать отчёт по ОЧИЩЕННОЙ таблице.

    charts — {"подпись": "относительный/путь.png"}. Структура отчёта:

        # Отчёт по продажам
        Период: 2024-01 — 2024-06
        ## Ключевые показатели      (выручка, число заказов, средний чек)
        ## Выручка по месяцам       (таблица «Месяц | Выручка»)
        ## Выручка по категориям    (таблица «Категория | Выручка»)
        ## Топ-товары               (таблица «Товар | Выручка | Штук»)
        ## Графики                  (по строке ![подпись](путь) на график; нет charts — раздела нет)

    Деньги печатайте с двумя знаками.
    """
    # TODO (шаг 5): используйте функции из report.metrics и to_markdown_table
    raise NotImplementedError
