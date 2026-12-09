---
title: Аннотации типов
xp: 25
minutes: 13
---

Что принимает функция `process(data)`? Список? Строку? Словарь? Чтобы не гадать, в Python можно подписать типы прямо в коде. Это называется **аннотациями типов**: они помогают читателю, редактору (подсказки и автодополнение) и инструментам проверки.

```python
def greet(name: str, times: int = 1) -> str:
    return ", ".join([f"Привет, {name}"] * times)

print(greet("Аня", 2))
```

`name: str` — тип параметра, `-> str` — тип результата. Значение по умолчанию пишется после типа. Переменные тоже можно аннотировать:

```python
age: int = 26
price: float = 9.5
tags: list[str] = ["python", "web"]
print(age, price, tags)
```

## Python их не проверяет

Это главное, что нужно понять: аннотации — это подписи, а не охранники. При запуске их никто не проверяет:

```python
def double(x: int) -> int:
    return x * 2

print(double(5))
print(double("ха"))  # «неправильный» тип, но ошибки нет
print(double.__annotations__)
```

```predict
def f(x: int) -> str:
    return x

print(f(5), type(f(5)).__name__)
--- explain
Аннотация `-> str` обещает строку, но Python её не проверяет: вернулось число `5` типа `int`. Такое несоответствие нашёл бы только mypy.
```

Проверяют типы отдельные программы — например, **mypy** или Pyright. Они читают код, не запуская его, и находят несостыковки заранее:

```python static
# файл app.py
def double(x: int) -> int:
    return x * 2

double("ха")

# в терминале:
#   pip install mypy
#   mypy app.py
#
# app.py:4: error: Argument 1 to "double" has incompatible type "str"; expected "int"
```

```info
Чем больше проект, тем заметнее польза: переименовал поле или поменял тип результата — и инструмент сам покажет все места, которые сломались.
```

```predict
def f(a: int, b: str = "x") -> bool:
    return True

print(list(f.__annotations__))
--- explain
Аннотации хранятся в словаре в порядке объявления: параметры по очереди, а результат лежит под ключом `return`.
```

## Коллекции

В квадратных скобках уточняют, что лежит внутри:

| Аннотация | Смысл |
| --- | --- |
| `list[int]` | список целых |
| `dict[str, float]` | ключи — строки, значения — дробные |
| `set[str]` | множество строк |
| `tuple[int, str]` | кортеж ровно из двух элементов |
| `tuple[int, ...]` | кортеж из любого числа целых |

```python
def average(scores: dict[str, list[int]]) -> dict[str, float]:
    return {name: sum(s) / len(s) for name, s in scores.items()}

print(average({"Ali": [4, 5], "Vera": [5, 5, 4]}))
```

## «Или»: X | None

Вертикальная черта значит «один из типов». Самый частый случай — функция может ничего не найти:

```python
def first_even(numbers: list[int]) -> int | None:
    for n in numbers:
        if n % 2 == 0:
            return n
    return None

result = first_even([1, 3, 5])
if result is not None:
    print(result * 10)
else:
    print("Чётных нет")
```

Такая аннотация напоминает: прежде чем использовать результат, проверь его на `None`.

## Функции как параметры: Callable

`Callable[[типы аргументов], тип результата]` описывает функцию:

```python
from collections.abc import Callable

def apply_twice(func: Callable[[int], int], value: int) -> int:
    return func(func(value))

print(apply_twice(lambda x: x + 3, 10))
```

## Словарь с известными ключами: TypedDict

`dict[str, object]` мало что говорит о словаре вроде `{"name": ..., "age": ...}`. `TypedDict` перечисляет ключи и их типы:

```python
from typing import TypedDict

class User(TypedDict):
    name: str
    age: int

def describe(user: User) -> str:
    return f"{user['name']}, {user['age']}"

u: User = {"name": "Husan", "age": 30}
print(describe(u))
print(type(u))
```

При запуске это самый обычный `dict`. Если нужен объект с методами, бери `dataclass`.

```tip
Не нужно аннотировать всё подряд. Начни с параметров и результата функций — там польза максимальна. Тип локальной переменной инструменты чаще всего угадывают сами.
```

```quiz
? Что будет при запуске `def f(x: int): return x` и вызове `f("abc")`?
- `TypeError`
+ Вернётся `"abc"`
- Строка преобразуется в число
> Интерпретатор не проверяет аннотации. Ошибку нашёл бы только анализатор вроде mypy.
```

```quiz
? Как записать «строка или ничего»?
- `str & None`
- `list[str]`
+ `str | None`
> `|` означает «один из типов».
```

```quiz
? Что описывает `Callable[[str, int], bool]`?
+ Функцию, принимающую строку и число и возвращающую `bool`
- Функцию, принимающую `bool` и возвращающую строку и число
- Список из строки, числа и `bool`
> Сначала список типов аргументов, потом тип результата.
```

```exercise
# Подпиши функцию
Напиши функцию `repeat(text, times)`, которая возвращает строку `text`, повторённую `times` раз. Добавь аннотации: `text` — строка, `times` — целое, результат — строка.
--- starter
def repeat(text, times):
    pass
--- tests
from typing import get_type_hints
assert repeat("ab", 3) == "ababab", "repeat('ab', 3) → 'ababab'"
assert repeat("x", 0) == "", "0 повторов → пустая строка"
h = get_type_hints(repeat)
assert h.get("text") is str, "text аннотирован как str"
assert h.get("times") is int, "times аннотирован как int"
assert h.get("return") is str, "Результат аннотирован как str"
--- solution
def repeat(text: str, times: int) -> str:
    return text * times
--- hint
Шаблон: `def имя(параметр: тип) -> тип:`.
```

