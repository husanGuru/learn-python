"""Шаг 6. Сборка всех шагов в один запуск: python -m report."""

from __future__ import annotations

import argparse
import sys
from collections.abc import Sequence
from pathlib import Path


def run(input_path: str | Path, output_dir: str | Path) -> Path:
    """Выполнить весь конвейер и вернуть путь к report.md.

    load_sales -> clean_sales -> метрики -> два графика -> render_report.

    Результат в output_dir:
        report.md
        charts/revenue_by_month.png
        charts/revenue_by_category.png
    В отчёте картинки подключайте относительными путями ("charts/...png").
    Если после очистки не осталось строк — ValueError("После очистки не осталось данных").
    """
    # TODO (шаг 6)
    raise NotImplementedError


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="report", description="Отчёт по данным продаж")
    parser.add_argument("--input", default="data/sales.csv", help="CSV с продажами")
    parser.add_argument("--output", default="output", help="папка для результата")
    args = parser.parse_args(argv)
    try:
        report_path = run(args.input, args.output)
    except (OSError, ValueError) as exc:
        print(f"Ошибка: {exc}", file=sys.stderr)
        return 1
    print(f"Отчёт готов: {report_path}")
    return 0
