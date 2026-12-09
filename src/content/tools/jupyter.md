---
title: "Jupyter-ноутбуки"
xp: 30
minutes: 15
---

Jupyter-ноутбук — это документ, в котором текст, код и результаты живут рядом. Ты пишешь кусочек кода в **ячейке**, запускаешь его, и сразу под ячейкой видишь вывод: число, таблицу, график. Поэтому ноутбуки любят аналитики, исследователи и все, кто что-то пробует на данных: можно менять один шаг и не перезапускать всю программу.

Запускается Jupyter командой в терминале (в этом курсе сервер не работает, поэтому показываем как есть):

```python static
# pip install jupyterlab      (или: uv add --dev jupyterlab)
# jupyter lab                 -> откроется браузер с интерфейсом
# jupyter notebook            -> классический интерфейс
# В VS Code достаточно открыть файл .ipynb и выбрать ядро (kernel).
```

## Что внутри файла .ipynb

Ноутбук — это обычный **JSON**. Верхний уровень: `cells` (список ячеек), `metadata` и версия формата `nbformat`. У каждой ячейки есть `cell_type` (`code` или `markdown`), `source` (текст построчно) и, у кодовых, `outputs` и `execution_count`.

```python
import json

notebook = {
    "nbformat": 4,
    "nbformat_minor": 5,
    "metadata": {"kernelspec": {"name": "python3", "display_name": "Python 3"}},
    "cells": [
        {"cell_type": "markdown", "metadata": {}, "source": ["# Анализ продаж"]},
        {
            "cell_type": "code",
            "metadata": {},
            "execution_count": 1,
            "source": ["prices = [120, 80, 200]\n", "sum(prices)"],
            "outputs": [
                {"output_type": "execute_result", "execution_count": 1,
                 "data": {"text/plain": ["400"]}, "metadata": {}}
            ],
        },
    ],
}

text = json.dumps(notebook, ensure_ascii=False, indent=1)
print(text[:120])
print("...")
print("Ячеек:", len(notebook["cells"]))
```

```info
Поле `source` — список строк (каждая заканчивается `\n`, кроме последней) или одна строка. Читая ноутбук, учитывай оба варианта: `"".join(source)` работает для списка, а для строки нужно проверить тип.
```

## Читаем ноутбук как данные

Раз это JSON, ноутбук можно разбирать обычным Python. Например, посчитать ячейки по типам:

```python
import json
from collections import Counter

raw = """
{"cells": [
  {"cell_type": "markdown", "source": ["# Заголовок"]},
  {"cell_type": "code", "source": ["x = 1"], "outputs": [], "execution_count": 1},
  {"cell_type": "code", "source": ["print(x)"], "outputs": [], "execution_count": 2},
  {"cell_type": "markdown", "source": "Вывод: всё хорошо"}
], "nbformat": 4, "nbformat_minor": 5, "metadata": {}}
"""

nb = json.loads(raw)
kinds = Counter(cell["cell_type"] for cell in nb["cells"])
print(dict(kinds))
```

## Извлекаем код из ноутбука

Ноутбуки плохо живут в git (в них вперемешку код и вывод), поэтому код часто «вытаскивают» в обычный `.py`. Это то, что делает `jupyter nbconvert --to script`. Сделаем свой мини-вариант: берём только кодовые ячейки и склеиваем.

```python
import json

def source_text(cell):
    src = cell["source"]
    return "".join(src) if isinstance(src, list) else src

def extract_code(nb):
    parts = [source_text(c) for c in nb["cells"] if c["cell_type"] == "code"]
    return "\n\n".join(parts)

nb = json.loads("""
{"cells": [
  {"cell_type": "markdown", "source": ["# Заметка"]},
  {"cell_type": "code", "source": ["a = 2\\n", "b = 3"], "outputs": []},
  {"cell_type": "code", "source": "print(a + b)", "outputs": []}
]}
""")

script = extract_code(nb)
print(script)
print("--- запускаем извлечённый код ---")
exec(script)
```

