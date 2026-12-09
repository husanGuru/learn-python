"""Шаг 4. Графики matplotlib, сохранённые в PNG."""

from __future__ import annotations

from pathlib import Path

import matplotlib.pyplot as plt
import pandas as pd


def plot_revenue_by_month(revenue: pd.Series, path: str | Path) -> Path:
    """Линейный график выручки по месяцам (индекс Series — месяцы).

    Нужны: заголовок, подписи осей, сетка. Создайте родительские папки,
    сохраните PNG (dpi=150), ЗАКРОЙТЕ фигуру (plt.close) и верните путь.
    """
    # TODO (шаг 4): fig, ax = plt.subplots(...); ax.plot(...); fig.savefig(...)
    raise NotImplementedError


def plot_revenue_by_category(revenue: pd.Series, path: str | Path) -> Path:
    """Горизонтальная столбчатая диаграмма выручки по категориям (barh).

    Самая большая категория — сверху. Требования те же, что у предыдущей функции.
    """
    # TODO (шаг 4)
    raise NotImplementedError


_ = plt  # уберите эту строку, когда начнёте использовать plt
