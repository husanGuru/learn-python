"""Шаг 5: экспорт в CSV. Запуск: uv run pytest tests/test_step5.py"""

import csv
from pathlib import Path

import pytest

from expenses.cli import main
from expenses.export import CSV_FIELDS, export_csv
from expenses.models import Expense
from expenses.storage import ExpenseStorage


def read_rows(path: Path) -> list[dict[str, str]]:
    with path.open(newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def test_export_writes_header_and_rows(tmp_path: Path, sample: list[Expense]) -> None:
    target = tmp_path / "out.csv"
    assert export_csv(sample, target) == 4
    with target.open(newline="", encoding="utf-8") as f:
        assert next(csv.reader(f)) == CSV_FIELDS
    rows = read_rows(target)
    assert len(rows) == 4
    assert rows[0] == {
        "id": "1",
        "date": "2025-03-01",
        "amount": "12.5",
        "category": "food",
        "note": "lunch",
    }


def test_export_handles_commas_and_unicode(tmp_path: Path) -> None:
    import datetime as dt

    target = tmp_path / "out.csv"
    export_csv([Expense(1, dt.date(2025, 3, 1), 5.0, "кофе", 'с молоком, "двойной"')], target)
    assert read_rows(target)[0]["note"] == 'с молоком, "двойной"'


def test_export_empty_has_only_header(tmp_path: Path) -> None:
    target = tmp_path / "out.csv"
    assert export_csv([], target) == 0
    assert read_rows(target) == []
    assert target.read_text(encoding="utf-8").strip() == ",".join(CSV_FIELDS)


def test_cli_export_csv(
    db_file: Path, tmp_path: Path, sample: list[Expense], capsys: pytest.CaptureFixture[str]
) -> None:
    ExpenseStorage(db_file).save(sample)
    target = tmp_path / "export.csv"
    assert main(["--file", str(db_file), "export", "csv", str(target)]) == 0
    assert len(read_rows(target)) == 4
    assert "4" in capsys.readouterr().out


def test_cli_export_unknown_format(db_file: Path, tmp_path: Path) -> None:
    with pytest.raises(SystemExit):
        main(["--file", str(db_file), "export", "xml", str(tmp_path / "x.xml")])