```predict
src = ["a = 1\n", "b = 2"]
print(len(src), len("".join(src)))
print(repr("\n".join(src)))
--- explain
В `source` строки уже заканчиваются на `\n`, поэтому склеивать их надо пустой строкой: получается 11 символов (`6 + 5`) из двух элементов списка. Если склеить через `"\n"`, перенос удвоится: `'a = 1\n\nb = 2'`. Это частая ошибка при разборе ноутбуков.
```

## Порядок выполнения и скрытое состояние

Жизнь ячейки устроена так:

```flow
Ячейка | пишешь код и нажимаешь Shift+Enter
Ядро | процесс-интерпретатор выполняет код и хранит все переменные
Вывод | результат, таблица или график появляются под ячейкой
Состояние | переменные остаются в памяти и видны следующим ячейкам
Проверка | Restart Kernel and Run All: сверху вниз с чистого листа
```

Главная ловушка ноутбуков: ячейки можно запускать **в любом порядке**, а переменные живут в общем состоянии ядра. Номер в `execution_count` показывает, в каком порядке ячейки реально выполнялись. Если номера идут не по возрастанию, ноутбук, скорее всего, не воспроизведётся «с нуля».

```python
cells = [
    {"source": "x = 10", "execution_count": 1},
    {"source": "y = x * 2", "execution_count": 3},
    {"source": "x = 99", "execution_count": 2},
    {"source": "print(y)", "execution_count": 4},
]

counts = [c["execution_count"] for c in cells]
in_order = counts == sorted(counts)
print("Порядок запуска:", counts)
print("Ноутбук воспроизводим:", in_order)
```

```predict
cells = ["x = 10", "y = x * 2", "x = 99", "print(y)"]
for order in ([0, 1, 2, 3], [0, 2, 1, 3]):
    ns = {}
    for i in order:
        exec(cells[i], ns)
--- explain
Сверху вниз: `x = 10`, затем `y = 20`, затем `x` меняется на 99, но `y` уже посчитан, и печатается `20`. Во втором порядке сначала выполняется `x = 99`, и `y = 99 * 2 = 198`. Те же ячейки дали разные результаты: так и появляется скрытое состояние ноутбука.
```

Перед тем как отдать ноутбук коллеге, делай **Restart Kernel and Run All Cells**: если всё прошло, ноутбук честный.

```warn
Ячейку можно удалить, но созданная ею переменная останется в памяти ядра. Ноутбук «работает», а на чужой машине упадёт с `NameError`. Поэтому проверяй перезапуском ядра.
```

## Замеры времени: %timeit

В ноутбуках есть **магические команды**: строки с `%` (для одной строки) и `%%` (для всей ячейки). Самая популярная — `%timeit`. А строка с `!` выполняет команду оболочки.

```python static
# Эти команды работают только внутри Jupyter, не в обычном Python:
%timeit sum(range(1000))      # многократный замер одной строки

%%timeit                      # замер всей ячейки (должна быть первой строкой)
total = 0
for i in range(1000):
    total += i

!pip install requests         # команда оболочки из ноутбука
%matplotlib inline            # графики прямо под ячейкой
```

Вне Jupyter то же самое делает модуль `timeit` из стандартной библиотеки:

```python
import timeit

loop = timeit.timeit("sum(range(1000))", number=2000)
manual = timeit.timeit(
    "t = 0\nfor i in range(1000):\n    t += i",
    number=2000,
)
print("sum(range):", round(loop, 4), "сек")
print("цикл:      ", round(manual, 4), "сек")
print("Встроенная sum быстрее:", loop < manual)
```

```tip
Не копируй `.ipynb` в git без нужды: перед коммитом очищай вывод (`jupyter nbconvert --clear-output --inplace nb.ipynb`) или используй `nbstripout`. Диффы станут читаемыми.
```

```quiz
? Что такое файл `.ipynb` по сути?
- Бинарный формат, который читает только Jupyter
+ JSON со списком ячеек (`cells`), у каждой есть `cell_type` и `source`
- Обычный `.py` с особыми комментариями
> Это текстовый JSON. Поэтому ноутбук можно разобрать через `json.load` и обработать обычным кодом.
```

