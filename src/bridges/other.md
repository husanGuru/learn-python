---
title: Python для тех, кто знает Java, C#, Go, PHP или C++
---
## overview

Программировать вы уже умеете — в Python придётся перестроить несколько привычек.

**Типизация.** Она динамическая, но строгая: `"1" + 1` — ошибка, неявных приведений нет. Типы проверяются в момент выполнения. Аннотации (`x: int`) в рантайме ничего не проверяют — ими пользуются редактор и `mypy`.

**Отступы вместо скобок.** Блок задаётся отступом в 4 пробела, после `if`, `for`, `def` ставится `:`. Точек с запятой нет.

**Всё — объект.** Числа, функции, классы и модули тоже объекты. Переменная — это имя-ярлык на объект, а не ящик со значением. `b = a` копирует ссылку; изменяемые объекты (`list`, `dict`, `set`) видны через оба имени, неизменяемые (`int`, `str`, `tuple`) заменяются целиком.

**ООП без церемоний.** Нет перегрузки методов (последнее `def` с тем же именем побеждает; есть значения по умолчанию и `*args`). Нет `private`: `_name` — соглашение «не трогай», `__name` — лишь искажение имени. Интерфейсы заменяет duck typing: нужен метод `read()` — подойдёт любой объект с ним; для явных контрактов есть `Protocol`, структурный, как интерфейсы в Go.

**Ошибки** — исключения (`try/except/finally`), как в Java и C#, но без checked exceptions; вместо `if err != nil` из Go пишут `try`.

**Своё.** Генераторы (`yield`), декораторы, менеджеры контекста (`with`).

**Окружение.** Зависимости ставят в виртуальное окружение (`venv`, `uv`) через `pip`/`uv`; манифест — `pyproject.toml`.

**Параллелизм.** GIL не даёт потокам CPU-кода работать одновременно: потоки годятся для ввода-вывода, процессы — для вычислений, `asyncio` — для массы сетевых ожиданий (аналог `Task`/горутин, но кооперативный).

| Java / C# / Go | Python |
|---|---|
| `int`, `long`, `BigInteger` | `int` — любой размер |
| `ArrayList` / `List<T>` / slice | `list` |
| `HashMap` / `Dictionary` / `map` | `dict` (с сохранением порядка) |
| `HashSet` / `HashSet<T>` | `set` |
| `record` / struct | `@dataclass`, `tuple`, `NamedTuple` |
| `equals`/`hashCode` / `Equals` | `__eq__`/`__hash__` |
| `toString` / `ToString` | `__str__`, `__repr__` |
| `null` / `nil` | `None` |
| `==` на ссылках / `ReferenceEquals` | `is` |
| `interface` | `Protocol`, duck typing |
| getter/setter | `@property` |
| аннотации / атрибуты | декораторы |
| try-with-resources / `using` / `defer` | `with` |
| `Iterator` / `IEnumerable` + `yield` | итератор, генератор |
| Stream / LINQ | генераторные выражения, comprehensions |
| Maven, NuGet, `go mod`, Composer | `pip`, `uv`, `pyproject.toml` |
| JUnit / NUnit / `testing` | `pytest` |
| `Thread` / goroutine / `Task` | `threading` / `asyncio` |

## basics/variables

В Java, C# и Go переменная — типизированная ячейка, а здесь это имя, привязанное к объекту; тип есть у значения, а не у имени. Объявления и `var`/`:=` не нужны: первое присваивание создаёт имя. Константы только по соглашению (`MAX_SIZE`).

```python
x = 10
x = "теперь строка"   # ошибки нет
a = [1]
b = a                 # b — второй ярлык на тот же список
b.append(2)
print(a)              # [1, 2]
```

Ловушка: `b = a` не копирует изменяемый объект. Копия — `a.copy()` или `list(a)`.

## basics/numbers

`int` не переполняется: `2**100` работает без `BigInteger`. Зато `/` всегда даёт `float` (в Java `7 / 2 == 3`, здесь `3.5`); целочисленное деление — `//`, степень — `**`, `++` нет (`x += 1`). Деление округляет вниз, а не к нулю: `-7 // 2 == -4`, и `%` у отрицательных чисел даёт неотрицательный остаток при положительном делителе.

