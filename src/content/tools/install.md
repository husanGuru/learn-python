---
title: "Установка Python и редактора"
xp: 20
minutes: 12
---

Пока ты пишешь код прямо на сайте, всё просто: открыл страницу — и работает. Но настоящие проекты живут на твоём компьютере. Для этого нужны три вещи: **интерпретатор Python**, **терминал** и **редактор кода**. Разберёмся, как их поставить и как убедиться, что всё в порядке.

## Какой Python ставить

Актуальная ветка — **Python 3.15** (вышла в октябре 2026); 3.14 и 3.13 тоже поддерживаются, любая из них подойдёт для курса. Версия записывается как `МАЖОР.МИНОР.ПАТЧ`: в `3.13.1` мажорная `3`, минорная `13`, патч `1`. Новые возможности приходят в минорных версиях, а патчи только чинят ошибки.

Где взять:

- **Windows** — установщик с python.org. На первом экране обязательно поставь галочку **Add python.exe to PATH**, иначе терминал не найдёт Python.
- **macOS** — установщик с python.org или `brew install python@3.15`.
- **Linux** — чаще всего Python уже есть; свежую версию ставят через менеджер пакетов или через `uv` (о нём в следующем уроке).

```info
Не используй Python 2 и версии, снятые с поддержки (к концу 2026 года это всё, что старше 3.11): они не получают обновлений безопасности. На Linux и macOS системный Python нужен самой ОС, поэтому не ломай его: проекты делай в виртуальных окружениях.
```

```flow
Скачать | установщик с python.org (или `brew`, или пакетный менеджер Linux)
Поставить | на Windows — галочка **Add python.exe to PATH**
Проверить | в терминале `python --version` показывает номер версии
Редактор | VS Code или PyCharm и выбор интерпретатора проекта
Запустить | `python hello.py` выполняет первую программу
```

## Терминал и проверка установки

Терминал (PowerShell на Windows, Terminal на macOS и Linux) — окно, куда команды вводятся текстом. Первая команда после установки:

```bash static
python --version
# Python 3.13.1

# на macOS и Linux команда часто называется python3
python3 --version

# на Windows есть ещё «py launcher»: выбор версии
py -3.13 --version
```

Если вместо версии терминал ругается «command not found» или «не является внутренней командой», значит Python не попал в `PATH` — список папок, где ОС ищет программы.

## Откуда программа знает, какой она Python

Прямо из кода можно спросить, под каким интерпретатором он выполняется. Здесь это Python, собранный под браузер, но принцип тот же:

```python
import sys

print(sys.version)
print(sys.version_info)
print("major:", sys.version_info.major, "minor:", sys.version_info.minor)
print("platform:", sys.platform)
print("executable:", sys.executable)
```

`sys.version_info` ведёт себя как кортеж, а кортежи сравниваются поэлементно. Поэтому проверка минимальной версии пишется одной строкой:

```python
import sys

MINIMUM = (3, 10)

if sys.version_info >= MINIMUM:
    print("Версия подходит:", sys.version_info[:3])
else:
    print("Нужен Python", ".".join(map(str, MINIMUM)), "или новее")

print((3, 13, 1) > (3, 9, 18))
print((3, 9) < (3, 10))
```

Обрати внимание на второе сравнение: как строки `"3.9"` и `"3.10"` сравнились бы наоборот (`"1" < "9"`). Версии всегда сравнивай кортежами чисел.

```predict
print("3.9" < "3.10")
print((3, 9) < (3, 10))
print(3.10 == 3.1)
--- explain
Строки сравниваются посимвольно: после `"3."` сравниваются `"9"` и `"1"`, а `"9"` больше, поэтому `"3.9" < "3.10"` даёт `False`. Кортежи сравниваются по числам: `9 < 10`, то есть `True`. А число `3.10` просто равно `3.1`, и это тоже `True`. Версии нужно сравнивать только кортежами.
```

## Разбираем вывод `python --version`

Скрипты установки и CI часто читают версию из текста. Смоделируем это:

```python
def parse_version(text):
    """'Python 3.13.1' -> (3, 13, 1)"""
    number = text.strip().split()[-1]
    return tuple(int(part) for part in number.split("."))

for line in ["Python 3.13.1", "Python 3.9.18\n", "Python 3.12.0"]:
    print(repr(line), "->", parse_version(line))
```

```predict
print((3, 10) >= (3, 10, 0))
print((3, 10) < (3, 10, 0))
--- explain
Если все общие элементы равны, «меньше» тот кортеж, который короче. Поэтому `(3, 10)` оказывается меньше `(3, 10, 0)`: сначала выводится `False`, потом `True`. Если версии бывают разной длины, их надо дополнять нулями перед сравнением.
```

