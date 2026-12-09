---
title: "Пакеты, venv, pip и uv"
xp: 25
minutes: 15
---

Один файл на тысячу строк читать тяжело, а чужие библиотеки надо как-то ставить и не перепутать версии между проектами. Разберёмся, как устроен настоящий Python-проект.

## Модули и пакеты

**Модуль** — это файл `.py`. **Пакет** — папка с модулями, обычно с файлом `__init__.py`:

```text
shop_project/
├── pyproject.toml
├── main.py
└── shop/
    ├── __init__.py
    ├── cart.py
    └── payments/
        ├── __init__.py
        └── card.py
```

```python static
from shop.cart import Cart
from shop.payments import card

# внутри shop/payments/card.py можно импортировать относительно:
from ..cart import Cart
```

## `if __name__ == "__main__"`

У каждого модуля есть переменная `__name__`. Если файл запустили напрямую, она равна `"__main__"`, а если импортировали — имени модуля:

```python
def greet(name):
    return f"Привет, {name}!"

print(f"{__name__=}")

if __name__ == "__main__":
    print(greet("запустивший напрямую"))
```

Так один файл служит и программой, и библиотекой: при импорте демонстрационный код не выполнится.

Python запоминает загруженные модули в `sys.modules`, поэтому повторный `import` не выполняет файл заново:

```python
import sys
import json

print("json" in sys.modules)
print(sys.modules["json"] is json)
print(type(json).__name__, json.__name__)
```

```predict
import json

json.flag = "привет"

import json as other
print(other.flag, other is json)
--- explain
Второй `import` не загружает модуль заново, а берёт готовый объект из `sys.modules`. Это тот же самый модуль, поэтому добавленный атрибут виден, а `is` даёт `True`.
```

## Виртуальное окружение

Проекту A нужна библиотека версии 1, проекту B — версии 2. Если ставить всё в одно место, кто-то сломается. **Виртуальное окружение** (venv) — это отдельная папка с библиотеками для одного проекта:

```text
python -m venv .venv            # создать
source .venv/bin/activate       # включить (Linux, macOS)
.venv\Scripts\activate          # включить (Windows)
deactivate                      # выключить
```

```warn
Папку `.venv` не добавляют в git: она большая и зависит от компьютера. Хранят только список зависимостей, а окружение по нему пересоздают.
```

## pip и requirements.txt

`pip` скачивает библиотеки из каталога **PyPI**:

```text
pip install requests
pip install "requests>=2.31,<3"
pip list
pip freeze > requirements.txt
pip install -r requirements.txt
```

Файл `requirements.txt` выглядит так:

```text
requests==2.32.3
pydantic>=2.0,<3.0
rich        # любая версия
```

## Версии

Версию обычно записывают как `МАЖОРНАЯ.МИНОРНАЯ.ПАТЧ`: патч чинит баги, минорная добавляет возможности, мажорная может ломать старый код. Сравнивать версии как строки нельзя:

```python
print("1.10.0" > "1.9.0")   # строки сравниваются посимвольно

def parse(version):
    return tuple(int(part) for part in version.split("."))

print(parse("1.10.0"))
print(parse("1.10.0") > parse("1.9.0"))
```

```predict
print(sorted(["1.10", "1.9", "1.2"]))
--- explain
Строки сравниваются посимвольно, а `"1"` меньше `"2"` и `"9"`, поэтому `"1.10"` оказалось раньше `"1.2"`. Версии нужно превращать в числа: `(1, 10)` больше `(1, 9)`.
```

```info
Здесь мы разбираем только простые версии из чисел. Настоящие бывают сложнее (`2.0.0rc1`), для них есть библиотека `packaging`.
```

## pyproject.toml

Современный проект описывают в одном файле `pyproject.toml`: имя, версия, нужный Python и зависимости.

```text
[project]
name = "shop"
version = "0.1.0"
requires-python = ">=3.11"
dependencies = [
    "requests>=2.31",
    "pydantic>=2,<3",
]
```

Читать формат TOML умеет стандартный модуль `tomllib`:

```python
import tomllib

text = """
[project]
name = "shop"
version = "0.1.0"
dependencies = ["requests>=2.31", "rich"]
"""

data = tomllib.loads(text)
print(data["project"]["name"], data["project"]["version"])
for dep in data["project"]["dependencies"]:
    print("-", dep)
```

## uv — быстро и всё в одном

**uv** — быстрый инструмент, который заменяет связку `venv` + `pip` и сам ведёт `pyproject.toml`:

```text
uv init shop            # новый проект
uv add requests         # поставить и записать в зависимости
uv remove requests
uv run main.py          # запустить в окружении проекта
uv sync                 # восстановить окружение по lock-файлу
```

Он создаёт файл `uv.lock` с точными версиями всех библиотек — его коммитят, чтобы у всех было одинаковое окружение.

```flow
Окружение | `python -m venv .venv` создаёт папку с библиотеками проекта
Установка | `pip install` или `uv add` ставит пакеты и записывает версии
Описание | `pyproject.toml` и lock-файл фиксируют зависимости
Git | коммитим описание, но не `.venv`
Другой компьютер | `uv sync` или `pip install -r requirements.txt` восстанавливает то же окружение
```