```exercise
# Найти или None
Напиши `find_id(users, name)`: `users` — словарь «id → имя». Функция возвращает id пользователя с таким именем без учёта регистра или `None`. Аннотации: `users` — `dict[int, str]`, `name` — `str`, результат — `int | None`.
--- starter
def find_id(users, name):
    pass
--- tests
from typing import get_type_hints
db = {1: "Ali", 2: "Vera", 7: "bob"}
assert find_id(db, "vera") == 2, "Регистр не важен"
assert find_id(db, "BOB") == 7, "find_id(db, 'BOB') → 7"
assert find_id(db, "Zed") is None, "Нет такого имени → None"
assert find_id({}, "Ali") is None, "Пустой словарь → None"
assert find_id({0: "a"}, "A") == 0, "id может быть равен 0"
h = get_type_hints(find_id)
assert h.get("users") == dict[int, str], "users: dict[int, str]"
assert h.get("name") is str, "name: str"
assert h.get("return") == (int | None), "Результат: int | None"
--- solution
def find_id(users: dict[int, str], name: str) -> int | None:
    for user_id, user_name in users.items():
        if user_name.lower() == name.lower():
            return user_id
    return None
--- hint
Пройди по `users.items()` и сравнивай имена через `.lower()`.
```

```exercise
# Конвейер обработки
Напиши `pipeline(value, steps)`: `steps` — список функций «число → число», их нужно применить к `value` по порядку и вернуть итог. Аннотации: `value` — `int`, `steps` — `list[Callable[[int], int]]`, результат — `int`.
--- starter
from collections.abc import Callable

def pipeline(value, steps):
    return value
--- tests
from typing import get_type_hints, get_args, get_origin
import collections.abc
assert pipeline(3, [lambda x: x + 1, lambda x: x * 10]) == 40, "Сначала +1, потом *10"
assert pipeline(3, [lambda x: x * 10, lambda x: x + 1]) == 31, "Порядок шагов важен"
assert pipeline(5, []) == 5, "Без шагов значение не меняется"
h = get_type_hints(pipeline)
assert h.get("value") is int and h.get("return") is int, "value и результат — int"
steps_hint = h.get("steps")
assert get_origin(steps_hint) is list, "steps — это list[...]"
inner = get_args(steps_hint)[0]
assert get_origin(inner) is collections.abc.Callable and get_args(inner) == ([int], int), "Внутри списка Callable[[int], int]"
--- solution
from collections.abc import Callable

def pipeline(value: int, steps: list[Callable[[int], int]]) -> int:
    for step in steps:
        value = step(value)
    return value
--- hint
В цикле перезаписывай `value = step(value)`. Тип: `list[Callable[[int], int]]`.
```

```exercise
# Склад магазина
Опиши `TypedDict` по имени `Product` с ключами `name` (str), `price` (float) и `qty` (int). Затем напиши `stock_value(products)`, возвращающую общую стоимость склада (`price * qty` по всем товарам). Аннотации: `list[Product]` и `float`.
--- starter
from typing import TypedDict

def stock_value(products):
    pass
--- tests
from typing import get_type_hints
assert Product.__annotations__.keys() == {"name", "price", "qty"}, "У Product ключи name, price, qty"
ph = get_type_hints(Product)
assert ph == {"name": str, "price": float, "qty": int}, "Типы: str, float, int"
assert hasattr(Product, "__required_keys__"), "Product должен быть TypedDict"
items = [{"name": "чай", "price": 2.5, "qty": 4}, {"name": "кофе", "price": 7.0, "qty": 2}]
assert stock_value(items) == 24.0, "2.5*4 + 7*2 = 24"
assert stock_value([]) == 0, "Пустой склад → 0"
assert stock_value([{"name": "a", "price": 3.0, "qty": 0}]) == 0, "Нулевое количество ничего не стоит"
h = get_type_hints(stock_value)
assert h.get("products") == list[Product], "products: list[Product]"
assert h.get("return") is float, "Результат: float"
--- solution
from typing import TypedDict

class Product(TypedDict):
    name: str
    price: float
    qty: int

def stock_value(products: list[Product]) -> float:
    return sum(p["price"] * p["qty"] for p in products)
--- hint
`class Product(TypedDict):` и три строки вида `name: str`. Сумму удобно посчитать через `sum` и генератор.
```

```exercise bug
# Найди баг: подписи не врут
Подписи типов обещают: `last_item` возвращает последний элемент или `None` для пустого списка, а `average` — среднее как `float` (для пустого списка `0.0`). Сейчас `last_item([])` падает, а `average([1, 2])` возвращает не `1.5`. Исправь код, не меняя аннотаций.
--- starter
def last_item(items: list[int]) -> int | None:
    return items[-1]

def average(nums: list[int]) -> float:
    return sum(nums) // len(nums)
--- tests
assert last_item([4, 5, 6]) == 6, "Последний элемент"
assert last_item([0]) == 0, "Ноль — это тоже элемент, не None"
assert last_item([]) is None, "Пустой список → None"
assert average([1, 2]) == 1.5, "average([1, 2]) → 1.5"
assert average([4, 6]) == 5.0 and isinstance(average([4, 6]), float), "Результат — float"
assert average([]) == 0.0, "Пустой список → 0.0"
--- solution
def last_item(items: list[int]) -> int | None:
    if not items:
        return None
    return items[-1]

def average(nums: list[int]) -> float:
    if not nums:
        return 0.0
    return sum(nums) / len(nums)
--- hint
Пустой список надо проверить заранее. А `//` — целочисленное деление, нужно обычное.
```
