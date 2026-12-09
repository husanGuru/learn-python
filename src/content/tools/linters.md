---
title: "ruff, black и mypy"
xp: 30
minutes: 15
---

Код читают чаще, чем пишут. Чтобы в команде не спорить о пробелах и не ловить глупые ошибки в продакшене, придумали три класса инструментов:

- **форматтер** приводит код к единому виду (отступы, кавычки, переносы);
- **линтер** находит подозрительный код: неиспользуемые импорты, неопределённые имена, плохие практики;
- **проверка типов** сверяет аннотации с реальным использованием.

## ruff: линтер и форматтер в одном

**ruff** (написан на Rust, очень быстрый) делает работу сразу нескольких старых инструментов: flake8, isort и black. Ставят его как dev-зависимость:

```bash static
uv add --dev ruff

uv run ruff check .          # найти проблемы
uv run ruff check . --fix    # автоматически исправить, что можно
uv run ruff format .         # отформатировать (замена black)
uv run ruff format --check . # только проверить, не меняя файлы
```

**black** — прежний стандарт форматирования: «чёрный» код выглядит одинаково у всех, настроек почти нет. `ruff format` почти полностью с ним совместим, поэтому в новых проектах хватает одного ruff. Но black ты встретишь в старых репозиториях, и команда там такая же простая: `black .`.

Настройки лежат в `pyproject.toml`:

```toml static
[tool.ruff]
line-length = 88
target-version = "py313"

[tool.ruff.lint]
select = [
    "E",   # pycodestyle: ошибки стиля
    "F",   # pyflakes: неиспользуемые и неопределённые имена
    "I",   # isort: порядок импортов
    "B",   # bugbear: типичные ловушки
    "UP",  # pyupgrade: устаревший синтаксис
]
ignore = ["E501"]   # длину строк оставим форматтеру

[tool.ruff.format]
quote-style = "double"
```

Что ловит линтер, лучше увидеть на примере:

```python static
import os          # F401: импорт не используется
import sys, json   # E401: несколько импортов в одной строке

def compute(x):
    result = x * 2     # F841: переменная присвоена, но не используется
    return undefined_name   # F821: имя не определено
```

## Как работает линтер

Линтер не запускает код, а читает его **дерево разбора** (AST). В Python его даёт модуль `ast`. Построим простое дерево и посмотрим на него:

```python
import ast

tree = ast.parse("x = 1 + 2")
print(ast.dump(tree, indent=2))
```

Теперь напишем мини-линтер, который находит неиспользуемые импорты. Идея: собрать все импортированные имена, собрать все использованные имена (`ast.Name`) и вычесть одно из другого.

```python
import ast

source = """
import os
import sys
import json as j
from collections import Counter, defaultdict

print(sys.argv)
c = Counter()
"""

tree = ast.parse(source)

imported = {}
for node in ast.walk(tree):
    if isinstance(node, ast.Import):
        for alias in node.names:
            imported[alias.asname or alias.name.split(".")[0]] = node.lineno
    elif isinstance(node, ast.ImportFrom):
        for alias in node.names:
            imported[alias.asname or alias.name] = node.lineno

used = {n.id for n in ast.walk(tree) if isinstance(n, ast.Name)}

for name, line in sorted(imported.items(), key=lambda kv: kv[1]):
    if name not in used:
        print(f"строка {line}: F401 импорт {name!r} не используется")
```

Добавим ещё два правила: функции без докстринга и слишком длинные строки.

```python
import ast

source = '''
def documented():
    """Есть описание."""
    return 1

def bare(x):
    return x * 2

class Shop:
    def total(self):
        return 0

x = "очень-очень-очень-очень-очень-очень-очень-очень-очень длинная строка здесь"
'''

MAX_LEN = 60

for node in ast.walk(ast.parse(source)):
    if isinstance(node, (ast.FunctionDef, ast.ClassDef)):
        if ast.get_docstring(node) is None:
            print(f"строка {node.lineno}: D10x у {node.name!r} нет докстринга")

for number, line in enumerate(source.splitlines(), start=1):
    if len(line) > MAX_LEN:
        print(f"строка {number}: E501 {len(line)} символов (максимум {MAX_LEN})")
```

