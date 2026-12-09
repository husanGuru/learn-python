"""Шаг 6: сборка конвейера и CI. Запуск: uv run pytest tests/test_step6.py"""

import subprocess
import sys
from pathlib import Path

import pandas as pd
import pytest

from report.clean import clean_sales
from report.load import load_sales
from report.pipeline import main, run
from tests.conftest import REAL_DATA, ROOT


def test_run_creates_report_and_charts(raw_csv: Path, tmp_path: Path) -> None:
    out = tmp_path / "out"
    report_path = run(raw_csv, out)
    assert report_path == out / "report.md"
    assert (out / "charts" / "revenue_by_month.png").stat().st_size > 1000
    assert (out / "charts" / "revenue_by_category.png").stat().st_size > 1000
    text = report_path.read_text(encoding="utf-8")
    assert text.startswith("# Отчёт по продажам")
    assert "![" in text
    assert "(charts/revenue_by_month.png)" in text
    assert "220.00" in text  # 100 + 50 + 30 + 40 после очистки


def test_run_on_real_dataset(tmp_path: Path) -> None:
    cleaned = clean_sales(load_sales(REAL_DATA))
    assert 250 < len(cleaned) < 332  # что-то отброшено, но данных много
    report_path = run(REAL_DATA, tmp_path)
    text = report_path.read_text(encoding="utf-8")
    assert "Отчёт по продажам" in text
    assert f"{cleaned['revenue'].sum():.2f}" in text


def test_run_fails_when_nothing_left(tmp_path: Path) -> None:
    bad = pd.DataFrame(
        {
            "order_id": [1],
            "date": ["???"],
            "customer": ["x"],
            "category": ["a"],
            "product": ["p"],
            "quantity": [1],
            "unit_price": [1.0],
        }
    )
    path = tmp_path / "bad.csv"
    bad.to_csv(path, index=False)
    with pytest.raises(ValueError, match="не осталось"):
        run(path, tmp_path / "out")


def test_main_success(raw_csv: Path, tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    assert main(["--input", str(raw_csv), "--output", str(tmp_path / "o")]) == 0
    assert "report.md" in capsys.readouterr().out


def test_main_missing_input(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    assert main(["--input", str(tmp_path / "no.csv"), "--output", str(tmp_path)]) == 1
    assert "Ошибка" in capsys.readouterr().err


def test_python_dash_m_report(tmp_path: Path) -> None:
    result = subprocess.run(
        [sys.executable, "-m", "report", "--input", str(REAL_DATA), "--output", str(tmp_path)],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=False,
    )
    assert result.returncode == 0, result.stderr
    assert (tmp_path / "report.md").exists()


def test_ci_runs_ruff_and_pytest() -> None:
    ci = (ROOT / ".github" / "workflows" / "ci.yml").read_text(encoding="utf-8")
    assert "ruff check" in ci
    assert "pytest" in ci


def test_dataset_is_small() -> None:
    assert REAL_DATA.stat().st_size < 30_000
