---
title: CLI-трекер расходов
track: tools
level: Новичок+
hours: 4–6
description: Пакет с командой expenses на argparse: add, list, report, export csv; JSON-хранилище, тесты pytest, ruff и CI на GitHub.
---

# CLI-трекер расходов

## Что получится

Консольная программа, которой можно пользоваться каждый день:

```console
$ uv run expenses add 350 еда --note "обед"
Добавлено: #1 2025-03-01 350.00 еда
$ uv run expenses list
$ uv run expenses report --month 2025-03
$ uv run expenses export csv расходы.csv
```

Вы пройдёте путь от одной dataclass до настоящего пакета: src-layout, типы, логирование, тесты на `tmp_path`,
точка входа `[project.scripts]`, линтер и CI в GitHub Actions. Заготовка уже содержит каркас — вам нужно
заменить `TODO` рабочим кодом, а тесты подскажут, всё ли верно.

Опирается на уроки курса: «Модули и файлы», «Ошибки и исключения», ООП (dataclasses), «ruff, black и mypy»,
«Виртуальные окружения, pip и uv», «CI: GitHub Actions».

## Что нужно

- Python 3.13 (uv поставит его сам, если нужно);
- [uv](https://docs.astral.sh/uv/) — менеджер пакетов и окружений;
- git и аккаунт на GitHub — для последнего шага;
- любой редактор кода.

## Установка

Распакуйте архив, откройте терминал в папке проекта и выполните:

```console
uv sync
uv run pytest
```

`uv sync` создаёт `.venv` и ставит зависимости (pytest, ruff, mypy) и сам пакет в режиме разработки.
Второй запуск покажет много красных тестов — это нормально: вы ещё ничего не написали.
Тесты идут по шагам, работайте с ними по одному: `uv run pytest tests/test_step1.py`.

## Структура

```text
src/expenses/
  models.py    # шаг 1: dataclass Expense
  storage.py   # шаг 2: JSON-файл
  cli.py       # шаги 3–5: argparse и команды
  report.py    # шаг 4: отчёт за месяц
  export.py    # шаг 5: экспорт в CSV
tests/         # test_step1.py ... test_step6.py
```

Тесты — это спецификация. Если не понятно, чего хочет тест, откройте его и прочитайте: в нём видны
точные названия, форматы и тексты сообщений.

## Шаг 1. Модель данных

**Файл:** `src/expenses/models.py`

Трата — неизменяемая dataclass `Expense` (`id`, `date`, `amount`, `category`, `note`). Допишите:

- `__post_init__`: сумма должна быть больше нуля, категория не пустая — иначе `ValueError`. Категорию
  приводите к нижнему регистру без пробелов по краям;
- `to_dict()` — словарь для JSON (дата в виде строки `"2025-03-01"`);
- `from_dict()` — обратное преобразование; ключа `note` может не быть.

Готово, когда зелёный `uv run pytest tests/test_step1.py`.

- [ ] Сумма `0` и отрицательная вызывают `ValueError`
- [ ] `Expense.from_dict(e.to_dict()) == e`
- [ ] Тесты шага 1 зелёные

## Шаг 2. Хранилище

**Файл:** `src/expenses/storage.py`

Класс `ExpenseStorage` хранит траты в JSON-файле. Реализуйте `load`, `save`, `add` и `default_db_path`:

- нет файла — `load()` возвращает `[]`;
- `save()` создаёт недостающие папки и пишет читаемый JSON (`indent=2`, `ensure_ascii=False`, utf-8);
- `add()` выдаёт новый `id` (максимальный + 1), сохраняет и пишет в лог (`logger.info`);
- битый JSON или неверная структура — своё исключение `StorageError` (оберните `json.JSONDecodeError`
  через `raise ... from exc`);
- путь по умолчанию — переменная окружения `EXPENSES_FILE` или `~/.expenses.json`.

Проверка: `uv run pytest tests/test_step2.py`.

- [ ] Данные переживают перезапуск программы
- [ ] Кириллица в файле читается глазами
- [ ] Повреждённый файл даёт понятную ошибку, а не трейсбек
- [ ] Тесты шага 2 зелёные

## Шаг 3. Команды `add` и `list`

**Файл:** `src/expenses/cli.py`

В `build_parser()` создайте подкоманды и привяжите обработчики через `set_defaults(handler=...)`:

- `add СУММА КАТЕГОРИЯ [--date ГГГГ-ММ-ДД] [--note ТЕКСТ]` — дата по умолчанию сегодняшняя;
- `list [--category КАТЕГОРИЯ]` — траты по возрастанию даты; если пусто, напечатайте «Трат пока нет.»

Функция `main()` уже ловит `ValueError` и `StorageError`: печатает «Ошибка: ...» в stderr и возвращает код 1.
Не печатайте трейсбеки сами. Опция `-v` включает подробные логи — пользуйтесь `logger`, а не `print`,
для служебных сообщений.

Проверка: `uv run pytest tests/test_step3.py`.

- [ ] `add` печатает «Добавлено: #1 ...»
- [ ] Неверная дата отклоняется самим argparse (код 2)
- [ ] `list --category` не зависит от регистра
- [ ] Тесты шага 3 зелёные

## Шаг 4. Отчёт за месяц

**Файлы:** `src/expenses/report.py`, `src/expenses/cli.py`

Реализуйте три чистые функции — их легко тестировать, потому что они не трогают файлы:

- `filter_by_month(expenses, "2025-03")` — неверный формат месяца даёт `ValueError`;
- `totals_by_category(expenses)` — суммы по категориям от большей к меньшей, округлённые до копеек;
- `format_report(month, expenses)` — текст с категориями и строкой «Итого».

Затем добавьте команду `report [--month ГГГГ-ММ]` (по умолчанию текущий месяц).

Проверка: `uv run pytest tests/test_step4.py`.

- [ ] `0.1 + 0.1 + 0.1` в отчёте равно `0.30`, а не `0.30000000000000004`
- [ ] Для пустого месяца — «Нет трат за ...»
- [ ] Тесты шага 4 зелёные

## Шаг 5. Экспорт в CSV

**Файлы:** `src/expenses/export.py`, `src/expenses/cli.py`

`export_csv(expenses, path)` пишет файл через модуль `csv` (`csv.DictWriter`, заголовок `CSV_FIELDS`)
и возвращает число строк. Откройте файл с `newline=""` и `encoding="utf-8"` — иначе на Windows появятся
пустые строки, а кириллица превратится в кракозябры.

Добавьте вложенные подкоманды: `export csv ПУТЬ` (подсказка: у подпарсера тоже есть `add_subparsers`).

Проверка: `uv run pytest tests/test_step5.py`.

- [ ] Запятые и кавычки в заметке не ломают CSV
- [ ] Файл открывается в Excel/LibreOffice
- [ ] Тесты шага 5 зелёные

## Шаг 6. Упаковка и CI

**Файлы:** `pyproject.toml`, `src/expenses/__main__.py`, `src/expenses/py.typed`, `.github/workflows/ci.yml`

1. В `pyproject.toml` добавьте секцию
   ```toml
   [project.scripts]
   expenses = "expenses.cli:main"
   ```
   и выполните `uv sync` — появится команда `uv run expenses`.
2. Создайте `__main__.py`, чтобы работало `python -m expenses` (вызовите `main()` и передайте код
   возврата в `SystemExit`).
3. Положите пустой файл `py.typed` рядом с кодом пакета: так другие проекты увидят ваши аннотации типов.
4. Запустите `uv run mypy` и исправьте замечания (в заготовке включён `strict`).
5. Добавьте в `ci.yml` ещё один шаг: `- run: uv run mypy`.
6. Прогоните `uv run ruff check .` — должно быть чисто. Автоисправление: `uv run ruff check --fix .`.

Проверка: `uv run pytest` — зелёными должны стать все шесть файлов.

- [ ] `uv run expenses --help` показывает справку
- [ ] `uv run ruff check .` и `uv run mypy` без ошибок
- [ ] Весь `uv run pytest` зелёный

## Как запустить

```console
uv run expenses add 1200 транспорт --date 2025-03-05
uv run expenses list
uv run expenses report --month 2025-03
uv run expenses export csv март.csv
uv run expenses -v list          # с подробными логами
uv run expenses --file ./my.json list   # другой файл данных
```

## Как залить на GitHub и увидеть зелёный CI

1. Создайте на GitHub пустой репозиторий (без README и .gitignore).
2. В папке проекта:
   ```console
   git init -b main
   git add .
   git commit -m "CLI-трекер расходов"
   git remote add origin git@github.com:<ваш-логин>/expenses.git
   git push -u origin main
   ```
3. Откройте вкладку **Actions** репозитория. Workflow `CI` запускается на каждый push: ставит окружение через
   `uv sync`, проверяет код `ruff` и гоняет `pytest`. Если шаги не закончены, CI будет красным — это
   тоже полезный результат: он показывает, какие тесты ещё падают.
4. Когда всё сделано, сделайте ещё один коммит и push — и дождитесь зелёной галочки. Добавьте в `README`
   бейдж статуса, чтобы он всегда был на виду.

Файл `uv.lock`, который создаёт `uv sync`, стоит закоммитить: тогда окружение в CI совпадёт с вашим.

## Что дальше

- Команды `delete ID` и `edit ID`; сводка по всем месяцам сразу.
- Бюджет на категорию и предупреждение при превышении.
- Деньги в `Decimal` вместо `float` (или в копейках как `int`) — и объяснение, почему так надёжнее.
- Хранилище на SQLite вместо JSON (модуль `sqlite3`) — тесты шага 2 останутся почти без изменений.
- Публикация на PyPI: `uv build` и `uv publish`.