```predict
import ast

src = 'def f():\n    "doc"\n    return 1\n\ndef g():\n    return 2\n'
print([(n.name, ast.get_docstring(n)) for n in ast.parse(src).body])
--- explain
Если первой инструкцией функции стоит строка, она и есть докстринг: для `f` это `'doc'`. У `g` строки нет, и `get_docstring` возвращает `None`. Так мини-линтер понимает, у каких функций нет описания: `[('f', 'doc'), ('g', None)]`.
```

Настоящий ruff устроен так же: разбирает код, прогоняет по правилам и выдаёт коды (`F401`, `E501`), по которым правило можно включить или отключить. Кстати, у докстрингов коды разные: `D101` — класс, `D102` — метод, `D103` — публичная функция (в нашем мини-линтере все они сведены в `D10x`).

```tip
Подключи ruff в редакторе: VS Code с расширением Ruff форматирует файл при сохранении и подчёркивает проблемы на лету. Ещё лучше добавить его в pre-commit или CI: плохой код просто не пройдёт проверку.
```

## mypy: проверка типов

Python не требует типов, но аннотации позволяют найти ошибки **до** запуска. **mypy** читает аннотации и сверяет их с кодом:

```bash static
uv add --dev mypy
uv run mypy src/
uv run mypy --strict src/    # самый строгий режим
```

```python static
def total(prices: list[float], discount: float = 0) -> float:
    return sum(prices) * (1 - discount)

total([10, 20], "5%")      # mypy: Argument 2 has incompatible type "str"; expected "float"
total("10")                # mypy: Argument 1 has incompatible type "str"; expected "list[float]"
```

Во время работы программы Python ошибок не заметит: аннотации — лишь подсказки. Но сами они доступны из кода, и это можно использовать:

```python
from typing import get_type_hints

def total(prices: list[float], discount: float = 0) -> float:
    return sum(prices) * (1 - discount)

def untyped(a, b):
    return a + b

hints = get_type_hints(total)
print(hints)
print("untyped:", get_type_hints(untyped))

# аннотации не проверяются при запуске
print(total("abc", "x") if False else "Python не остановил бы нас, если бы мы вызвали с ошибкой")
```

```predict
def double(x: int) -> int:
    return x * 2

print(double("ab"))
print(double.__annotations__)
--- explain
Аннотации при запуске не проверяются: `"ab" * 2` даёт `abab`, и никакой ошибки нет. Сами подсказки просто хранятся в `__annotations__`: `{'x': <class 'int'>, 'return': <class 'int'>}`. Ошибку покажет только mypy или редактор до запуска.
```

Напишем простейшую «проверку типов» на этих подсказках:

```python
from typing import get_type_hints

def check_call(func, **kwargs):
    hints = get_type_hints(func)
    problems = []
    for name, value in kwargs.items():
        expected = hints.get(name)
        if expected is not None and isinstance(expected, type) and not isinstance(value, expected):
            problems.append(f"{name}: ожидается {expected.__name__}, получено {type(value).__name__}")
    return problems

def greet(name: str, times: int) -> str:
    return name * times

print(check_call(greet, name="Аня", times=2))
print(check_call(greet, name="Аня", times="2"))
print(check_call(greet, name=5, times="2"))
```

Мини-проверка понимает только простые типы, а mypy разбирает обобщения, `Optional`, протоколы и многое другое. Зато принцип тот же: аннотации сравниваются с фактическими значениями.

Настройки mypy тоже живут в `pyproject.toml`:

```toml static
[tool.mypy]
python_version = "3.13"
strict = true
files = ["src"]

[[tool.mypy.overrides]]
module = "legacy.*"
ignore_errors = true
```

```info
Внедряй mypy постепенно: сначала проверяй только новые модули, потом включай `strict` по пакетам. Если сразу включить строгий режим в большом старом проекте, получится тысяча ошибок и желание всё бросить.
```

## Все вместе

Типичный набор перед коммитом:

```flow
Правка кода | ты сохраняешь файл, редактор уже подчёркивает проблемы
ruff check --fix | линтер находит ошибки и чинит простые из них
ruff format | код приводится к единому стилю
mypy | аннотации сверяются с использованием
pytest | тесты проверяют поведение
Коммит | всё зелёное, можно коммитить (то же самое повторит CI)
```

Те же шаги командами:

```bash static
uv run ruff check . --fix
uv run ruff format .
uv run mypy src/
uv run pytest
```

