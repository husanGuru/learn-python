"""Шаг 4: отчёт за месяц. Запуск: uv run pytest tests/test_step4.py"""

import datetime as dt
from pathlib import Path

import pytest

from expenses.cli import main
from expenses.models import Expense
from expenses.report import filter_by_month, format_report, totals_by_category
from expenses.storage import ExpenseStorage


def test_filter_by_month(sample: list[Expense]) -> None:
    assert [e.id for e in filter_by_month(sample, "2025-03")] == [1, 2, 3]
    assert [e.id for e in filter_by_month(sample, "2025-04")] == [4]
    assert filter_by_month(sample, "2024-12") == []


@pytest.mark.parametrize("month", ["2025-13", "март", "2025/03", ""])
def test_filter_by_month_rejects_bad_format(sample: list[Expense], month: str) -> None:
    with pytest.raises(ValueError):
        filter_by_month(sample, month)


def test_totals_by_category_sorted_desc(sample: list[Expense]) -> None:
    totals = totals_by_category(filter_by_month(sample, "2025-03"))
    assert list(totals) == ["food", "transport"]
    assert totals["food"] == pytest.approx(30.0)
    assert totals["transport"] == pytest.approx(25.0)


def test_totals_rounds_float_noise() -> None:
    items = [Expense(i, dt.date(2025, 3, 1), 0.1, "a") for i in range(1, 4)]
    assert totals_by_category(items) == {"a": 0.3}


def test_format_report(sample: list[Expense]) -> None:
    text = format_report("2025-03", filter_by_month(sample, "2025-03"))
    assert "2025-03" in text
    assert "food" in text
    assert "30.00" in text
    assert "25.00" in text
    assert "Итого" in text
    assert "55.00" in text
    assert "99.99" not in text


def test_format_report_empty() -> None:
    assert "Нет трат за 2025-03" in format_report("2025-03", [])


def test_cli_report(
    db_file: Path, sample: list[Expense], capsys: pytest.CaptureFixture[str]
) -> None:
    ExpenseStorage(db_file).save(sample)
    assert main(["--file", str(db_file), "report", "--month", "2025-03"]) == 0
    out = capsys.readouterr().out
    assert "55.00" in out
    assert "fun" not in out


def test_cli_report_bad_month(db_file: Path, capsys: pytest.CaptureFixture[str]) -> None:
    assert main(["--file", str(db_file), "report", "--month", "2025-13"]) == 1
    assert "Ошибка" in capsys.readouterr().err


def test_cli_report_defaults_to_current_month(
    db_file: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    ExpenseStorage(db_file).add(date=dt.date.today(), amount=42.0, category="food")
    assert main(["--file", str(db_file), "report"]) == 0
    assert "42.00" in capsys.readouterr().out
