---
title: "Виртуальные окружения, pip и uv"
xp: 30
minutes: 15
---

Представь: проект А требует `requests` версии 2.20, а проект Б — версии 2.32. Если ставить всё в один общий Python, версии подерутся. Решение — **виртуальное окружение**: у каждого проекта своя папка с собственным Python и своими пакетами.

## venv: встроенный способ

```bash static
python -m venv .venv              # создать окружение в папке .venv

source .venv/bin/activate         # macOS / Linux
.venv\Scripts\activate            # Windows (PowerShell)

python -m pip install requests    # пакет ставится только в .venv
python -m pip list                # что установлено
deactivate                        # выйти из окружения
```

Активация лишь подменяет `PATH`, чтобы команда `python` вела в `.venv`. Папку `.venv` не коммитят в git: её можно пересоздать из списка зависимостей.

## Как понять, что ты в окружении

Внутри venv `sys.prefix` указывает на папку окружения, а `sys.base_prefix` остаётся путём к «настоящему» Python. Если они различаются, окружение активно:

```python
import sys

def in_venv():
    return sys.prefix != sys.base_prefix

print("executable:", sys.executable)
print("prefix:     ", sys.prefix)
print("base_prefix:", sys.base_prefix)
print("Внутри venv?", in_venv())
```

## pip и requirements.txt

`pip` ставит пакеты с PyPI. Принято вызывать его как `python -m pip`, чтобы не перепутать интерпретаторы.

```bash static
python -m pip install requests
python -m pip install "requests>=2.31,<3"
python -m pip freeze > requirements.txt   # зафиксировать версии
python -m pip install -r requirements.txt # воспроизвести на другой машине
```

Файл `requirements.txt` — это просто строки вида `имя==версия`. Разберём такой файл сами:

```python
text = """
# основные
requests==2.32.3
rich>=13.0,<14
pytest==8.3.2  # только для тестов

numpy
"""

def parse_requirements(text):
    result = {}
    for line in text.splitlines():
        line = line.split("#")[0].strip()
        if not line:
            continue
        for op in ("==", ">=", "<=", "~=", ">", "<"):
            if op in line:
                name, _, spec = line.partition(op)
                result[name.strip()] = op + spec.strip()
                break
        else:
            result[line] = ""
    return result

for name, spec in parse_requirements(text).items():
    print(f"{name:10} {spec or '(любая версия)'}")
```

```predict
line = "pytest==8.3.2  # только для тестов"
print(repr(line.split("#")[0].strip()))
print("rich>=13".partition("=="))
--- explain
`split("#")[0]` оставляет часть до комментария вместе с пробелами, а `strip()` убирает их: `'pytest==8.3.2'`. Если разделителя в строке нет, `partition` возвращает исходную строку и две пустые: `('rich>=13', '', '')`. Поэтому в разборе проверяют, что оператор вообще есть в строке.
```

## Версии и ограничения

Строка `requests>=2.31,<3` читается так: «версия не ниже 2.31, но строго ниже 3». Мажорная версия обычно ломает совместимость, поэтому верхняя граница разумна. Проверим версию сами, сравнивая кортежи:

```python
def to_tuple(v):
    return tuple(int(p) for p in v.split("."))

def satisfies(version, constraint):
    ops = {
        ">=": lambda a, b: a >= b,
        "<=": lambda a, b: a <= b,
        "==": lambda a, b: a == b,
        "<": lambda a, b: a < b,
        ">": lambda a, b: a > b,
    }
    for part in constraint.split(","):
        part = part.strip()
        for op in (">=", "<=", "==", "<", ">"):
            if part.startswith(op):
                if not ops[op](to_tuple(version), to_tuple(part[len(op):])):
                    return False
                break
    return True

for v in ["2.30.0", "2.31.0", "2.32.3", "3.0.0"]:
    print(v, satisfies(v, ">=2.31,<3"))
```

```predict
print((2, 32, 3) < (3,))
print((3, 0, 0) < (3,))
print((3,) == (3, 0, 0))
--- explain
Кортежи сравниваются поэлементно, и при равных общих элементах короче значит меньше. `(2, 32, 3) < (3,)`: `2 < 3`, значит `True`. А `(3, 0, 0)` длиннее `(3,)`, поэтому НЕ меньше: `False`. И равными они не считаются, так что `False`. Поэтому версии перед сравнением дополняют нулями до одной длины.
```

