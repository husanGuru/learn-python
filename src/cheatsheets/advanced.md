---
title: Шпаргалка по продвинутому Python
---

## Генераторы коллекций

```python
nums = [1, 2, 3, 4, 5, 6]
print([n * n for n in nums if n % 2 == 0])
print({n: n % 3 for n in nums})
print(sum(n for n in nums))      # выражение-генератор: ничего не хранит в памяти
```

- Шаблон: `[что_делаем for x in источник if условие]`. Фильтр `if` стоит в конце.
- `{k: v ...}` строит словарь, `{x ...}` множество, `(x ...)` в круглых скобках даёт ленивый генератор.
- Если запись не помещается в одну читаемую строку, лучше обычный цикл.

## Распаковка и звёздочки

```python
first, *middle, last = [1, 2, 3, 4, 5]
print(first, middle, last)

def total(a, b, c):
    return a + b + c

print(total(*[1, 2, 3]), {**{"a": 1}, "b": 2})
```

- `*rest` в присваивании собирает «всё остальное» в список, звёздочка может быть только одна.
- `*` в вызове раскрывает последовательность в аргументы, `**` раскрывает словарь в именованные.
- `a, b = b, a` меняет значения без временной переменной.

## Итераторы и генераторы

```python
def countdown(n):
    while n > 0:
        yield n
        n -= 1

gen = countdown(3)
print(next(gen), list(gen), list(gen))
```

- Итератор умеет `__next__` и по окончании бросает `StopIteration`. `for` вызывает `iter()` сам.
- Итератор одноразовый: второй проход по исчерпанному даёт пусто.
- Функция с `yield` возвращает генератор, тело выполняется порциями на каждый `next`.
- `yield from другой_итератор` отдаёт все его значения. Генераторы можно соединять в конвейеры.

## itertools

```python
from itertools import islice, count, chain, accumulate, combinations, groupby

print(list(islice(count(10, 5), 3)))
print(list(chain("ab", [1, 2])), list(accumulate([1, 2, 3, 4])))
print(list(combinations("abc", 2)))
print([(k, len(list(g))) for k, g in groupby("aaabbc")])
```

- `islice` берёт срез у любого итератора, в том числе бесконечного (`count`, `cycle`, `repeat`).
- `groupby` объединяет только **соседние** одинаковые ключи, поэтому данные сначала сортируют.
- `product`, `permutations`, `combinations` перебирают варианты ленивым способом.

## Функции как объекты и замыкания

```python
def make_counter():
    count = 0
    def step():
        nonlocal count
        count += 1
        return count
    return step

c = make_counter()
print(c(), c(), [f() for f in [lambda i=i: i for i in range(3)]])
```

- Имя без скобок (`f`) это сама функция, со скобками (`f()`) её вызов. Функцию можно хранить в списке и передавать.
- Замыкание запоминает **переменную** внешней функции, а не её значение. Изменять её изнутри можно только через `nonlocal`.
- Ловушка позднего связывания: лямбды в цикле видят последнее `i`. Лечится аргументом по умолчанию `i=i`.

## Декораторы и functools

```python
from functools import wraps, lru_cache, partial

def shout(func):
    @wraps(func)
    def wrapper(*args, **kwargs):
        return func(*args, **kwargs).upper()
    return wrapper

@shout
def hi(name):
    return f"привет, {name}"

@lru_cache(maxsize=None)
def fib(n):
    return n if n < 2 else fib(n - 1) + fib(n - 2)

print(hi("аня"), hi.__name__, fib(50), partial(int, base=2)("101"))
```

- `@dec` над функцией равно `f = dec(f)`. Обёртке нужны `*args, **kwargs`, чтобы принимать любые аргументы.
- `@wraps(func)` сохраняет имя и документацию оригинала.
- `lru_cache` запоминает результаты по аргументам, аргументы должны быть хешируемыми.
- Декоратору с параметрами нужен ещё один уровень: `@retry(3)` это фабрика декораторов.

## Классы и наследование