```quiz
? Что делает команда `Restart Kernel and Run All`?
- Только перезапускает интерфейс
+ Сбрасывает все переменные и выполняет ячейки сверху вниз
- Удаляет все выводы и код
> Так проверяют, что ноутбук воспроизводим: состояние чистое, порядок строго по возрастанию.
```

```quiz
? Что из этого НЕ заработает в обычном скрипте `python script.py`?
- `import timeit`
+ `%timeit sum(range(10))`
- `import json`
> Магические команды (`%`, `%%`) и `!` понимает только IPython/Jupyter. В скрипте это синтаксическая ошибка.
```

```exercise
# Считаем ячейки
Напиши функцию `count_cells(nb, kind)`, которая принимает ноутбук (словарь) и тип ячейки (`"code"` или `"markdown"`) и возвращает, сколько ячеек такого типа в `nb["cells"]`.
--- starter
def count_cells(nb, kind):
    return 0
--- tests
nb = {"cells": [
    {"cell_type": "markdown", "source": "a"},
    {"cell_type": "code", "source": "b"},
    {"cell_type": "code", "source": "c"},
]}
assert count_cells(nb, "code") == 2, "В примере две кодовые ячейки"
assert count_cells(nb, "markdown") == 1, "В примере одна markdown-ячейка"
assert count_cells(nb, "raw") == 0, "Ячеек типа raw нет"
assert count_cells({"cells": []}, "code") == 0, "Пустой ноутбук — ноль ячеек"
big = {"cells": [{"cell_type": "code", "source": ""}] * 7}
assert count_cells(big, "code") == 7, "Считать нужно по данным, а не вписывать число"
--- solution
def count_cells(nb, kind):
    return sum(1 for c in nb["cells"] if c["cell_type"] == kind)
--- hint
Пройди по `nb["cells"]` и посчитай те, у которых `cell_type` равен `kind`.
```

```exercise bug
# Склейка source
Функция `source_text(cell)` возвращает текст ячейки ноутбука. Поле `source` — либо одна строка, либо список строк (каждая уже заканчивается на `\n`, кроме последней). Если поля `source` нет, нужна пустая строка. Сейчас в тексте появляются лишние пустые строки, а для ячейки без `source` программа падает. Найди ошибки.
--- starter
def source_text(cell):
    src = cell["source"]
    if isinstance(src, str):
        return src
    return "\n".join(src)
--- tests
assert source_text({"source": ["a = 1\n", "b = 2"]}) == "a = 1\nb = 2", "Строки списка склеиваются без добавления переносов"
assert source_text({"source": "print(1)"}) == "print(1)", "Строка возвращается как есть"
assert source_text({"source": []}) == "", "Пустой список — пустая строка"
assert source_text({"source": ["x"]}) == "x", "Один элемент — без изменений"
assert source_text({}) == "", "Нет поля source — пустая строка"
assert source_text({"source": ["a\n", "\n", "b"]}) == "a\n\nb", "Пустая строка внутри кода сохраняется"
--- solution
def source_text(cell):
    src = cell.get("source", "")
    if isinstance(src, str):
        return src
    return "".join(src)
--- hint
Элементы списка уже содержат символ переноса, поэтому склеивать нужно пустой строкой. А для отсутствующего ключа у словаря есть `get`.
```

```exercise
# Код из ноутбука
Напиши функцию `extract_code(nb)`: она возвращает текст всех кодовых ячеек, склеенных через пустую строку (`"\n\n"`). Поле `source` может быть списком строк (склей их `"".join`) или одной строкой. Markdown-ячейки пропусти. Если кода нет, верни пустую строку.
--- starter
def extract_code(nb):
    return None
--- tests
nb = {"cells": [
    {"cell_type": "markdown", "source": ["# Привет"]},
    {"cell_type": "code", "source": ["a = 1\n", "b = 2"]},
    {"cell_type": "code", "source": "print(a + b)"},
]}
assert extract_code(nb) == "a = 1\nb = 2\n\nprint(a + b)", "Ячейки склеиваются через пустую строку"
assert extract_code({"cells": [{"cell_type": "markdown", "source": "x"}]}) == "", "Нет кода — пустая строка"
assert extract_code({"cells": []}) == "", "Пустой ноутбук — пустая строка"
one = {"cells": [{"cell_type": "code", "source": ["z = 5"]}]}
assert extract_code(one) == "z = 5", "Одна ячейка — без лишних переводов строки"
--- solution
def extract_code(nb):
    parts = []
    for c in nb["cells"]:
        if c["cell_type"] != "code":
            continue
        src = c["source"]
        parts.append("".join(src) if isinstance(src, list) else src)
    return "\n\n".join(parts)
--- hint
Для каждой кодовой ячейки получи текст (`isinstance(src, list)`), собери в список и в конце `"\n\n".join(...)`.
```