На практике этим занимается библиотека `packaging`, а `pip` и `uv` ещё и подбирают версии, которые подходят всем зависимостям сразу.

## uv: быстрый современный инструмент

**uv** — менеджер проектов и пакетов, написанный на Rust. Он заменяет `pip`, `venv`, `pip-tools` и часть `pyenv`, и работает в разы быстрее.

```bash static
# установка: pip install uv   или   curl -LsSf https://astral.sh/uv/install.sh | sh

uv init my-app          # создать проект: pyproject.toml, main.py
cd my-app
uv add requests         # добавить зависимость (создаст .venv и uv.lock)
uv add --dev pytest     # зависимость только для разработки
uv run main.py          # запустить в окружении проекта, активация не нужна
uv run pytest
uv sync                 # привести .venv к тому, что записано в lock-файле
uv remove requests

uv python install 3.13  # скачать нужный Python
uv venv                 # просто создать .venv
uv pip install rich     # pip-совместимый интерфейс
```

Типичный путь проекта на uv от пустой папки до воспроизводимого окружения у коллеги:

```flow
uv init | создаёт `pyproject.toml` и `main.py`
uv add | ставит пакет, создаёт `.venv`, записывает версии в `pyproject.toml` и `uv.lock`
uv run | запускает код в окружении проекта без активации
git commit | в репозиторий идут `pyproject.toml` и `uv.lock`, но не `.venv`
uv sync | у коллеги или на сервере собирается такое же окружение
```

Зависимости и метаданные живут в `pyproject.toml`:

```toml static
[project]
name = "my-app"
version = "0.1.0"
requires-python = ">=3.13"
dependencies = [
    "requests>=2.31,<3",
]

[dependency-groups]
dev = ["pytest>=8"]
```

Файл `uv.lock` хранит **точные** версии всех пакетов, включая зависимости зависимостей. Его коммитят: тогда у каждого разработчика и на сервере окружение идентично. Разберём такую запись:

```python
import re

dependencies = ["requests>=2.31,<3", "rich>=13", "click==8.1.7", "numpy"]

pattern = re.compile(r"^([A-Za-z0-9_.\-]+)\s*(.*)$")

for dep in dependencies:
    name, spec = pattern.match(dep).groups()
    print(f"пакет={name!r:12} ограничение={spec or 'любое'!r}")
```

```tip
Новый проект в 2026 году проще всего начать с `uv init` и `uv add`. Но `venv` и `pip` ты встретишь везде: в старых репозиториях, Dockerfile и туториалах, так что знать их нужно.
```

## Что выбрать

| Задача | venv + pip | uv |
|---|---|---|
| Создать окружение | `python -m venv .venv` | `uv venv` или само при `uv add` |
| Поставить пакет | `python -m pip install x` | `uv add x` |
| Зафиксировать версии | `pip freeze` | `uv.lock` автоматически |
| Запуск | активировать, потом `python` | `uv run` |

```warn
Никогда не ставь пакеты в системный Python командой `pip install` без окружения: можно сломать программы ОС. Если видишь ошибку `externally-managed-environment`, это Python защищает себя: создай `.venv`.
```

```quiz
? Как проверить прямо из кода, что запущено виртуальное окружение?
- `sys.version_info` содержит слово venv
+ `sys.prefix` отличается от `sys.base_prefix`
- `sys.platform == "venv"`
> В venv `sys.prefix` указывает на папку окружения, а `sys.base_prefix` на установленный Python, из которого оно создано.
```

```quiz
? Что означает `requests>=2.31,<3`?
- Только версия 2.31
- Любая версия кроме 3
+ Версия от 2.31 включительно и строго меньше 3
> Запятая объединяет условия через «и». Верхняя граница `<3` защищает от несовместимых изменений следующей мажорной версии.
```

```quiz
? Что нужно закоммитить в git, чтобы коллега воспроизвёл те же версии пакетов?
- Папку `.venv`
+ `pyproject.toml` и `uv.lock`
- Только `main.py`
> Окружение пересоздаётся командой `uv sync`, а `uv.lock` фиксирует точные версии. Саму папку `.venv` в репозиторий не кладут.
```