```quiz
? Зачем нужно виртуальное окружение?
- Чтобы код работал быстрее
+ Чтобы у каждого проекта были свои версии библиотек
- Чтобы не писать `import`
> Окружения изолируют зависимости проектов друг от друга.
```

```quiz
? Файл `tools.py` импортировали из другого модуля. Чему равно `__name__` внутри `tools.py`?
- `"__main__"`
+ `"tools"`
- `None`
> `"__main__"` получает только тот файл, который запустили напрямую.
```

```quiz
? Что из этого стоит коммитить в git?
- Папку `.venv`
+ `pyproject.toml` и lock-файл
- Скачанные библиотеки
> По этим файлам окружение пересоздаётся на любом компьютере.
```

```exercise
# Строка из requirements
Напиши функцию `parse_requirement(line)`. Из строки вроде `requests>=2.31  # клиент` она возвращает кортеж `("requests", ">=", "2.31")`. Операторы: `==`, `>=`, `<=`, `>`, `<`. Если версии нет, верни `(имя, None, None)`. Комментарий после `#` и лишние пробелы отбрасываются. Для пустой строки или строки из одного комментария верни `None`.
--- starter
def parse_requirement(line):
    return None
--- tests
assert parse_requirement("requests==2.32.3") == ("requests", "==", "2.32.3"), "Точная версия"
assert parse_requirement("pydantic >= 2.0  # модели") == ("pydantic", ">=", "2.0"), "Пробелы и комментарий отброшены"
assert parse_requirement("urllib3<3") == ("urllib3", "<", "3"), "Оператор <"
assert parse_requirement("six<=1.16") == ("six", "<=", "1.16"), "Оператор <= не путается с <"
assert parse_requirement("django>4") == ("django", ">", "4"), "Оператор >"
assert parse_requirement("rich") == ("rich", None, None), "Без версии"
assert parse_requirement("   ") is None, "Пустая строка → None"
assert parse_requirement("# только комментарий") is None, "Комментарий → None"
--- solution
def parse_requirement(line):
    line = line.split("#")[0].strip()
    if not line:
        return None
    for op in ("==", ">=", "<=", ">", "<"):
        if op in line:
            name, version = line.split(op)
            return name.strip(), op, version.strip()
    return line, None, None
--- hint
Сначала отрежь комментарий через `split("#")[0]`. Потом перебирай операторы, причём двухсимвольные — раньше односимвольных.
```

```exercise
# Сравнение версий
Напиши функцию `compare(a, b)` для версий из чисел и точек. Она возвращает `-1`, если `a` старее `b`, `1` — если новее, и `0`, если они равны. Недостающие части считаются нулями: `2.0` и `2.0.0` — одно и то же.
--- starter
def compare(a, b):
    if a < b:
        return -1
    if a > b:
        return 1
    return 0
--- tests
assert compare("1.0.0", "1.0.1") == -1, "1.0.0 старее 1.0.1"
assert compare("1.10", "1.9") == 1, "1.10 новее 1.9"
assert compare("2.0", "2.0.0") == 0, "2.0 и 2.0.0 равны"
assert compare("3", "3.0.1") == -1, "3 старее 3.0.1"
assert compare("10.0", "9.99.99") == 1, "10.0 новее 9.99.99"
assert compare("0.5.2", "0.5.2") == 0, "Одинаковые версии"
--- solution
def compare(a, b):
    left = [int(p) for p in a.split(".")]
    right = [int(p) for p in b.split(".")]
    size = max(len(left), len(right))
    left += [0] * (size - len(left))
    right += [0] * (size - len(right))
    if left < right:
        return -1
    if left > right:
        return 1
    return 0
--- hint
Преврати обе версии в списки чисел и дополни короткий нулями до длины длинного. Списки Python умеет сравнивать поэлементно.
```

```exercise
# Подходит ли версия
Напиши функцию `satisfies(version, spec)`. `spec` — условия через запятую, например `>=2.0,<3.0`; версия должна выполнять **все**. Операторы: `==`, `>=`, `<=`, `>`, `<`. Пустой `spec` подходит любой версии. Функция `key` уже готова: она превращает версию в кортеж, удобный для сравнения.
--- starter
def key(version):
    parts = [int(p) for p in version.split(".")]
    return tuple(parts + [0] * (4 - len(parts)))

def satisfies(version, spec):
    return True
--- tests
assert satisfies("2.5", ">=2.0,<3.0") is True, "2.5 внутри диапазона"
assert satisfies("3.0", ">=2.0,<3.0") is False, "3.0 не меньше 3.0"
assert satisfies("2.0.0", ">=2.0,<3.0") is True, "Нижняя граница включается"
assert satisfies("1.9.9", ">=2.0") is False, "Слишком старая"
assert satisfies("1.10", ">1.9") is True, "1.10 больше 1.9"
assert satisfies("1.4", "==1.4.0") is True, "1.4 равна 1.4.0"
assert satisfies("1.5", "<=1.4") is False, "1.5 не подходит под <=1.4"
assert satisfies("0.1", "") is True, "Пустое условие — подходит всё"
--- solution
def key(version):
    parts = [int(p) for p in version.split(".")]
    return tuple(parts + [0] * (4 - len(parts)))