```python
print(7 / 2, 7 // 2, -7 // 2, -7 % 3)
print(2 ** 100)
print(0.1 + 0.2)   # как и везде, double
```

Ловушка: для денег используйте `decimal.Decimal`, как `BigDecimal` в Java.

## basics/strings

`str` неизменяема, как в Java, C# и Go, и это Unicode (не байты, как в C/Go `[]byte`). Одиночного `char` нет — символ это строка длины 1. Кавычки `'...'` и `"..."` равнозначны, `"""..."""` — многострочная. Индексация отрицательными числами: `s[-1]` — последний символ.

```python
s = "привет"
print(s[0], s[-1], len(s))
# s[0] = "П"  -> TypeError: строки не изменить
print("П" + s[1:])
```

Ловушка: склейка в цикле `s += ...` допустима для небольших объёмов, но для больших собирают список и делают `"".join(parts)` (аналог `StringBuilder`).

## basics/type-conversion

Неявных приведений нет: `"5" + 1` падает с `TypeError`, в отличие от PHP и JavaScript. Приводят явно функциями-конструкторами `int()`, `float()`, `str()`, `bool()`. Каста в стиле `(int) x` нет, а `int("abc")` бросает `ValueError`, а не возвращает 0 как PHP.

```python
print(int("42") + 1)
print(str(3.5) + "!")
try:
    int("abc")
except ValueError as e:
    print("ошибка:", e)
```

Ловушка: `int(3.9)` отбрасывает дробную часть (даёт 3), а не округляет; для округления есть `round()`.

## basics/booleans

`bool` — подкласс `int` (`True == 1`). Операторы `and`, `or`, `not` — словами, а не `&&`/`||`/`!`. Важное отличие: условие принимает любой объект, а не только `bool`. «Ложны» `0`, `""`, `[]`, `{}`, `None`; в PHP похоже, в Java/C#/Go такого нет. Ещё `and`/`or` возвращают один из операндов, а не `bool`.

```python
name = ""
print(name or "аноним")   # аноним
print(bool([]), bool([0]))
print(1 < 5 < 10)         # цепочка сравнений
```

Ловушка: `if x:` не отличает `0` от `None`. Когда это важно, пишите `if x is None`.

## basics/if-else

Скобки вокруг условия не нужны, фигурные скобки заменены двоеточием и отступом, `else if` пишется `elif`. Тернарный оператор — `a if cond else b` (порядок необычный, `?:` нет). Нет `switch` с `break`: для множества веток см. `match`.

```python
n = 15
kind = "чёт" if n % 2 == 0 else "нечёт"
if n < 10:
    print("мало")
elif n < 20:
    print("средне", kind)
else:
    print("много")
```

Ловушка: неверный отступ — это уже другая логика или `IndentationError`. Не смешивайте табы и пробелы.

## basics/match

