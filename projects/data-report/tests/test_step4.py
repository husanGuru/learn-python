"""Шаг 4: графики. Запуск: uv run pytest tests/test_step4.py"""

from pathlib import Path

import matplotlib.pyplot as plt
import pandas as pd

from report.charts import plot_revenue_by_category, plot_revenue_by_month
from report.metrics import revenue_by_category, revenue_by_month

PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"


def test_month_chart_is_png(clean_df: pd.DataFrame, tmp_path: Path) -> None:
    target = tmp_path / "month.png"
    result = plot_revenue_by_month(revenue_by_month(clean_df), target)
    assert result == target
    assert target.read_bytes().startswith(PNG_SIGNATURE)
    assert target.stat().st_size > 1000


def test_category_chart_is_png(clean_df: pd.DataFrame, tmp_path: Path) -> None:
    target = tmp_path / "category.png"
    assert plot_revenue_by_category(revenue_by_category(clean_df), target) == target
    assert target.read_bytes().startswith(PNG_SIGNATURE)


def test_charts_create_parent_directories(clean_df: pd.DataFrame, tmp_path: Path) -> None:
    target = tmp_path / "a" / "b" / "chart.png"
    plot_revenue_by_month(revenue_by_month(clean_df), target)
    assert target.exists()


def test_charts_accept_str_path(clean_df: pd.DataFrame, tmp_path: Path) -> None:
    target = tmp_path / "chart.png"
    plot_revenue_by_category(revenue_by_category(clean_df), str(target))
    assert target.exists()


def test_charts_close_figures(clean_df: pd.DataFrame, tmp_path: Path) -> None:
    plt.close("all")
    plot_revenue_by_month(revenue_by_month(clean_df), tmp_path / "1.png")
    plot_revenue_by_category(revenue_by_category(clean_df), tmp_path / "2.png")
    assert plt.get_fignums() == []  # иначе при сотне графиков память «утечёт»