```exercise
# Разбор строки зависимости
Напиши функцию `parse_dependency(line)`, которая принимает строку вида `"requests>=2.31,<3"` и возвращает кортеж `(имя, ограничение)`. Если ограничения нет, второй элемент равен пустой строке. Пробелы по краям и вокруг операторов убирай: `" rich >= 13 "` даёт `("rich", ">=13")`.
--- starter
def parse_dependency(line):
    pass
--- tests
assert parse_dependency("requests>=2.31,<3") == ("requests", ">=2.31,<3"), "Имя и ограничение разделяются"
assert parse_dependency("numpy") == ("numpy", ""), "Без ограничения — пустая строка"
assert parse_dependency(" rich >= 13 ") == ("rich", ">=13"), "Пробелы убираются"
assert parse_dependency("click==8.1.7") == ("click", "==8.1.7"), "Точная версия"
assert parse_dependency("my-pkg_2~=1.4") == ("my-pkg_2", "~=1.4"), "Дефис, подчёркивание и цифры допустимы в имени"
--- solution
def parse_dependency(line):
    import re
    m = re.match(r"^\s*([A-Za-z0-9_.\-]+)\s*(.*?)\s*$", line)
    name, spec = m.groups()
    return name, spec.replace(" ", "")
--- hint
Имя — это начало строки из букв, цифр, `_`, `-` и `.`. Всё, что после него, и есть ограничение; пробелы из него удали через `replace(" ", "")`. Удобно взять `re.match` с двумя группами.
```

```exercise bug
# Условия версии: операторы и «и»
Функция `check(version, constraint)` проверяет версию против ограничения вроде `">=2.31,<3"`: должны выполниться **все** условия через запятую. Сейчас часть проверок даёт неверный результат, а на `>=` функция вообще падает. Найди две ошибки.
--- starter
def to_tuple(v):
    return tuple(int(p) for p in v.split("."))

OPS = {
    ">=": lambda a, b: a >= b,
    "<=": lambda a, b: a <= b,
    "==": lambda a, b: a == b,
    ">": lambda a, b: a > b,
    "<": lambda a, b: a < b,
}

def check(version, constraint):
    v = to_tuple(version)
    for part in constraint.split(","):
        part = part.strip()
        for op in (">", "<", ">=", "<=", "=="):
            if part.startswith(op):
                return OPS[op](v, to_tuple(part[len(op):]))
    return True
--- tests
assert check("2.32.3", ">=2.31,<3") is True, "2.32.3 подходит под диапазон"
assert check("3.0.0", ">=2.31,<3") is False, "3.0.0 нарушает верхнюю границу <3"
assert check("2.30.0", ">=2.31,<3") is False, "2.30.0 нарушает нижнюю границу"
assert check("2.31", ">=2.31") is True, ">= включает границу"
assert check("2.0", "<=2.0") is True, "<= включает границу"
assert check("2.0", "<2.0") is False, "< не включает границу"
assert check("1.2.3", "==1.2.3") is True, "Точное совпадение"
assert check("1.0", "") is True, "Пустое ограничение подходит любой версии"
--- solution
def to_tuple(v):
    return tuple(int(p) for p in v.split("."))

OPS = {
    ">=": lambda a, b: a >= b,
    "<=": lambda a, b: a <= b,
    "==": lambda a, b: a == b,
    ">": lambda a, b: a > b,
    "<": lambda a, b: a < b,
}

def check(version, constraint):
    v = to_tuple(version)
    for part in constraint.split(","):
        part = part.strip()
        for op in (">=", "<=", "==", ">", "<"):
            if part.startswith(op):
                if not OPS[op](v, to_tuple(part[len(op):])):
                    return False
                break
    return True
--- hint
Двухсимвольные операторы нужно проверять раньше однозначных: иначе `>=` примется за `>`. И `return` внутри цикла завершает проверку после первого же условия, а нужны все.
```