## Запуск файла и интерактивный режим

Код хранят в файлах `.py` и запускают так:

```bash static
python hello.py          # выполнить файл
python                   # интерактивный режим (REPL): выход — exit()
python -m venv .venv     # -m запускает модуль как программу
python -c "print(2 + 2)" # выполнить одну строку
```

Флаг `-m` мы будем использовать постоянно: `python -m pip`, `python -m venv`, `python -m pytest`. Он гарантирует, что запускается инструмент **именно того** Python, который ты вызвал.

## Редактор: VS Code или PyCharm

Писать код можно хоть в блокноте, но редактор экономит часы:

| | VS Code | PyCharm |
|---|---|---|
| Цена | бесплатно | Community бесплатно, Professional платный |
| Идея | лёгкий редактор + расширения | полноценная IDE «из коробки» |
| Для Python | расширения Python и Pylance | всё встроено |
| Подходит | для разных языков, лёгкий старт | для больших Python-проектов |

Выбор вкусовой: начни с любого. В VS Code поставь расширения **Python** и **Ruff** (о нём в уроке про линтеры). Главное, что нужно настроить в любом редакторе, — **интерпретатор проекта**: в VS Code это команда «Python: Select Interpreter» (`Ctrl+Shift+P`), в PyCharm — Settings → Project → Python Interpreter.

```python
# Ты выберешь интерпретатор — и редактор будет знать, откуда брать библиотеки.
# Модель: список найденных интерпретаторов и выбор подходящего.
found = {
    "/usr/bin/python3": (3, 8, 10),
    "/usr/local/bin/python3.12": (3, 12, 4),
    "/opt/py/python3.13": (3, 13, 1),
}
required = (3, 10)
suitable = {path: v for path, v in found.items() if v >= required}
best = max(suitable, key=suitable.get)
print("Подходят:", sorted(suitable))
print("Выбран:", best)
```

```tip
Если в редакторе подчёркнут красным `import requests`, хотя библиотека установлена, почти всегда выбран не тот интерпретатор. Проверь его в строке состояния редактора.
```

## Запуск программы с ошибкой

Когда что-то идёт не так, Python показывает **трассировку** (traceback). Читай её снизу вверх: последняя строка — что случилось, выше — где.

```python error
def load_config(path):
    return open(path).read()

load_config("settings.toml")
```

```quiz
? Как правильно сравнить версии `3.9` и `3.10`?
- Как строки: `"3.9" < "3.10"`
+ Как кортежи чисел: `(3, 9) < (3, 10)`
- Как числа с плавающей точкой: `3.9 < 3.10`
> Строки сравниваются посимвольно, а число `3.10` равно `3.1`. Кортежи `(3, 9)` и `(3, 10)` сравниваются поэлементно и дают верный ответ.
```

```quiz
? Что делает флаг `-m` в команде `python -m venv .venv`?
- Включает режим отладки
+ Запускает модуль стандартной библиотеки как программу
- Сообщает минимальную версию Python
> `python -m имя` ищет модуль в тех путях, что видит этот интерпретатор, и запускает его. Поэтому `python -m pip` ставит пакеты именно в тот Python, который вызван.
```

```quiz
? Терминал пишет «command not found: python», хотя Python установлен. Самая частая причина?
- Нужно перезагрузить компьютер после каждого скрипта
- У Python закончилась лицензия
+ Папка с Python не добавлена в PATH
> `PATH` — список папок, где ОС ищет исполняемые файлы. На Windows при установке нужна галочка Add python.exe to PATH.
```

```exercise
# Версия из строки
Напиши функцию `parse_version(text)`, которая принимает текст вида `"3.13.1"` и возвращает кортеж целых чисел `(3, 13, 1)`. Пробелы и переводы строк по краям нужно игнорировать. Если частей меньше трёх, возвращай столько, сколько есть: `"3.9"` даёт `(3, 9)`.
--- starter
def parse_version(text):
    pass
--- tests
assert parse_version("3.13.1") == (3, 13, 1), "parse_version('3.13.1') → (3, 13, 1)"
assert parse_version("  3.9.18\n") == (3, 9, 18), "Пробелы и перевод строки по краям игнорируются"
assert parse_version("3.9") == (3, 9), "Две части → кортеж из двух чисел"
assert parse_version("10.0.2") == (10, 0, 2), "Числа многозначные, не посимвольные"
assert parse_version("3.10") > parse_version("3.9"), "(3, 10) больше (3, 9)"
assert all(isinstance(p, int) for p in parse_version("3.12.4")), "Части должны быть int"
--- solution
def parse_version(text):
    return tuple(int(part) for part in text.strip().split("."))
--- hint
Убери края через `strip()`, раздели по точке через `split(".")`, каждую часть преврати в `int` и собери `tuple(...)`.
```

