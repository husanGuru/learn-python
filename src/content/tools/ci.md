---
title: "CI: GitHub Actions"
xp: 35
minutes: 18
---

**CI** (Continuous Integration, непрерывная интеграция) — это робот, который при каждом `git push` и каждом pull request сам запускает проверки: тесты, линтер, типы. Если что-то упало, ты узнаёшь об этом сразу, до того как код попадёт в `main`. В GitHub такой робот называется **GitHub Actions**.

Запускать воркфлоу в браузере нельзя, поэтому YAML мы показываем текстом, а механику моделируем на чистом Python.

## Воркфлоу: файл YAML

Воркфлоу лежит в репозитории: `.github/workflows/ci.yml`.

```python static
# .github/workflows/ci.yml
name: CI

on:
  push:
    branches: [main]
  pull_request:

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: "3.13"
      - run: pip install -r requirements.txt
      - run: pytest
```

Из чего он состоит:

- `on` — **события**, которые запускают воркфлоу (`push`, `pull_request`, по расписанию);
- `jobs` — **задания**; каждое идёт на своей чистой виртуальной машине (`runs-on`);
- `steps` — **шаги** задания, выполняются по порядку: либо готовое действие `uses`, либо команда `run`.

```flow
git push | событие `push` или `pull_request` запускает воркфлоу
checkout | `actions/checkout` скачивает код на чистую виртуальную машину
Окружение | `setup-python` или `setup-uv` ставит Python и зависимости
Проверки | `ruff check`, `mypy`, `pytest` идут по порядку и останавливаются на первой ошибке
Результат | зелёная галочка разрешает слияние, красный крестик блокирует
```

Чтобы код попал в `main` только после зелёного CI, включают защиту ветки (branch protection) в настройках репозитория.

## Воркфлоу как словарь

YAML — это просто вложенные словари и списки. Тот же воркфлоу в Python:

```python
workflow = {
    "name": "CI",
    "on": {"push": {"branches": ["main"]}, "pull_request": None},
    "jobs": {
        "test": {
            "runs-on": "ubuntu-latest",
            "steps": [
                {"uses": "actions/checkout@v4"},
                {"uses": "actions/setup-python@v5", "with": {"python-version": "3.13"}},
                {"run": "pip install -r requirements.txt"},
                {"run": "pytest"},
            ],
        }
    },
}

for name, job in workflow["jobs"].items():
    print("Задание:", name, "на", job["runs-on"])
    for i, step in enumerate(job["steps"], 1):
        kind = "uses" if "uses" in step else "run"
        print(f"  шаг {i}: {kind} -> {step[kind]}")
```

## Матрица версий

Библиотека должна работать на нескольких версиях Python. Вместо копирования задания пишут **матрицу**: GitHub сам создаёт отдельное задание для каждой комбинации.

```python static
jobs:
  test:
    runs-on: ${{ matrix.os }}
    strategy:
      fail-fast: false
      matrix:
        os: [ubuntu-latest, windows-latest]
        python-version: ["3.13", "3.14", "3.15"]
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: ${{ matrix.python-version }}
      - run: pip install -e .[dev]
      - run: pytest
```

Развернём матрицу так, как это делает GitHub: декартово произведение значений.

```python
from itertools import product

matrix = {
    "os": ["ubuntu-latest", "windows-latest"],
    "python-version": ["3.13", "3.14", "3.15"],
}

keys = list(matrix)
combos = [dict(zip(keys, values)) for values in product(*matrix.values())]

print("Заданий будет:", len(combos))
for c in combos:
    print(c["os"], "+ Python", c["python-version"])
```

```predict
from itertools import product

combos = list(product(["linux", "win"], ["3.12", "3.13"]))
print(len(combos), combos[1])
--- explain
Две системы на две версии дают четыре сочетания. `product` меняет последний список быстрее всего: после `('linux', '3.12')` идёт `('linux', '3.13')`, а не `('win', '3.12')`. Поэтому `combos[1]` равен `('linux', '3.13')`.
```

```info
Два списка по 2 и 3 элемента дают 6 заданий. Матрицы растут быстро, поэтому лишние сочетания отсекают через `exclude`, а недостающие добавляют через `include`.
```

## Шаги и остановка при ошибке