`match` выглядит как `switch`, но сильнее: сопоставляет с **шаблонами** (как `switch` patterns в Java 21/C# 8 или деструктуризация). Fall-through нет, `break` не нужен. `_` — ветка по умолчанию. Имя без точки в `case` — это не сравнение с константой, а привязка: оно захватит любое значение.

```python
def show(cmd):
    match cmd:
        case ["go", direction]:
            return f"идём {direction}"
        case "quit" | "exit":
            return "выход"
        case _:
            return "?"

print(show(["go", "north"]), show("exit"))
```

Ловушка: `case RED:` захватит всё и затенит переменную; для констант используйте `Color.RED`.

## basics/for-range

В Python только `for ... in` по итерируемому объекту, цикла `for(i=0;i<n;i++)` нет. Счётчик получают от `range(n)`, а индекс вместе с элементом — от `enumerate` (вместо `for (int i...) list.get(i)`). Выражения `i++` тоже нет. У цикла бывает `else`, срабатывающий, если не было `break`.

```python
names = ["Аня", "Борис"]
for i, name in enumerate(names):
    print(i, name)
for i in range(3, 0, -1):   # 3, 2, 1
    print(i, end=" ")
```

Ловушка: `range(1, 5)` не включает 5, как и срезы. Не меняйте список, по которому идёте.

## basics/break-continue

`break` и `continue` как в C/Java/Go, но **меток нет**: выйти сразу из двух циклов через `break outer` нельзя. Обычно выносят циклы в функцию и делают `return`, либо используют флаг. Необычная особенность — `else` у цикла: он выполняется, если цикл завершился без `break`.

```python
for n in range(2, 10):
    for d in range(2, n):
        if n % d == 0:
            break
    else:
        print(n, "простое")
```

Ловушка: `else` после `for` читают как «иначе», а это «если не было break» — аналога в Java/C#/Go нет.

## basics/lists

`list` — это `ArrayList`/`List<T>`/slice, но гетерогенный: в одном списке могут лежать числа и строки. Литерал `[1, 2, 3]`, обращение `a[i]`, отрицательные индексы с конца. Нет `new`, длина — `len(a)`, а не `a.length`.

```python
a = [3, 1, 2]
a.append(5)
a.sort()                 # меняет на месте, возвращает None
print(a, len(a), a[-1])
print(sorted(a, reverse=True))  # новый список
```

Ловушка: `a = a.sort()` затирает список значением `None`. И `[[0]*3]*3` создаёт три ссылки на **один** вложенный список.

## basics/slicing

Вместо `subList` (Java), `Skip().Take()` (C#) и `a[1:3]` (Go) в Python срез — `a[start:stop:step]`, правая граница не включается; выход за пределы не бросает ошибку. Срез строки или списка — **новая копия**, а не окно над данными (как slice в Go).

```python
a = [10, 20, 30, 40, 50]
print(a[1:3], a[:2], a[-2:], a[::-1])
b = a[:]       # копия
b[0] = 0
print(a[0])    # 10
```

Ловушка: у Go-слайсов общий массив, у Python-срезов — нет. Зато `a[i]` за пределами падает с `IndexError`.

## basics/tuples

Кортеж — неизменяемая последовательность, нечто среднее между `record`/struct и массивом без имён полей. Удобен как «несколько значений сразу»: вместо out-параметров или `(T, error)` в Go функция просто возвращает кортеж. Для одного элемента нужна запятая: `(1,)`.

```python
def min_max(xs):
    return min(xs), max(xs)

lo, hi = min_max([3, 1, 4])
print(lo, hi)
point = (1, 2)
# point[0] = 5  -> TypeError
```

Ловушка: кортеж с изменяемым элементом остаётся «изменяемым внутри». Когда нужны имена полей, берите `NamedTuple` или `dataclass`.

## basics/dicts

`dict` — это `HashMap`/`Dictionary`/`map`, только он встроен в язык и **помнит порядок вставки**. Обращение `d[key]` к отсутствующему ключу бросает `KeyError` (в Java `get` вернул бы `null`); безопасный вариант — `d.get(key, default)`. Ключом может быть любой хешируемый (неизменяемый) объект: строка, число, кортеж, но не список.

```python
ages = {"аня": 30}
ages["борис"] = 25
print(ages.get("вера", 0))
for name, age in ages.items():
    print(name, age)
```

Ловушка: `if key in d` проверяет ключи, а не значения. Изменять словарь во время обхода нельзя.

## basics/sets

`set` — это `HashSet`, но с настоящими операциями над множествами в виде операторов: `|` объединение, `&` пересечение, `-` разность. Элементы должны быть хешируемыми. Литерал `{1, 2}`, а пустое множество — `set()`, потому что `{}` — пустой словарь.

```python
a, b = {1, 2, 3}, {2, 3, 4}
print(a & b, a | b, a - b)
print(len({1, 1, 2}))     # дубликаты уходят
print(type({}), type(set()))
```

Ловушка: порядок элементов не гарантирован, на него нельзя полагаться (в отличие от `dict`).

## basics/functions

Функции — обычные значения, а не методы внутри класса: класс для «точки входа» (`public static void main`) не нужен. Типы параметров и результата необязательны. Если нет `return`, функция возвращает `None`. Несколько результатов — кортежем. Перегрузки нет: второе `def` с тем же именем заменит первое.

```python
def greet(name, greeting="Привет"):
    return f"{greeting}, {name}!"

print(greet("Аня"))
print(greet(greeting="Хай", name="Борис"))
```

Ловушка: значение по умолчанию вычисляется один раз; изменяемое (`def f(x=[])`) будет общим между вызовами. Используйте `None` и создавайте внутри.

## basics/args

Вместо перегрузки и `params`/varargs — `*args` (кортеж позиционных) и `**kwargs` (словарь именованных). Именованные аргументы — часть языка (как в C# и PHP 8, а в Java и Go их нет). `/` и `*` в сигнатуре задают, какие параметры только позиционные или только именованные.

```python
def log(level, *parts, sep=" ", **extra):
    print(level, sep.join(parts), extra)

log("INFO", "a", "b", user="аня")
nums = [1, 2, 3]
print(*nums)   # распаковка в аргументы, как spread
```

Ловушка: передача изменяемого значения — это передача ссылки по значению. Функция, меняющая список, меняет и ваш список.

## basics/scope

Блоков видимости нет: переменные из `if`, `for` и `try` живут до конца функции (в Java/C#/Go они остаются внутри `{}`). Области — функция, модуль, класс (правило LEGB). Присваивание внутри функции создаёт **локальное** имя; для записи в глобальное нужно `global`, во внешнюю функцию — `nonlocal`.

```python
total = 0
def add(n):
    global total
    total += n

add(5)
for i in range(3):
    pass
print(total, i)   # i жив после цикла
```

Ловушка: `total += n` без `global` даёт `UnboundLocalError`.

## basics/lambda

Аналог лямбд Java/C#/Go, но однострочный: только **одно выражение**, без `return` и без блоков. Для всего сложного — обычная `def`. Часто применяется как ключ сортировки: `sorted(items, key=lambda x: x.age)` — как `Comparator.comparing`.

```java
list.sort(Comparator.comparing(p -> p.age));
```

```python
people = [("Аня", 30), ("Борис", 25)]
people.sort(key=lambda p: p[1])
print(people)
```

Ловушка: лямбды в цикле захватывают **переменную**, а не значение: все увидят последнее `i` (см. замыкания).

## basics/exceptions

Исключения знакомы по Java/C#, но нет checked exceptions: ни `throws`, ни обязательной обработки. В Go ошибку возвращают значением, здесь она «всплывает» вверх по стеку, пока кто-то не поймает. Все исключения наследуют `Exception`; трассировка печатается автоматически, если ничего не поймано.

```python
def parse(s):
    return int(s)

try:
    parse("x")
except ValueError:
    print("не число")
```

Ловушка: исключения в Python — обычный поток управления (`StopIteration`, `KeyError`), поэтому принцип EAFP («проще попросить прощения») в ходу чаще, чем проверки заранее.

## basics/try-except

`catch` называется `except`, `finally` тот же, а ещё есть `else` — выполняется, если исключения не было. Несколько типов — `except (A, B)`. Порядок важен: сначала частные типы, потом общие. Голый `except:` ловит всё, включая `KeyboardInterrupt`; лучше `except Exception`.

```python
try:
    value = int("12")
except ValueError:
    print("плохо")
else:
    print("ок", value)
finally:
    print("всегда")
```

Ловушка: «проглатывание» `except Exception: pass` скрывает баги. Если не умеете обработать, пропускайте дальше.

## basics/raise

`raise` — это `throw`, а `raise ValueError("...")` не требует `new`. Свои исключения — просто класс-наследник `Exception`. Внутри `except` пустой `raise` пробрасывает то же исключение; `raise X from e` задаёт причину (как `cause` в Java).

```python
class NegativeError(Exception):
    pass

def sqrt(x):
    if x < 0:
        raise NegativeError(f"x={x}")
    return x ** 0.5

try:
    sqrt(-1)
except NegativeError as e:
    print("ошибка:", e)
```

Ловушка: не используйте коды возврата `-1`/`None` как «ошибку» — для этого есть исключения.

## basics/imports

Здесь `import` подключает **модуль** (файл `.py`), а не класс, как `import java.util.List` или `using`. Модуль — это объект, имена берутся через точку: `math.sqrt`. `from m import x` приносит имя напрямую. Никакого `public`: экспортируется всё, что не начинается с `_`. Код модуля исполняется при первом импорте.

```python
import math
from collections import Counter

print(math.sqrt(16))
print(Counter("мама").most_common(1))
```

Ловушка: файл, названный как стандартный модуль (`random.py`, `json.py`), перекроет его. Избегайте `from x import *`.

## basics/files

Вместо `try-with-resources`/`using`/`defer` — оператор `with`: файл закроется сам, даже при исключении. Тексту нужна явная кодировка: `encoding="utf-8"`. Читать построчно можно прямо циклом `for line in f`. Для путей есть `pathlib.Path`, как `java.nio.file.Path`.

```java
try (var r = Files.newBufferedReader(p)) { ... }
```

```python
from pathlib import Path

p = Path("demo.txt")
p.write_text("привет\n", encoding="utf-8")
with open(p, encoding="utf-8") as f:
    for line in f:
        print(line.strip())
```

Ловушка: без `with` файл остаётся открытым до сборки мусора, и данные могут не дойти до диска.

## advanced/comprehensions

Это замена `stream().map().filter().collect()` (Java), LINQ (C#) и циклов с `append` (Go): `[f(x) for x in xs if cond]`. Есть варианты для `dict` и `set`. С круглыми скобками получится ленивое генераторное выражение. Читается слева направо: что собираем, откуда, при каком условии.

```java
names.stream().filter(n -> n.length() > 3).map(String::toUpperCase).toList();
```

```python
names = ["Аня", "Борис", "Вера"]
print([n.upper() for n in names if len(n) > 3])
print({n: len(n) for n in names})
```

Ловушка: вложенные comprehension с несколькими `for` быстро нечитаемы. Тогда лучше обычный цикл.

## advanced/unpacking

Деструктуризация, как в Go (`a, b := f()`) или в C# (`var (a, b) = t`). Работает с любой последовательностью, а не только с кортежами; `*rest` собирает остаток. Обмен без временной переменной: `a, b = b, a`. В вызовах `*xs` и `**d` разворачивают коллекцию в аргументы.

```python
first, *middle, last = [1, 2, 3, 4, 5]
print(first, middle, last)
a, b = 1, 2
a, b = b, a
print(a, b)
for k, v in {"x": 1}.items():
    print(k, v)
```

Ловушка: число имён слева должно совпасть с числом элементов (кроме `*`), иначе `ValueError`.

## advanced/iterators

Протокол как `Iterator`/`Iterable` в Java и `IEnumerator` в C#, но минималистичный: `__iter__` возвращает итератор, а `__next__` отдаёт значение или бросает `StopIteration`. Цикл `for` — это синтаксический сахар над ним (как for-each). Итератор одноразовый: после обхода он пуст.

```python
class Countdown:
    def __init__(self, n):
        self.n = n
    def __iter__(self):
        return self
    def __next__(self):
        if self.n == 0:
            raise StopIteration
        self.n -= 1
        return self.n + 1

print(list(Countdown(3)))
```

Ловушка: `map`, `filter`, `zip` возвращают ленивые итераторы; повторно по ним пройти нельзя.

## advanced/generators

Это `yield return` из C# и «горутина-генератор» из Go в одном флаконе: функция с `yield` возвращает итератор и выполняется кусками, сохраняя состояние между обращениями. В Java эквивалента нет, нужно писать класс `Iterator` или использовать `Stream.generate`. Удобны для больших или бесконечных потоков.

```python
def fib():
    a, b = 0, 1
    while True:
        yield a
        a, b = b, a + b

from itertools import islice
print(list(islice(fib(), 8)))
```

Ловушка: генератор одноразовый, а вызов функции с `yield` не выполняет тело, пока не начнётся итерация.

## advanced/first-class

Функции — обычные объекты: их можно присваивать, передавать и возвращать, как делегаты в C#, `Function<T,R>` в Java или функциональные значения в Go. Только отдельные типы-интерфейсы не нужны: подойдёт любой вызываемый объект (`callable`). `map`, `filter`, `sorted(key=...)` принимают функции напрямую.

```python
def apply(f, x):
    return f(x)

print(apply(len, "привет"))
print(apply(lambda n: n * 2, 21))
ops = {"up": str.upper, "low": str.lower}
print(ops["up"]("abc"))
```

Ловушка: `f` и `f()` — разные вещи: без скобок вы передаёте функцию, а со скобками вызываете.

## advanced/closures

Замыкания как лямбды в Java/C#/Go с одним отличием: захватывается **переменная**, а не значение, и разрешение происходит в момент вызова. В Java требуется «эффективно final», здесь такого нет, но для записи во внешнюю переменную нужен `nonlocal`.

```python
def counter():
    n = 0
    def inc():
        nonlocal n
        n += 1
        return n
    return inc

c = counter()
c(); c()
print(c())   # 3
fs = [lambda: i for i in range(3)]
print([f() for f in fs])   # [2, 2, 2]
```

Ловушка: замыкания в цикле. Фиксируйте значение через `lambda i=i: i`.

## advanced/decorators

Внешне похоже на аннотации Java и атрибуты C#, но суть другая: `@name` — это не метаданные, а обычный вызов функции, которая принимает функцию и возвращает новую. `@d def f` равносильно `f = d(f)`. Поэтому декоратор может обернуть вызов (логирование, кэш, повтор), как middleware или AOP.

```python
import functools

def logged(fn):
    @functools.wraps(fn)
    def wrapper(*args, **kwargs):
        print("вызов", fn.__name__)
        return fn(*args, **kwargs)
    return wrapper

@logged
def add(a, b):
    return a + b

print(add(2, 3))
```

Ловушка: забыли `functools.wraps` — потеряли имя и docstring функции.

## advanced/classes

Знакомая модель, но без ритуалов: поля создаются в `__init__` через `self` (явный первый параметр, аналог `this`, который нельзя опустить), нет объявления полей, нет `new` (класс вызывают как функцию), нет перегрузки конструкторов и `private`. Атрибуты класса и экземпляра — разные вещи.

```python
class Dog:
    species = "canis"        # общий атрибут класса

    def __init__(self, name):
        self.name = name     # поле экземпляра

    def speak(self):
        return f"{self.name}: гав"

print(Dog("Рекс").speak())
```

Ловушка: забыть `self` в методе даёт `TypeError`, а изменяемый атрибут класса делится между всеми экземплярами.

## advanced/inheritance

`class B(A)` вместо `extends`; `super().method()` вместо `super.method()`. Главное отличие: **множественное наследование** разрешено (в Java/C#/Go нет), порядок поиска задаёт MRO. Все методы «виртуальные», `@Override` и `final` не нужны. Абстрактные классы — через `abc.ABC` и `@abstractmethod`.

```python
class Animal:
    def speak(self):
        return "..."

class Cat(Animal):
    def speak(self):
        return "мяу, " + super().speak()

print(Cat().speak())
print([c.__name__ for c in Cat.__mro__])
```

Ловушка: `__init__` родителя не вызывается сам. Вызывайте `super().__init__(...)` явно.

## advanced/dunder

Двойные подчёркивания — «хуки» протоколов, вместо перегрузки операторов (C#, C++) и интерфейсов-методов (Java). `__str__` ↔ `toString`, `__eq__` + `__hash__` ↔ `equals` + `hashCode`, `__len__`, `__add__`, `__getitem__`, `__iter__`. Их вызывает не вы, а язык: `len(x)`, `a + b`, `x[i]`.

```python
class Point:
    def __init__(self, x, y):
        self.x, self.y = x, y
    def __eq__(self, o):
        return (self.x, self.y) == (o.x, o.y)
    def __hash__(self):
        return hash((self.x, self.y))
    def __repr__(self):
        return f"Point({self.x}, {self.y})"

print(Point(1, 2) == Point(1, 2), {Point(1, 2)})
```

Ловушка: определили `__eq__` без `__hash__` — объект перестаёт быть хешируемым.

## advanced/properties

Вместо пары `getX()/setX()` (Java), `{ get; set; }` (C#) и методов-аксессоров (Go) поле сначала просто публичное. Понадобилась логика — оборачиваете в `@property`, и клиентский код `obj.x` **не меняется**. Поэтому писать геттеры «на всякий случай» не нужно.

```python
class Temp:
    def __init__(self, c):
        self.celsius = c

    @property
    def fahrenheit(self):
        return self.celsius * 9 / 5 + 32

    @fahrenheit.setter
    def fahrenheit(self, f):
        self.celsius = (f - 32) * 5 / 9

t = Temp(100)
print(t.fahrenheit)
t.fahrenheit = 32
print(t.celsius)
```

Ловушка: внутри сеттера не пишите `self.x = ...` для того же имени — получится бесконечная рекурсия.

## advanced/dataclasses

`@dataclass` — ближайший аналог `record` из Java 16+ и C# 9, а ещё Lombok `@Data`. Из аннотаций полей генерирует `__init__`, `__repr__` и `__eq__`. В отличие от record, по умолчанию изменяем; неизменяемость — `frozen=True` (тогда появится и `__hash__`).

```java
record Point(int x, int y) {}
```

```python
from dataclasses import dataclass, field

@dataclass(frozen=True)
class Point:
    x: int
    y: int = 0

@dataclass
class Bag:
    items: list = field(default_factory=list)

print(Point(1, 2), Point(1, 2) == Point(1, 2), Bag())
```

Ловушка: `items: list = []` запрещено; изменяемые значения только через `default_factory`.

## advanced/protocols

`Protocol` — это интерфейс, но **структурный**, как в Go: класс не объявляет `implements`, достаточно иметь нужные методы. В Java и C# интерфейс реализуют номинально. Проверяет это только статический анализатор (`mypy`), в рантайме работает обычный duck typing.

```python
from typing import Protocol

class Speaker(Protocol):
    def speak(self) -> str: ...

class Duck:
    def speak(self) -> str:
        return "кря"

def talk(s: Speaker) -> None:
    print(s.speak())

talk(Duck())   # Duck нигде не «реализует» Speaker
```

Ловушка: если нужна проверка в рантайме, добавьте `@runtime_checkable`; она смотрит лишь на наличие методов, но не на сигнатуры.

## advanced/mutability

Ссылочная модель. Присваивание копирует ссылку, как в Java/C# для объектов, но здесь так ведут себя **все** значения, включая числа. `int`, `str`, `tuple` неизменяемы, а `list`, `dict`, `set` — нет. `==` сравнивает значения (как `equals`), `is` — тождество объектов (как `==` на ссылках в Java).

```python
a = [1, 2]
b = a
c = list(a)
print(a == c, a is c, a is b)
x = (1, [2])
x[1].append(3)      # внутри кортежа можно менять
print(x)
```

Ловушка: `is` для чисел и строк работает «случайно» (интернирование). Сравнивайте `==`, а `is` оставьте для `None`.

## advanced/context-managers

Это `try-with-resources` (Java), `using` (C#) и `defer` (Go): `with` гарантирует очистку. Протокол — методы `__enter__`/`__exit__`, а проще всего декоратор `@contextmanager` над генератором: код до `yield` это вход, после — выход. Подходит не только для файлов: блокировки, транзакции, временные настройки.

```python
from contextlib import contextmanager

@contextmanager
def section(name):
    print("начало", name)
    try:
        yield
    finally:
        print("конец", name)

with section("работа"):
    print("внутри")
```

Ловушка: без `try/finally` вокруг `yield` код выхода не выполнится при исключении.

## advanced/typing

Аннотации похожи на типы Java/C#/Go, но **не проверяются** при запуске: `def f(x: int)` спокойно примет строку. Проверяет их внешний инструмент (`mypy`, `pyright`) и редактор. Есть дженерики (`list[int]`, `dict[str, int]`), `Optional`/`X | None` вместо `null`-безопасности, `TypedDict`, `Protocol`.

```python
def first(xs: list[int]) -> int | None:
    return xs[0] if xs else None

print(first([5, 6]), first([]))
print(first("строка"))   # не упало, хотя тип неверный
```

Ловушка: считать аннотации гарантией. Это документация и помощь инструментам, а не контракт рантайма.

## advanced/collections-module

Здесь то, что в Java/C# даёт `java.util`/`System.Collections.Generic`. `Counter` — готовая «карта счётчиков», `defaultdict` — словарь с автосозданием значений (вместо `computeIfAbsent`/`TryGetValue`), `deque` — двусторонняя очередь (`ArrayDeque`), `namedtuple` — лёгкая запись. `list.pop(0)` медленный (O(n)): для очередей берите `deque`.

```python
from collections import Counter, defaultdict, deque

print(Counter("абракадабра").most_common(2))
groups = defaultdict(list)
for w in ["кот", "кит", "пёс"]:
    groups[w[0]].append(w)
print(dict(groups))
q = deque([1, 2]); q.appendleft(0); print(q)
```

Ловушка: простое чтение `defaultdict[k]` создаёт ключ.

## advanced/threads-processes

Потоки в CPython ограничены **GIL**: одновременно байткод исполняет только один поток. Для ввода-вывода (сеть, диск) потоки полезны, для вычислений нет: берите `multiprocessing` или `ProcessPoolExecutor` (отдельные процессы, без общей памяти). Привычные `ExecutorService`/`ThreadPool` — это `concurrent.futures`.

```python static
from concurrent.futures import ThreadPoolExecutor

def work(n):
    return n * n

with ThreadPoolExecutor(max_workers=4) as pool:
    print(list(pool.map(work, range(5))))
```

Ловушка: ждать ускорения CPU-кода от потоков, как в Java. Его не будет (в новых сборках free-threaded это меняется, но пока экзотика).

## advanced/asyncio

Похоже на `async/await` из C# (`Task`), но в одном потоке и кооперативно: корутина уступает управление только на `await`. Корутина не запускается при вызове, это объект, который нужно `await`-нуть или передать в `asyncio.run`. От горутин отличается тем, что блокирующий вызов внутри (`time.sleep`) замораживает весь цикл.

```python static
import asyncio

async def fetch(n):
    await asyncio.sleep(0.1)
    return n

async def main():
    print(await asyncio.gather(fetch(1), fetch(2), fetch(3)))

asyncio.run(main())
```

Ловушка: вызвать `fetch(1)` без `await` и получить предупреждение «coroutine was never awaited».

## advanced/testing

Вместо JUnit/NUnit/`testing` — `pytest`: тесты это обычные функции `test_*`, проверки простым `assert` (без `assertEquals`), pytest сам разбирает выражение и показывает расхождение. Подготовка делается фикстурами (`@pytest.fixture`), а не `@Before`. Параметризация: `@pytest.mark.parametrize`. Классы не обязательны.

```python
def add(a, b):
    return a + b

def test_add():
    assert add(2, 3) == 5
```

Запуск: `pytest` в корне проекта. Файлы называйте `test_*.py`.

Ловушка: `assert` в продакшен-коде не годится для валидации: его отключает флаг `python -O`.

## advanced/logging

Встроенный `logging` напоминает Log4j/SLF4J, `ILogger` и `log/slog`: уровни, логгеры по имени, обработчики, форматтеры. Разница в том, что в библиотеках пишут `logger = logging.getLogger(__name__)`, а настройку (`basicConfig`) делает только приложение. Вместо `print` для диагностики используйте именно его.

```python
import logging

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
log = logging.getLogger(__name__)
log.info("старт, id=%s", 42)
log.debug("не покажется")
```

Ловушка: без `basicConfig` видны лишь `WARNING` и выше. Аргументы передавайте через `%s`, а не f-строкой, тогда форматирование ленивое.

## advanced/packaging

Знакомые роли: `pyproject.toml` ↔ `pom.xml`/`.csproj`/`go.mod`/`composer.json`; PyPI ↔ Maven Central/NuGet/Packagist. Пакет — просто каталог с модулями (`__init__.py` желателен). Сборка и публикация: `python -m build`, `twine upload` (или `uv build`/`uv publish`). Версии зависимостей прописывают диапазонами.

```toml
[project]
name = "mylib"
version = "0.1.0"
dependencies = ["requests>=2.31"]
```

Ловушка: разработка без установки в окружение. Ставьте пакет командой `pip install -e .`, чтобы импорты работали так же, как у пользователей.

## tools/venv-uv

Виртуальное окружение — изолированный каталог с интерпретатором и пакетами: в Java, C# и Go зависимости изолированы по проекту сами (Maven, NuGet, go mod), а у Python по умолчанию общий системный набор. Поэтому для каждого проекта создают `.venv`, активируете и ставите. `uv` — быстрый инструмент, совмещающий `venv`, `pip` и lock-файл (как `go.sum`/`package-lock`).

```bash
uv init demo && cd demo
uv add requests
uv run python main.py
```

Ловушка: ставить пакеты в системный Python. Не коммитьте `.venv`, добавьте его в `.gitignore`.

## tools/linters

`ruff` объединяет то, что в Java/C#/Go делают Checkstyle/Roslyn analyzers/`golint` и форматтеры (`gofmt`, `google-java-format`): `ruff check` ищет ошибки и стиль, `ruff format` форматирует код. Стиль задан PEP 8 (4 пробела, `snake_case` для функций и переменных, `CamelCase` для классов). Для типов отдельный `mypy`.

```bash
ruff check .
ruff format .
mypy src
```

Ловушка: линтер не ловит ошибки логики и не заменяет тесты. Настройки хранят в `pyproject.toml`, а проверку включают в CI.