```quiz
? Чем линтер принципиально отличается от запуска программы?
- Он выполняет код быстрее интерпретатора
+ Он читает код как дерево разбора и находит проблемы, не выполняя его
- Он заменяет тесты
> Линтеры и проверка типов — статический анализ: код разбирается, но не запускается. Поэтому они ловят ошибки и в тех ветках, которые тесты не затронули.
```

```quiz
? Какой командой ruff форматирует код (как раньше делал black)?
- `ruff check --fix`
+ `ruff format`
- `ruff types`
> `ruff check` ищет проблемы линтером (и может чинить через `--fix`), а `ruff format` переписывает код единым стилем.
```

```quiz
? Что произойдёт при запуске `total("abc")` для функции с аннотацией `prices: list[float]`?
- Python выбросит `TypeError` ещё до выполнения тела
+ Аннотация сама ничего не проверит; ошибку покажет mypy до запуска, а при выполнении всё зависит от кода внутри
- Python автоматически преобразует строку в список чисел
> Аннотации при выполнении не проверяются. Их читают инструменты вроде mypy, редакторы и библиотеки (pydantic, FastAPI).
```

```exercise
# Длинные строки
Напиши функцию `find_long_lines(source, max_len=88)`, которая принимает текст программы и возвращает список номеров строк (нумерация с 1), длина которых **строго больше** `max_len`. Если таких нет, верни пустой список.
--- starter
def find_long_lines(source, max_len=88):
    pass
--- tests
code = "short\n" + "x" * 90 + "\nok\n" + "y" * 89
assert find_long_lines(code) == [2, 4], "Строки 2 и 4 длиннее 88"
assert find_long_lines("a" * 88) == [], "Ровно 88 символов — допустимо"
assert find_long_lines("a" * 89) == [1], "89 символов — слишком много"
assert find_long_lines("abc\nabcdef", max_len=4) == [2], "max_len можно задать"
assert find_long_lines("") == [], "Пустой текст — нет строк"
--- solution
def find_long_lines(source, max_len=88):
    return [n for n, line in enumerate(source.splitlines(), start=1) if len(line) > max_len]
--- hint
Пройди по `source.splitlines()` через `enumerate(..., start=1)` и собери номера строк, у которых `len(line) > max_len`.
```

```exercise bug
# Замечания в неправильном порядке
Функция `format_issues(issues)` получает список пар `(номер_строки, код)` и возвращает список строк `"<номер>: <КОД>"`, отсортированный по номеру строки (как по числу), а при равных номерах по коду. Одинаковые замечания (та же строка и тот же код) должны попасть в результат один раз. Сейчас порядок неверный, а дубли остаются. Найди ошибки.
--- starter
def format_issues(issues):
    lines = [f"{n}: {code}" for n, code in issues]
    return sorted(lines)
--- tests
assert format_issues([(10, "F401"), (2, "E501")]) == ["2: E501", "10: F401"], "Номера сортируются как числа: 2 раньше 10"
assert format_issues([(3, "F401"), (3, "E501")]) == ["3: E501", "3: F401"], "При равных номерах — по коду"
assert format_issues([(1, "E501"), (1, "E501"), (2, "F401")]) == ["1: E501", "2: F401"], "Дубликаты схлопываются"
assert format_issues([]) == [], "Нет замечаний — пустой список"
assert format_issues([(100, "D103"), (9, "D103"), (20, "D103")]) == ["9: D103", "20: D103", "100: D103"], "9, 20, 100 — по возрастанию"
--- solution
def format_issues(issues):
    return [f"{n}: {code}" for n, code in sorted(set(issues))]
--- hint
Сортируй сами пары `(число, код)`, а в строки превращай уже после. Для удаления повторов подойдёт `set`.
```