Шаги идут по порядку. Если шаг упал (код возврата не ноль), остальные **пропускаются**, а всё задание помечается красным. Смоделируем исполнитель:

```python
def run_steps(steps):
    results = []
    failed = False
    for name, ok in steps:
        if failed:
            results.append((name, "skipped"))
        elif ok:
            results.append((name, "passed"))
        else:
            results.append((name, "failed"))
            failed = True
    return results

steps = [("checkout", True), ("install", True), ("pytest", False), ("deploy", True)]
for name, status in run_steps(steps):
    print(f"{name:10} {status}")
```

```predict
failed = False
steps = [("install", True, False), ("pytest", False, False), ("report", True, True), ("deploy", True, False)]
for name, ok, always in steps:
    if failed and not always:
        print(name, "skipped")
        continue
    print(name, "passed" if ok else "failed")
    failed = failed or not ok
--- explain
`install` проходит. `pytest` падает, и с этого момента `failed = True`. Шаг `report` помечен как «всегда» (`if: always()`), поэтому он выполняется и проходит. А `deploy` обычный, и его пропускают: `install passed`, `pytest failed`, `report passed`, `deploy skipped`.
```

На практике шаг можно сделать «всегда выполняемым», например для выгрузки отчёта, через `if: always()`.

## Кэш и uv

Установка зависимостей на каждый запуск тратит время. Современный вариант: `astral-sh/setup-uv` ставит `uv`, который быстро синхронизирует окружение по `uv.lock` и умеет кэшировать:

```python static
name: CI
on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: astral-sh/setup-uv@v5
        with:
          enable-cache: true
      - run: uv sync --all-extras
      - run: uv run ruff check .
      - run: uv run mypy src
      - run: uv run pytest
```

Для обычного `pip` кэш включается одной строкой: `cache: pip` в `actions/setup-python@v5`.

## Секреты

Токены и пароли нельзя писать в YAML. Их кладут в **Settings → Secrets and variables → Actions** репозитория и подставляют через `${{ secrets.NAME }}`. В логах GitHub автоматически маскирует их значения.

```python static
      - name: Публикация на PyPI
        if: startsWith(github.ref, 'refs/tags/v')
        env:
          UV_PUBLISH_TOKEN: ${{ secrets.PYPI_TOKEN }}
        run: uv publish
```

```warn
Секрет, один раз попавший в коммит, считается утёкшим, даже если ты потом удалил файл: он остаётся в истории. Сразу отзови его и выпусти новый.
```

```tip
Закрепляй версии действий (`@v4`, `@v5`), а не `@main`: иначе чужое обновление может внезапно сломать твой CI.
```

```quiz
? Что произойдёт с последующими шагами, если шаг `pytest` вернул ненулевой код?
- Они выполнятся как обычно
+ Они будут пропущены, а задание станет красным
- Воркфлоу запустится заново с начала
> Шаги идут по порядку и при первой ошибке останавливаются (исключение: шаги с `if: always()`).
```

```quiz
? Сколько заданий создаст матрица `os: [ubuntu, windows, macos]` и `python: ["3.12", "3.13"]`?
- 5
+ 6
- 2
> Матрица — декартово произведение: 3 системы умножить на 2 версии Python, получается 6 заданий.
```

```quiz
? Где правильно хранить токен для публикации пакета?
- Прямо в `ci.yml` в переменной `env`
- В файле `.env` в репозитории
+ В секретах репозитория и подстановка через `secrets.NAME`
> Секреты хранятся отдельно от кода, не попадают в историю и маскируются в логах.
```

```exercise
# Размер матрицы
Напиши функцию `matrix_size(matrix)`: принимает словарь `{имя: список_значений}` и возвращает, сколько заданий создаст матрица. Для пустого словаря верни `1` (одно задание без параметров).
--- starter
def matrix_size(matrix):
    return 0
--- tests
assert matrix_size({"python": ["3.11", "3.12", "3.13"]}) == 3, "Один параметр — столько, сколько значений"
assert matrix_size({"os": ["a", "b"], "py": ["1", "2", "3"]}) == 6, "2 * 3 = 6"
assert matrix_size({"os": ["a", "b"], "py": ["1", "2"], "db": ["x", "y", "z"]}) == 12, "2 * 2 * 3 = 12"
assert matrix_size({}) == 1, "Пустая матрица — одно задание"
assert matrix_size({"os": ["a"], "py": []}) == 0, "Пустой список значений даёт ноль заданий"
--- solution
def matrix_size(matrix):
    n = 1
    for values in matrix.values():
        n *= len(values)
    return n
--- hint
Перемножь длины всех списков значений. Начни с единицы.
```

