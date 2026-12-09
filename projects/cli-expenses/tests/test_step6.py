"""Шаг 6: упаковка и CI. Запуск: uv run pytest tests/test_step6.py"""

import os
import subprocess
import sys
import tomllib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def test_console_script_is_declared() -> None:
    data = tomllib.loads((ROOT / "pyproject.toml").read_text(encoding="utf-8"))
    assert data["project"]["scripts"]["expenses"] == "expenses.cli:main"


def test_package_is_typed() -> None:
    assert (ROOT / "src" / "expenses" / "py.typed").exists()


def test_python_dash_m_works(tmp_path: Path) -> None:
    env = {**os.environ, "PYTHONPATH": str(ROOT / "src")}
    db = tmp_path / "db.json"
    base = [sys.executable, "-m", "expenses", "--file", str(db)]

    added = subprocess.run(
        [*base, "add", "9.5", "food"], capture_output=True, text=True, env=env, check=False
    )
    assert added.returncode == 0, added.stderr

    listed = subprocess.run(
        [*base, "list"], capture_output=True, text=True, env=env, check=False
    )
    assert listed.returncode == 0, listed.stderr
    assert "9.50" in listed.stdout


def test_python_dash_m_propagates_exit_code(tmp_path: Path) -> None:
    env = {**os.environ, "PYTHONPATH": str(ROOT / "src")}
    result = subprocess.run(
        [sys.executable, "-m", "expenses", "--file", str(tmp_path / "db.json"), "add", "0", "x"],
        capture_output=True,
        text=True,
        env=env,
        check=False,
    )
    assert result.returncode == 1
    assert "Ошибка" in result.stderr


def test_ci_runs_ruff_pytest_and_mypy() -> None:
    ci = (ROOT / ".github" / "workflows" / "ci.yml").read_text(encoding="utf-8")
    assert "ruff check" in ci
    assert "pytest" in ci
    assert "mypy" in ci  # добавьте шаг в ci.yml