def satisfies(version, spec):
    checks = {
        "==": lambda a, b: a == b,
        ">=": lambda a, b: a >= b,
        "<=": lambda a, b: a <= b,
        ">": lambda a, b: a > b,
        "<": lambda a, b: a < b,
    }
    for condition in spec.split(","):
        condition = condition.strip()
        if not condition:
            continue
        for op, check in checks.items():
            if condition.startswith(op):
                target = condition[len(op):].strip()
                if not check(key(version), key(target)):
                    return False
                break
    return True
--- hint
Раздели `spec` по запятым и для каждого условия найди оператор через `startswith`, проверяя `>=` раньше `>`. Первое невыполненное условие — сразу `False`.
```

```exercise
# Проверка окружения
Напиши функцию `check_environment(text, installed)`. `text` — содержимое `requirements.txt` со строками вида `имя`, `имя==версия` или `имя>=версия` (бывают пустые строки и комментарии). `installed` — словарь «имя → установленная версия».

Верни список проблем в порядке строк файла: `"имя: не установлен"` или `"имя: нужно >=2.0, стоит 1.5"`. Имена в файле могут быть в любом регистре, а ключи словаря всегда строчные; в сообщении пиши строчными. Версии сравнивай как числа с помощью готовой `key`.
--- starter
def key(version):
    parts = [int(p) for p in version.split(".")]
    return tuple(parts + [0] * (4 - len(parts)))

def check_environment(text, installed):
    return []
--- tests
req = '''
# веб
Requests>=2.31
rich

pydantic==2.5   # фиксируем
numpy>=1.9
'''
good = {"requests": "2.32.3", "rich": "13.0", "pydantic": "2.5.0", "numpy": "1.10"}
assert check_environment(req, good) == [], "Всё подходит — проблем нет"
assert check_environment(req, {}) == ["requests: не установлен", "rich: не установлен", "pydantic: не установлен", "numpy: не установлен"], "Пустое окружение: все не установлены, по порядку"
bad = {"requests": "2.4", "rich": "1.0", "pydantic": "2.6", "numpy": "1.26"}
assert check_environment(req, bad) == ["requests: нужно >=2.31, стоит 2.4", "pydantic: нужно ==2.5, стоит 2.6"], "Неподходящие версии"
assert check_environment("", good) == [], "Пустой файл"
assert check_environment("flask==3.0", {"flask": "2.0"}) == ["flask: нужно ==3.0, стоит 2.0"], "Работает с другими пакетами"
--- solution
def key(version):
    parts = [int(p) for p in version.split(".")]
    return tuple(parts + [0] * (4 - len(parts)))

def check_environment(text, installed):
    problems = []
    for line in text.splitlines():
        line = line.split("#")[0].strip()
        if not line:
            continue
        name, op, wanted = line, None, None
        for candidate in ("==", ">="):
            if candidate in line:
                name, wanted = line.split(candidate)
                op, wanted = candidate, wanted.strip()
        name = name.strip().lower()
        if name not in installed:
            problems.append(f"{name}: не установлен")
            continue
        have = installed[name]
        if op == "==" and key(have) != key(wanted) or op == ">=" and key(have) < key(wanted):
            problems.append(f"{name}: нужно {op}{wanted}, стоит {have}")
    return problems
--- hint
Для каждой строки отрежь комментарий, найди `==` или `>=`, приведи имя к нижнему регистру. Сначала проверь, есть ли пакет, и только потом версию.
```

```exercise bug
# Найди баг: следующая версия
`bump(version, part)` возвращает следующую версию вида `МАЖОР.МИНОР.ПАТЧ`. `part` — `"major"`, `"minor"` или `"patch"`. При увеличении старшей части младшие обнуляются: `1.4.7` → `1.5.0`. Сейчас функция падает, а если бы не падала, забывала бы обнулять.
--- starter
def bump(version, part):
    major, minor, patch = version.split(".")
    if part == "major":
        major += 1
    elif part == "minor":
        minor += 1
    else:
        patch += 1
    return f"{major}.{minor}.{patch}"
--- tests
assert bump("1.4.7", "patch") == "1.4.8", "patch: 1.4.7 → 1.4.8"
assert bump("1.4.7", "minor") == "1.5.0", "minor: младшая часть обнуляется"
assert bump("1.4.7", "major") == "2.0.0", "major: обнуляются минорная и патч"
assert bump("1.9.9", "patch") == "1.9.10", "Числа, а не строки: 9 → 10"
assert bump("0.0.0", "minor") == "0.1.0", "Нули тоже работают"
--- solution
def bump(version, part):
    major, minor, patch = (int(x) for x in version.split("."))
    if part == "major":
        major, minor, patch = major + 1, 0, 0
    elif part == "minor":
        minor, patch = minor + 1, 0
    else:
        patch += 1
    return f"{major}.{minor}.{patch}"
--- hint
После `split` части остаются строками: преврати их в `int`. И не забудь обнулить младшие части при увеличении старшей.
```