```exercise
# Разворот матрицы
Напиши функцию `expand_matrix(matrix, exclude=())`: возвращает список словарей (по одному на каждое сочетание значений) в порядке `itertools.product` по ключам матрицы. `exclude` — список словарей-«масок»: сочетание удаляется, если содержит все пары ключ-значение хотя бы одной маски.
--- starter
def expand_matrix(matrix, exclude=()):
    return []
--- tests
m = {"os": ["linux", "win"], "py": ["3.12", "3.13"]}
r = expand_matrix(m)
assert len(r) == 4, "Должно получиться 4 сочетания"
assert r[0] == {"os": "linux", "py": "3.12"}, "Первое сочетание — по порядку значений"
assert r[-1] == {"os": "win", "py": "3.13"}, "Последнее сочетание — из последних значений"
r2 = expand_matrix(m, exclude=[{"os": "win", "py": "3.12"}])
assert len(r2) == 3, "Одно сочетание исключено"
assert {"os": "win", "py": "3.12"} not in r2, "Исключённого сочетания быть не должно"
r3 = expand_matrix(m, exclude=[{"os": "win"}])
assert r3 == [{"os": "linux", "py": "3.12"}, {"os": "linux", "py": "3.13"}], "Маска из одного ключа убирает все совпадения"
assert expand_matrix({}) == [{}], "Пустая матрица — одно пустое сочетание"
assert expand_matrix({"a": []}) == [], "Нет значений — нет заданий"
--- solution
from itertools import product

def expand_matrix(matrix, exclude=()):
    keys = list(matrix)
    result = []
    for values in product(*matrix.values()):
        combo = dict(zip(keys, values))
        if any(all(combo.get(k) == v for k, v in mask.items()) for mask in exclude):
            continue
        result.append(combo)
    return result
--- hint
`product(*matrix.values())` даёт кортежи значений, `dict(zip(keys, values))` собирает сочетание. Маска подходит, если `all(combo[k] == v ...)`.
```

```exercise bug
# Шаги, которые всегда выполняются
Функция `run_steps(steps)` получает список троек `(имя, успех, всегда)` и возвращает список пар `(имя, статус)`. Статус: `"passed"`, `"failed"` или `"skipped"`. После первого упавшего шага остальные пропускаются, кроме шагов с флагом `всегда` (аналог `if: always()`), они выполняются в любом случае. Сейчас пропускаются не те шаги, а после падения всё продолжает идти как ни в чём не бывало. Найди ошибки.
--- starter
def run_steps(steps):
    results = []
    failed = False
    for name, ok, always in steps:
        if failed or not always:
            results.append((name, "skipped"))
        elif ok:
            results.append((name, "passed"))
        else:
            results.append((name, "failed"))
    return results
--- tests
s = [("install", True, False), ("pytest", False, False), ("report", True, True), ("deploy", True, False)]
assert run_steps(s) == [("install", "passed"), ("pytest", "failed"), ("report", "passed"), ("deploy", "skipped")], "После падения: always-шаг выполняется, обычный пропускается"
assert run_steps([("a", True, False), ("b", True, False)]) == [("a", "passed"), ("b", "passed")], "Если всё хорошо, обычные шаги выполняются"
assert run_steps([("a", False, False), ("b", True, False), ("c", True, False)]) == [("a", "failed"), ("b", "skipped"), ("c", "skipped")], "Все шаги после падения пропущены"
assert run_steps([("a", False, True), ("b", True, False)]) == [("a", "failed"), ("b", "skipped")], "always-шаг тоже может упасть, и тогда дальше пропуск"
assert run_steps([]) == [], "Нет шагов — пустой результат"
--- solution
def run_steps(steps):
    results = []
    failed = False
    for name, ok, always in steps:
        if failed and not always:
            results.append((name, "skipped"))
        elif ok:
            results.append((name, "passed"))
        else:
            results.append((name, "failed"))
            failed = True
    return results
--- hint
Пропускать нужно, когда уже было падение И шаг не «всегда». И не забудь запомнить, что падение случилось.
```