```exercise
# Подходит ли версия
Напиши функцию `satisfies(version, constraint)`. `version` — строка вроде `"2.32.3"`, `constraint` — строка из одного или нескольких условий через запятую, например `">=2.31,<3"`. Поддерживай операторы `>=`, `<=`, `==`, `>`, `<`. Верни `True`, только если выполнены все условия. Пустое ограничение подходит любой версии. Версии сравнивай как кортежи чисел (`"3.10"` больше `"3.9"`). Если версия короче, например `"3"` и `"3.0.0"`, их можно считать равными.
--- starter
def satisfies(version, constraint):
    pass
--- tests
assert satisfies("2.32.3", ">=2.31,<3") is True, "2.32.3 попадает в диапазон"
assert satisfies("2.30.9", ">=2.31,<3") is False, "2.30.9 ниже нижней границы"
assert satisfies("3.0.0", ">=2.31,<3") is False, "3.0.0 не меньше 3"
assert satisfies("3.10.0", ">=3.9") is True, "3.10 больше 3.9 как числа"
assert satisfies("1.0", "") is True, "Пустое ограничение подходит всем"
assert satisfies("8.1.7", "==8.1.7") is True, "Точное совпадение"
assert satisfies("8.1.8", "==8.1.7") is False, "Другая версия не равна"
assert satisfies("3", "==3.0.0") is True, "3 и 3.0.0 одно и то же"
assert satisfies("2.0", ">1,<=2.0") is True, "Границы: > и <= вместе"
--- solution
def satisfies(version, constraint):
    def to_t(v):
        t = [int(p) for p in v.split(".")]
        while len(t) < 3:
            t.append(0)
        return tuple(t)
    ops = {
        ">=": lambda a, b: a >= b,
        "<=": lambda a, b: a <= b,
        "==": lambda a, b: a == b,
        ">": lambda a, b: a > b,
        "<": lambda a, b: a < b,
    }
    for part in constraint.split(","):
        part = part.strip()
        if not part:
            continue
        for op in (">=", "<=", "==", ">", "<"):
            if part.startswith(op):
                if not ops[op](to_t(version), to_t(part[len(op):].strip())):
                    return False
                break
    return True
--- hint
Раздели ограничение по запятым. Для каждой части найди оператор в начале (двухсимвольные `>=`, `<=`, `==` проверяй раньше `>` и `<`), а остаток переведи в кортеж. Перед сравнением дополни кортежи нулями до трёх элементов.
```

```exercise
# Анализ requirements.txt
Напиши функцию `analyze_requirements(text)`, которая принимает содержимое файла `requirements.txt` и возвращает словарь с тремя ключами: `"pinned"` — словарь `{имя: версия}` для строк с точным `==` (версия без `==`), `"loose"` — отсортированный список имён пакетов, у которых версия не зафиксирована точно (нет ограничения или другой оператор), и `"count"` — общее число пакетов. Пустые строки и комментарии (всё после `#`) игнорируй. Имена приводи к нижнему регистру.
--- starter
def analyze_requirements(text):
    pass
--- tests
text = """
# web
Requests==2.32.3
rich>=13.0,<14
pytest==8.3.2  # tests

numpy
"""
r = analyze_requirements(text)
assert r["pinned"] == {"requests": "2.32.3", "pytest": "8.3.2"}, "pinned: только строки с ==, имена в нижнем регистре"
assert r["loose"] == ["numpy", "rich"], "loose: отсортированный список имён без точной версии"
assert r["count"] == 4, "count: всего 4 пакета"
empty = analyze_requirements("\n# только комментарий\n\n")
assert empty == {"pinned": {}, "loose": [], "count": 0}, "Пустой файл даёт пустые результаты"
one = analyze_requirements("Django ~= 5.1")
assert one == {"pinned": {}, "loose": ["django"], "count": 1}, "~= не считается точной фиксацией"
--- solution
def analyze_requirements(text):
    import re
    pinned, loose, count = {}, [], 0
    for raw in text.splitlines():
        line = raw.split("#")[0].strip()
        if not line:
            continue
        count += 1
        m = re.match(r"^([A-Za-z0-9_.\-]+)\s*(.*)$", line)
        name, spec = m.group(1).lower(), m.group(2).replace(" ", "")
        if spec.startswith("==") and "," not in spec:
            pinned[name] = spec[2:]
        else:
            loose.append(name)
    return {"pinned": pinned, "loose": sorted(loose), "count": count}
--- hint
Для каждой строки отрежь комментарий (`split("#")[0]`), пропусти пустые. Имя вынь регулярным выражением, остаток — ограничение. Если оно начинается с `==`, положи пару в `pinned`, иначе имя в `loose`.
```