```python
class Animal:
    def __init__(self, name):
        self.name = name

    def speak(self):
        return "..."

class Dog(Animal):
    def speak(self):
        return super().speak() + " Гав!"

print(Dog("Рекс").speak(), isinstance(Dog("a"), Animal))
```

- `self` это сам объект, атрибут класса общий для всех экземпляров, атрибут `self.x` свой у каждого.
- `super()` вызывает метод родителя, не забывай про `super().__init__(...)`.
- `isinstance(obj, Class)` учитывает наследников, `type(obj) is Class` нет.
- Не наследуйся только ради повторного использования кода: часто достаточно композиции (объект внутри объекта).

## Магические методы и свойства

```python
class Money:
    def __init__(self, amount):
        self._amount = amount

    @property
    def amount(self):
        return self._amount

    @amount.setter
    def amount(self, value):
        if value < 0:
            raise ValueError("отрицательная сумма")
        self._amount = value

    def __repr__(self):
        return f"Money({self._amount})"

    def __add__(self, other):
        return Money(self._amount + other._amount)

    def __eq__(self, other):
        return self._amount == other._amount

print(Money(5) + Money(7), Money(1) == Money(1))
```

- `__repr__` для разработчика (его видно в списках и отладке), `__str__` для людей.
- Если определил `__eq__`, то по умолчанию объект перестаёт быть хешируемым.
- `__len__`, `__getitem__`, `__iter__`, `__contains__` превращают класс в контейнер.
- `_x` значит «внутреннее», `__x` переименовывается внутри класса. `@property` даёт проверки без смены интерфейса.

## dataclasses

```python
from dataclasses import dataclass, field

@dataclass(frozen=True, order=True)
class Task:
    priority: int
    title: str = "без названия"
    tags: tuple = ()

print(Task(2, "b"), Task(1) < Task(2))
```

- Декоратор сам пишет `__init__`, `__repr__` и `__eq__` по аннотациям полей.
- Изменяемые значения по умолчанию только через `field(default_factory=list)`.
- `frozen=True` запрещает менять поля, `order=True` добавляет сравнения.
- `__post_init__` выполняется после `__init__`, в нём удобно проверять данные.

## ABC и протоколы

```python
from abc import ABC, abstractmethod
from typing import Protocol

class Shape(ABC):
    @abstractmethod
    def area(self): ...

class Square(Shape):
    def __init__(self, side):
        self.side = side

    def area(self):
        return self.side ** 2

class HasArea(Protocol):
    def area(self): ...

print(Square(3).area())
```

- Объект ABC с нереализованным `@abstractmethod` создать нельзя: будет `TypeError`.
- `Protocol` описывает форму объекта (какие методы нужны), наследоваться от него не надо.
- `@runtime_checkable` включает `isinstance`, но проверяются только имена методов.
- Утиная типизация: если объект умеет нужное, его класс неважен.

## Ссылки и изменяемость

```python
a = [[0] * 2] * 2
a[0][0] = 1
b = [[0] * 2 for _ in range(2)]
b[0][0] = 1
print(a, b)

def add(x, items=None):
    items = [] if items is None else items
    return items + [x]

print(add(1), add(2))
```

- Переменная это ярлык на объект. `b = a` не копирует, а клеит второй ярлык.
- `==` сравнивает значения, `is` проверяет тот же объект (`is` нужен для `None`).
- `copy()` и срез делают поверхностную копию, вложенные объекты общие, для полной нужен `copy.deepcopy`.
- Значение по умолчанию создаётся один раз при объявлении функции, поэтому `[]` и `{}` туда не ставят.
- `+=` у списка меняет его на месте, у строки и числа создаёт новый объект.

## with и contextlib

```python
from contextlib import contextmanager, suppress

@contextmanager
def section(title):
    print("вход", title)
    try:
        yield title
    finally:
        print("выход", title)

with section("A"), suppress(KeyError):
    {}["нет"]
```

- `__enter__` выполняется на входе, а `__exit__(тип, значение, traceback)` всегда на выходе, даже при ошибке.
- Если `__exit__` вернул `True`, исключение подавляется. По умолчанию оно летит дальше.
- В `@contextmanager` всё до `yield` это вход, а после него выход. Выход оборачивай в `try / finally`.
- `with a, b:` выходит из менеджеров в обратном порядке.