```exercise
# Исполнитель шагов
Напиши функцию `run_job(steps)`. `steps` — список пар `(имя, функция)`; функция без аргументов возвращает `True` (успех) или `False` (провал), а может и выбросить исключение (это тоже провал). Верни список пар `(имя, статус)`, где статус: `"passed"`, `"failed"` или `"skipped"` (для всех шагов после первого упавшего). Упавший шаг не должен ронять сам исполнитель. Каждая функция должна вызываться не более одного раза и только если до неё дошла очередь.
--- starter
def run_job(steps):
    return []
--- tests
calls = []
def good(name):
    def f():
        calls.append(name)
        return True
    return f
def bad(name):
    def f():
        calls.append(name)
        return False
    return f
def boom():
    calls.append("boom")
    raise RuntimeError("упал")

res = run_job([("a", good("a")), ("b", good("b"))])
assert res == [("a", "passed"), ("b", "passed")], "Все шаги успешны"
calls.clear()
res = run_job([("a", good("a")), ("b", bad("b")), ("c", good("c"))])
assert res == [("a", "passed"), ("b", "failed"), ("c", "skipped")], "После первого провала шаги пропускаются"
assert calls == ["a", "b"], "Шаг c не должен запускаться"
calls.clear()
res = run_job([("x", boom), ("y", good("y"))])
assert res == [("x", "failed"), ("y", "skipped")], "Исключение в шаге считается провалом"
assert run_job([]) == [], "Нет шагов — пустой результат"
--- solution
def run_job(steps):
    results = []
    failed = False
    for name, fn in steps:
        if failed:
            results.append((name, "skipped"))
            continue
        try:
            ok = fn()
        except Exception:
            ok = False
        if ok:
            results.append((name, "passed"))
        else:
            results.append((name, "failed"))
            failed = True
    return results
--- hint
Держи флаг `failed`. Пока он `False`, вызывай функцию в `try/except Exception`; после провала только добавляй `"skipped"`.
```

```exercise
# Итог воркфлоу
Напиши функцию `summarize(workflow)`: принимает словарь воркфлоу вида `{"jobs": {имя: {"steps": [...]}}}` и возвращает словарь с ключами `"jobs"` (число заданий), `"steps"` (общее число шагов) и `"actions"` (отсортированный список уникальных значений `uses` по всем шагам; шаги без `uses` игнорируются). Если у задания нет ключа `steps`, считай его пустым.
--- starter
def summarize(workflow):
    return {}
--- tests
wf = {"jobs": {
    "lint": {"steps": [{"uses": "actions/checkout@v4"}, {"run": "ruff check ."}]},
    "test": {"steps": [
        {"uses": "actions/checkout@v4"},
        {"uses": "actions/setup-python@v5", "with": {"python-version": "3.13"}},
        {"run": "pytest"},
    ]},
}}
s = summarize(wf)
assert s["jobs"] == 2, "Два задания"
assert s["steps"] == 5, "Всего пять шагов"
assert s["actions"] == ["actions/checkout@v4", "actions/setup-python@v5"], "Уникальные действия по алфавиту"
assert summarize({"jobs": {}}) == {"jobs": 0, "steps": 0, "actions": []}, "Пустой воркфлоу"
s2 = summarize({"jobs": {"a": {}, "b": {"steps": [{"run": "x"}]}}})
assert s2 == {"jobs": 2, "steps": 1, "actions": []}, "Задание без steps считается пустым, run не действие"
--- solution
def summarize(workflow):
    jobs = workflow["jobs"]
    steps = 0
    actions = set()
    for job in jobs.values():
        for step in job.get("steps", []):
            steps += 1
            if "uses" in step:
                actions.add(step["uses"])
    return {"jobs": len(jobs), "steps": steps, "actions": sorted(actions)}
--- hint
Пройди по `workflow["jobs"].values()`, а в каждом по `job.get("steps", [])`. Уникальные действия собирай в `set`, в конце `sorted`.
```