```exercise
# Проверка порядка запуска
Напиши функцию `run_order_problems(nb)`: она возвращает список индексов кодовых ячеек (индекс в `nb["cells"]`), у которых `execution_count` равен `None` (не запускалась) либо меньше или равен предыдущему запущенному номеру (нарушен порядок). Markdown-ячейки игнорируй. Для воспроизводимого ноутбука верни `[]`.
--- starter
def run_order_problems(nb):
    return None
--- tests
def code(n):
    return {"cell_type": "code", "source": "", "execution_count": n}
md = {"cell_type": "markdown", "source": ""}
assert run_order_problems({"cells": [code(1), code(2), code(3)]}) == [], "Порядок 1, 2, 3 — всё хорошо"
assert run_order_problems({"cells": [code(1), md, code(2)]}) == [], "Markdown не мешает"
assert run_order_problems({"cells": [code(1), code(3), code(2)]}) == [2], "Ячейка с номером 2 после 3 — проблема"
assert run_order_problems({"cells": [code(1), code(None), code(2)]}) == [1], "Незапущенная ячейка — проблема"
assert run_order_problems({"cells": [md, code(5), code(5)]}) == [2], "Повтор номера — нарушение порядка"
assert run_order_problems({"cells": []}) == [], "Пустой ноутбук без проблем"
--- solution
def run_order_problems(nb):
    bad = []
    last = 0
    for i, c in enumerate(nb["cells"]):
        if c["cell_type"] != "code":
            continue
        n = c["execution_count"]
        if n is None or n <= last:
            bad.append(i)
        else:
            last = n
    return bad
--- hint
Храни номер последней нормально запущенной ячейки. Если текущий `None` или не больше него — запиши индекс в проблемы, иначе обнови последний номер.
```

```exercise
# Очистка вывода перед коммитом
Напиши функцию `strip_outputs(nb)`: она возвращает НОВЫЙ словарь-ноутбук, в котором у всех кодовых ячеек `outputs` равен `[]`, а `execution_count` равен `None`. Остальное не меняй. Исходный словарь менять нельзя: после вызова он должен остаться прежним.
--- starter
def strip_outputs(nb):
    return nb
--- tests
import copy
nb = {"nbformat": 4, "cells": [
    {"cell_type": "markdown", "source": ["# T"]},
    {"cell_type": "code", "source": ["1+1"], "execution_count": 4,
     "outputs": [{"output_type": "execute_result"}]},
]}
before = copy.deepcopy(nb)
clean = strip_outputs(nb)
assert nb == before, "Исходный ноутбук менять нельзя"
assert clean["nbformat"] == 4, "Прочие поля сохраняются"
assert clean["cells"][0] == {"cell_type": "markdown", "source": ["# T"]}, "Markdown-ячейка остаётся как была"
assert clean["cells"][1]["outputs"] == [], "outputs очищены"
assert clean["cells"][1]["execution_count"] is None, "execution_count сброшен"
assert clean["cells"][1]["source"] == ["1+1"], "Код сохранился"
assert strip_outputs({"cells": []}) == {"cells": []}, "Пустой ноутбук остаётся пустым"
--- solution
import copy

def strip_outputs(nb):
    new = copy.deepcopy(nb)
    for c in new["cells"]:
        if c["cell_type"] == "code":
            c["outputs"] = []
            c["execution_count"] = None
    return new
--- hint
Сделай `copy.deepcopy(nb)` и меняй копию: у ячеек с `cell_type == "code"` присвой `outputs = []` и `execution_count = None`.
```