```exercise
# Неиспользуемые импорты
Напиши функцию `unused_imports(source)`, которая принимает текст программы и возвращает отсортированный список имён, импортированных, но ни разу не использованных. Для `import a.b` именем считается `a`, для `import x as y` — `y`, для `from m import n as k` — `k`. Использованием считай любое появление имени как `ast.Name` (например, `Counter()` или `os.path`). Звёздочные импорты (`from m import *`) пропускай.
--- starter
import ast

def unused_imports(source):
    pass
--- tests
code1 = "import os\nimport sys\nprint(sys.argv)\n"
assert unused_imports(code1) == ["os"], "os не используется"
code2 = "import json as j\nfrom collections import Counter, defaultdict\nc = Counter()\n"
assert unused_imports(code2) == ["defaultdict", "j"], "Псевдонимы учитываются; результат отсортирован"
code3 = "import os.path\nprint(os.getcwd())\n"
assert unused_imports(code3) == [], "import os.path даёт имя os, и оно используется"
assert unused_imports("x = 1\n") == [], "Нет импортов — пустой список"
code4 = "from math import *\nprint(1)\n"
assert unused_imports(code4) == [], "Звёздочный импорт пропускается"
code5 = "import re\n\ndef f(s):\n    return re.match('a', s)\n"
assert unused_imports(code5) == [], "Использование внутри функции тоже считается"
--- solution
import ast

def unused_imports(source):
    tree = ast.parse(source)
    imported = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for a in node.names:
                imported.add(a.asname or a.name.split(".")[0])
        elif isinstance(node, ast.ImportFrom):
            for a in node.names:
                if a.name != "*":
                    imported.add(a.asname or a.name)
    used = {n.id for n in ast.walk(tree) if isinstance(n, ast.Name)}
    return sorted(imported - used)
--- hint
Построй `ast.parse(source)`. Через `ast.walk` собери имена из `ast.Import` и `ast.ImportFrom` (учти `alias.asname`) и множество `ast.Name.id`. Ответ — отсортированная разность множеств.
```

```exercise
# Свой мини-линтер
Напиши функцию `lint(source, max_len=79)`, которая возвращает отсортированный список строк-замечаний. Формат каждого: `"<номер строки>: <КОД>"`. Правила: `E501` — строка длиннее `max_len`; `D103` — функция (`def` на любом уровне, включая методы) без докстринга; `F401` — неиспользуемый импорт (правила как в обычных проверках: `import a.b` даёт имя `a`, псевдонимы учитываются, `*` пропускается). Для импорта номер строки берётся у самой инструкции импорта. Замечания сортируй по номеру строки (как числу), а при равных номерах по коду. Для чистого кода верни пустой список.
--- starter
import ast

def lint(source, max_len=79):
    pass
--- tests
code = (
    "import os\n"
    "import sys\n"
    "\n"
    "def run(x):\n"
    "    return sys.argv\n"
    "\n"
    "def ok():\n"
    '    """Есть докстринг."""\n'
    "    return 1\n"
)
assert lint(code) == ["1: F401", "4: D103"], "os не используется, run без докстринга"
long_line = "x = '" + "a" * 20 + "'\n"
assert lint(long_line, max_len=10) == ["1: E501"], "Длинная строка помечена E501"
assert lint(long_line, max_len=100) == [], "Короткие строки замечаний не вызывают"
clean = 'def f():\n    """Док."""\n    return 1\n'
assert lint(clean) == [], "Чистый код — пустой список"
cls = "class A:\n    def m(self):\n        pass\n"
assert lint(cls) == ["2: D103"], "Метод без докстринга тоже помечается"
mixed = "import os\n\ndef f(): return 1\n"
assert lint(mixed, max_len=5) == ["1: E501", "1: F401", "3: D103", "3: E501"], "Сортировка по номеру строки, затем по коду"
many = "\n".join(f"import m{i}" for i in range(1, 12)) + "\n"
res = lint(many)
assert res[0] == "1: F401" and res[-1] == "11: F401" and len(res) == 11, "Номера сортируются как числа: 2 раньше 10"
--- solution
import ast

def lint(source, max_len=79):
    issues = []
    tree = ast.parse(source)
    for n, line in enumerate(source.splitlines(), start=1):
        if len(line) > max_len:
            issues.append((n, "E501"))
    imported = {}
    for node in ast.walk(tree):
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            if ast.get_docstring(node) is None:
                issues.append((node.lineno, "D103"))
        elif isinstance(node, ast.Import):
            for a in node.names:
                imported[a.asname or a.name.split(".")[0]] = node.lineno
        elif isinstance(node, ast.ImportFrom):
            for a in node.names:
                if a.name != "*":
                    imported[a.asname or a.name] = node.lineno
    used = {n.id for n in ast.walk(tree) if isinstance(n, ast.Name)}
    for name, lineno in imported.items():
        if name not in used:
            issues.append((lineno, "F401"))
    return [f"{n}: {code}" for n, code in sorted(issues)]
--- hint
Три независимых прохода: по строкам текста (E501), по `ast.walk` для функций (`ast.get_docstring(node) is None`) и для импортов против множества `ast.Name`. Собирай замечания как пары `(номер, код)`, сортируй, и только потом форматируй в строки.
```
