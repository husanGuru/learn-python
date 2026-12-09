"""Шаг 5: Markdown-отчёт. Запуск: uv run pytest tests/test_step5.py"""

import pandas as pd

from report.render import render_report, to_markdown_table


def test_to_markdown_table() -> None:
    df = pd.DataFrame({"a": [1, 2], "b": ["x", "y"], "c": [1.5, 2.0]})
    assert to_markdown_table(df).splitlines() == [
        "| a | b | c |",
        "| --- | --- | --- |",
        "| 1 | x | 1.50 |",
        "| 2 | y | 2.00 |",
    ]


def test_to_markdown_table_ignores_index() -> None:
    df = pd.DataFrame({"a": [1]}, index=[42])
    assert "42" not in to_markdown_table(df)


def test_report_structure(clean_df: pd.DataFrame) -> None:
    text = render_report(clean_df)
    assert text.startswith("# Отчёт по продажам")
    for heading in [
        "## Ключевые показатели",
        "## Выручка по месяцам",
        "## Выручка по категориям",
        "## Топ-товары",
    ]:
        assert heading in text


def test_report_numbers(clean_df: pd.DataFrame) -> None:
    text = render_report(clean_df)
    assert "2024-01 — 2024-03" in text
    assert "270.00" in text  # общая выручка
    assert "54.00" in text  # средний чек
    assert "Headphones" in text
    assert "| Товар | Выручка | Штук |" in text
    assert "| Месяц | Выручка |" in text
    assert "| 2024-02 | 70.00 |" in text


def test_report_includes_charts(clean_df: pd.DataFrame) -> None:
    charts = {"Выручка по месяцам": "charts/revenue_by_month.png"}
    text = render_report(clean_df, charts)
    assert "![Выручка по месяцам](charts/revenue_by_month.png)" in text


def test_report_without_charts_has_no_images(clean_df: pd.DataFrame) -> None:
    assert "![" not in render_report(clean_df)
