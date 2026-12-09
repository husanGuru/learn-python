"""Шаг 2: хранилище. Запуск: uv run pytest tests/test_step2.py"""

import datetime as dt
import json
from pathlib import Path

import pytest

from expenses.models import Expense
from expenses.storage import ExpenseStorage, StorageError, default_db_path


def test_load_missing_file_returns_empty_list(db_file: Path) -> None:
    assert ExpenseStorage(db_file).load() == []


def test_save_and_load_roundtrip(db_file: Path, sample: list[Expense]) -> None:
    storage = ExpenseStorage(db_file)
    storage.save(sample)
    assert storage.load() == sample


def test_save_creates_parent_directories(tmp_path: Path, sample: list[Expense]) -> None:
    path = tmp_path / "nested" / "dir" / "db.json"
    ExpenseStorage(path).save(sample)
    assert path.exists()


def test_file_is_json_list_with_readable_unicode(db_file: Path) -> None:
    storage = ExpenseStorage(db_file)
    storage.add(date=dt.date(2025, 3, 1), amount=3.0, category="кофе", note="латте")
    text = db_file.read_text(encoding="utf-8")
    assert "кофе" in text  # ensure_ascii=False
    data = json.loads(text)
    assert isinstance(data, list)
    assert data[0]["category"] == "кофе"


def test_add_assigns_incrementing_ids_and_persists(db_file: Path) -> None:
    storage = ExpenseStorage(db_file)
    first = storage.add(date=dt.date(2025, 3, 1), amount=10, category="food")
    second = storage.add(date=dt.date(2025, 3, 2), amount=20, category="fun", note="кино")
    assert (first.id, second.id) == (1, 2)

    reloaded = ExpenseStorage(db_file).load()
    assert [e.id for e in reloaded] == [1, 2]
    assert reloaded[1].note == "кино"


def test_add_continues_after_max_id(db_file: Path) -> None:
    storage = ExpenseStorage(db_file)
    storage.save(
        [Expense(1, dt.date(2025, 1, 1), 1.0, "a"), Expense(5, dt.date(2025, 1, 2), 1.0, "b")]
    )
    assert storage.add(date=dt.date(2025, 1, 3), amount=1, category="c").id == 6


def test_add_validates_data(db_file: Path) -> None:
    with pytest.raises(ValueError):
        ExpenseStorage(db_file).add(date=dt.date(2025, 3, 1), amount=0, category="food")
    assert not db_file.exists() or ExpenseStorage(db_file).load() == []


def test_corrupt_json_raises_storage_error(db_file: Path) -> None:
    db_file.write_text("{not json", encoding="utf-8")
    with pytest.raises(StorageError):
        ExpenseStorage(db_file).load()


def test_wrong_structure_raises_storage_error(db_file: Path) -> None:
    db_file.write_text('{"id": 1}', encoding="utf-8")
    with pytest.raises(StorageError):
        ExpenseStorage(db_file).load()


def test_missing_keys_raise_storage_error(db_file: Path) -> None:
    db_file.write_text('[{"id": 1}]', encoding="utf-8")
    with pytest.raises(StorageError):
        ExpenseStorage(db_file).load()


def test_default_db_path_from_env(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    target = tmp_path / "custom.json"
    monkeypatch.setenv("EXPENSES_FILE", str(target))
    assert default_db_path() == target


def test_default_db_path_in_home(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    monkeypatch.delenv("EXPENSES_FILE", raising=False)
    monkeypatch.setenv("HOME", str(tmp_path))
    monkeypatch.setenv("USERPROFILE", str(tmp_path))
    assert default_db_path() == tmp_path / ".expenses.json"
