"""Шаг 3: команды add и list. Запуск: uv run pytest tests/test_step3.py"""

import datetime as dt
import logging
from pathlib import Path

import pytest

from expenses.cli import main
from expenses.storage import ExpenseStorage


def run(db_file: Path, *args: str) -> int:
    return main(["--file", str(db_file), *args])


def test_add_saves_expense(db_file: Path, capsys: pytest.CaptureFixture[str]) -> None:
    code = run(db_file, "add", "12.5", "Food", "--date", "2025-03-01", "--note", "обед")
    assert code == 0
    [expense] = ExpenseStorage(db_file).load()
    assert expense.amount == 12.5
    assert expense.category == "food"
    assert expense.date == dt.date(2025, 3, 1)
    assert expense.note == "обед"
    out = capsys.readouterr().out
    assert "Добавлено" in out
    assert "#1" in out


def test_add_defaults_to_today(db_file: Path) -> None:
    assert run(db_file, "add", "5", "fun") == 0
    [expense] = ExpenseStorage(db_file).load()
    assert expense.date == dt.date.today()
    assert expense.note == ""


def test_add_invalid_amount_returns_1(db_file: Path, capsys: pytest.CaptureFixture[str]) -> None:
    assert run(db_file, "add", "0", "food") == 1
    assert "Ошибка" in capsys.readouterr().err
    assert not db_file.exists() or ExpenseStorage(db_file).load() == []


def test_add_invalid_date_is_argparse_error(db_file: Path) -> None:
    with pytest.raises(SystemExit) as info:
        run(db_file, "add", "5", "food", "--date", "вчера")
    assert info.value.code == 2


def test_command_is_required(db_file: Path) -> None:
    with pytest.raises(SystemExit):
        run(db_file)


def test_list_empty(db_file: Path, capsys: pytest.CaptureFixture[str]) -> None:
    assert run(db_file, "list") == 0
    assert "Трат пока нет" in capsys.readouterr().out


def test_list_sorted_by_date(db_file: Path, capsys: pytest.CaptureFixture[str]) -> None:
    run(db_file, "add", "20", "later", "--date", "2025-03-10")
    run(db_file, "add", "10", "earlier", "--date", "2025-03-01")
    capsys.readouterr()

    assert run(db_file, "list") == 0
    out = capsys.readouterr().out
    assert "10.00" in out
    assert "20.00" in out
    assert out.index("earlier") < out.index("later")


def test_list_filter_by_category(db_file: Path, capsys: pytest.CaptureFixture[str]) -> None:
    run(db_file, "add", "10", "food", "--date", "2025-03-01")
    run(db_file, "add", "20", "fun", "--date", "2025-03-02")
    capsys.readouterr()

    assert run(db_file, "list", "--category", "FOOD") == 0
    out = capsys.readouterr().out
    assert "food" in out
    assert "fun" not in out


def test_add_logs_event(db_file: Path, caplog: pytest.LogCaptureFixture) -> None:
    with caplog.at_level(logging.INFO, logger="expenses"):
        run(db_file, "add", "10", "food")
    assert any(r.name.startswith("expenses") for r in caplog.records)