## Аннотации типов

```python
from collections.abc import Callable
from typing import TypedDict

class User(TypedDict):
    name: str
    age: int

def apply(func: Callable[[int], int], x: int) -> int | None:
    return func(x)

print(apply(lambda n: n + 1, 1), apply.__annotations__["x"])
```

- Python аннотации **не проверяет**: их читают редактор и анализаторы вроде mypy или Pyright.
- Записи: `list[int]`, `dict[str, float]`, `tuple[int, ...]`, `X | None`, `Callable[[args], result]`.
- `TypedDict` описывает словарь с известными ключами, во время работы это обычный `dict`.
- Начинай с параметров и результатов функций, локальные переменные обычно аннотировать не нужно.

## collections

```python
from collections import Counter, defaultdict, deque

print(Counter("abracadabra").most_common(2))
groups = defaultdict(list)
for word in ["ant", "bee", "ape"]:
    groups[word[0]].append(word)
print(dict(groups), list(deque([1, 2, 3], maxlen=2)))
```

- `Counter`: считает повторы, отсутствующий ключ даёт `0`, счётчики можно складывать и вычитать.
- `defaultdict(list)`: фабрика без аргументов создаёт значение для нового ключа. Даже чтение ключа его создаёт.
- `deque`: быстрые операции с обоих концов (`appendleft`, `popleft`), `maxlen` хранит только последние N.
- `namedtuple`: неизменяемый кортеж с именами полей.

## Регулярные выражения

```python
import re

text = "Заказ 05.03.2026 на 1500 сумов"
print(re.findall(r"\d+", text))
m = re.search(r"(?P<d>\d{2})\.(?P<m>\d{2})\.(?P<y>\d{4})", text)
print(m["y"], re.sub(r"\s+", " ", "а    б"))
```

- Шаблон пиши в сыром виде: `r"\d+"`. Точку экранируй: `\.`.
- `search` ищет где угодно, `match` только с начала, `fullmatch` требует совпадения всей строки. Без совпадения возвращается `None`.
- Если в шаблоне есть группы, `findall` возвращает только их содержимое.
- Квантификаторы жадные, `.+?` делает их ленивыми. `\b` задаёт границу слова.

## Дата и время

```python
from datetime import date, datetime, timedelta, timezone

d = date(2026, 3, 15)
print(d + timedelta(days=30), (date(2027, 1, 1) - d).days)
print(datetime.strptime("05.03.2026", "%d.%m.%Y").strftime("%Y-%m-%d"))
print(datetime(2026, 6, 1, 15, tzinfo=timezone(timedelta(hours=5))).astimezone(timezone.utc))
```

- Разность дат это `timedelta`, число дней лежит в `.days`. У `timedelta` нет месяцев и лет.
- `strftime` превращает дату в строку, `strptime` разбирает строку по шаблону (`%d %m %Y %H %M`).
- Храни и сравнивай объекты дат, а не строки, форматируй только на выводе.
- Время с часовым поясом называют «осведомлённым». На сервере храни UTC, а в местный пояс переводи при показе.

## JSON и CSV

```python
import csv, io, json

print(json.dumps({"имя": "Аня", "ok": None}, ensure_ascii=False))
print(json.loads('{"a": [1, 2], "b": true}'))
rows = csv.DictReader(io.StringIO("name,qty\nчай,3\n"))
print([(r["name"], int(r["qty"])) for r in rows])
```

- `dumps` и `loads` работают со строками, `dump` и `load` с файлами. `indent=2` и `ensure_ascii=False` делают вывод читаемым.
- JSON: `None` это `null`, кортеж становится списком, ключи только строки, нужны двойные кавычки.
- Ячейки CSV всегда строки, числа преобразуй сам. Запятые внутри ячеек обрабатывает модуль `csv`.
- Файлы CSV открывай с `newline="", encoding="utf-8"`. У Excel разделитель часто `;` (`delimiter=";"`).

## Потоки, процессы, asyncio