```exercise bug
# Версия 3.10 старше 3.9?
Функция `is_newer(a, b)` получает две строки с версиями вроде `"3.10.1"` и `"3.9.18"` и возвращает `True`, если `a` новее `b`. Сейчас она путает версии: например, `is_newer("3.10", "3.9")` почему-то возвращает `False`. Найди ошибку.
--- starter
def parse(version):
    return tuple(version.strip().split("."))

def is_newer(a, b):
    return parse(a) > parse(b)
--- tests
assert is_newer("3.10", "3.9") is True, "3.10 новее 3.9"
assert is_newer("3.9.18", "3.10.0") is False, "3.9.18 старше 3.10.0"
assert is_newer("3.13.2", "3.13.1") is True, "Патч-версия тоже учитывается"
assert is_newer("3.13.1", "3.13.1") is False, "Одинаковые версии — не новее"
assert is_newer("10.0", "9.9") is True, "Мажорная версия 10 новее 9"
assert is_newer(" 3.12.0\n", "3.11.9") is True, "Пробелы по краям игнорируются"
--- solution
def parse(version):
    return tuple(int(part) for part in version.strip().split("."))

def is_newer(a, b):
    return parse(a) > parse(b)
--- hint
Элементы кортежа в `parse` остались строками, а строки сравниваются посимвольно. Преврати каждую часть в число.
```

```exercise
# Достаточно ли свежий Python
Напиши функцию `is_supported(version, minimum)`: обе версии — кортежи чисел. Верни `True`, если `version` не старше `minimum`. Учти, что кортежи могут быть разной длины: `(3, 10)` считается подходящим для минимума `(3, 10, 0)`, а `(3, 9, 18)` для минимума `(3, 10)` — нет.
--- starter
def is_supported(version, minimum):
    pass
--- tests
assert is_supported((3, 13, 1), (3, 10)) is True, "3.13.1 новее 3.10"
assert is_supported((3, 9, 18), (3, 10)) is False, "3.9.18 старше 3.10"
assert is_supported((3, 10), (3, 10)) is True, "Равные версии подходят"
assert is_supported((3, 10), (3, 10, 0)) is True, "(3, 10) то же, что (3, 10, 0)"
assert is_supported((3, 10, 0), (3, 10, 1)) is False, "Патч-версия тоже учитывается"
assert is_supported((4, 0), (3, 99, 99)) is True, "Мажорная версия важнее всего"
--- solution
def is_supported(version, minimum):
    size = max(len(version), len(minimum))
    pad = lambda v: tuple(v) + (0,) * (size - len(v))
    return pad(version) >= pad(minimum)
--- hint
Дополни оба кортежа нулями до одинаковой длины: `tuple(v) + (0,) * (n - len(v))`. После этого обычное сравнение `>=` работает.
```

```exercise
# Выбор интерпретатора
Редактор нашёл на компьютере несколько Pythonов. Напиши функцию `pick_interpreter(found, minimum)`. Аргумент `found` — словарь `{путь: "Python 3.12.4"}` (значение — вывод `python --version`), `minimum` — кортеж, например `(3, 10)`. Верни путь к самой новой подходящей версии. Если ни одна не подходит, верни `None`. Версии сравнивай как кортежи чисел.
--- starter
def pick_interpreter(found, minimum):
    pass
--- tests
found = {
    "/usr/bin/python3": "Python 3.8.10",
    "/usr/local/bin/python3.12": "Python 3.12.4",
    "/opt/py/python3.13": "Python 3.13.1\n",
}
assert pick_interpreter(found, (3, 10)) == "/opt/py/python3.13", "Выбирается самая новая из подходящих"
assert pick_interpreter(found, (3, 13, 2)) is None, "Если новее нет, ответ None"
assert pick_interpreter(found, (3, 8)) == "/opt/py/python3.13", "Берём новейший, а не первый подходящий"
assert pick_interpreter({}, (3, 10)) is None, "Пустой словарь → None"
two = {"/a": "Python 3.9.18", "/b": "Python 3.10.0"}
assert pick_interpreter(two, (3, 9)) == "/b", "3.10 новее 3.9 (числа, а не строки)"
--- solution
def pick_interpreter(found, minimum):
    best_path, best_version = None, None
    for path, text in found.items():
        version = tuple(int(p) for p in text.split()[-1].split("."))
        if version >= tuple(minimum) and (best_version is None or version > best_version):
            best_path, best_version = path, version
    return best_path
--- hint
Из текста возьми последнее слово (`text.split()[-1]`), разбери его в кортеж. Храни лучший найденный вариант и обновляй его, когда нашёлся подходящий и более новый.
```