```python
async def fetch(x):
    return x * 2

async def main():
    return await fetch(21)

coro = main()
try:
    coro.send(None)
except StopIteration as e:
    print(e.value)
```

- I/O-bound (ждём сеть и диск): потоки или `asyncio`. CPU-bound: процессы (`ProcessPoolExecutor`).
- GIL пускает в интерпретатор один поток за раз, но при ожидании ввода-вывода отпускает его.
- Потоки делят память, поэтому возможна гонка данных. Защищают общие изменения замком (`with lock:`).
- Вызов `async def` только создаёт корутину, выполняет её `await` или цикл событий (`asyncio.run`).
- Забытый `await` даёт корутину вместо результата. Блокирующий `time.sleep` внутри корутины замораживает весь цикл.
- `asyncio.gather(...)` запускает корутины конкурентно и возвращает результаты в порядке аргументов.

## Тестирование (pytest)

```python
def is_even(n):
    return n % 2 == 0

def test_even():
    assert is_even(4)

def test_odd():
    assert not is_even(3), "3 нечётное"

for t in (test_even, test_odd):
    t()
print("тесты прошли")
```

- Файлы `test_*.py`, функции `test_*`. Запуск командой `pytest`, упавшие тесты не мешают остальным.
- Шаги теста: подготовил, сделал, проверил.
- `@pytest.fixture` готовит данные (каждому тесту свежие), `@pytest.mark.parametrize` прогоняет таблицу случаев.
- `with pytest.raises(ValueError):` проверяет, что ошибка возникла. Дроби сравнивай через `pytest.approx`.
- Тестируй границы (пусто, ноль, порог), ошибочный ввод и каждый найденный баг.

## Логирование

```python
import logging, sys

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s",
                    stream=sys.stdout, force=True)
log = logging.getLogger("shop")
log.debug("не видно")
log.warning("осталось %d шт.", 3)
```

- Уровни: `DEBUG` 10, `INFO` 20, `WARNING` 30, `ERROR` 40, `CRITICAL` 50. По умолчанию показывается от `WARNING`.
- В модуле заводят `logger = logging.getLogger(__name__)`, `basicConfig` вызывают один раз в точке входа.
- Логгер сначала сверяет уровень сообщения со своим, потом обработчики со своими, форматтер собирает строку.
- Аргументы передавай отдельно (`"%s", x`), а не через f-строку. `logger.exception` в `except` добавляет traceback.
- Не пиши в логи пароли, токены и номера карт.

## Отладка

```python
price, qty = "100", 3
print(f"{price=} {qty=}")
assert isinstance(price, str), "ожидали строку"
```

- Traceback читай снизу вверх: тип ошибки, строка, потом цепочка вызовов.
- `f"{x=}"` печатает имя и `repr` значения. `assert` останавливает программу там, где предположение нарушено (с `-O` он отключается).
- `breakpoint()` открывает `pdb`: `p x` значение, `n` следующая строка, `s` войти в функцию, `c` продолжить.
- Деление пополам: проверь середину конвейера (или истории изменений) и отбрось ненужную половину.
- Порядок: воспроизвести, прочитать ошибку, гипотеза, исправить причину, добавить тест.

## Пакеты, venv, pip, uv

```python
import tomllib

cfg = tomllib.loads('[project]\nname = "shop"\ndependencies = ["rich"]')
print(cfg["project"]["name"], tuple(int(p) for p in "1.10.0".split(".")) > (1, 9, 0))
```

- Пакет это папка с модулями (обычно с `__init__.py`). `if __name__ == "__main__":` отделяет запуск от импорта.
- `python -m venv .venv`, затем `source .venv/bin/activate`, и у проекта свои библиотеки. `.venv` в git не коммитят.
- `pip install пакет`, `pip freeze > requirements.txt`, `pip install -r requirements.txt`.
- Версии сравнивай как кортежи чисел, а не строки: `"1.10" < "1.9"` как строки.
- `pyproject.toml` описывает проект и зависимости. `uv add`, `uv run`, `uv sync` ведут окружение и `uv.lock` (его коммитят).
