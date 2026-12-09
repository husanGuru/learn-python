---
title: "functools: partial, lru_cache, wraps"
xp: 30
minutes: 14
---

Ты уже умеешь передавать функции как значения, строить замыкания и писать декораторы. Модуль `functools` из стандартной библиотеки — это набор готовых инструментов для такой работы. Разберём три самых полезных: `partial`, `lru_cache` и `wraps`.

## partial: заранее заполнить аргументы

Бывает, что функцию много раз вызывают с одним и тем же аргументом. `partial` создаёт новую функцию, у которой часть аргументов уже «вставлена»:

```python
from functools import partial

def power(base, exp):
    return base ** exp

square = partial(power, exp=2)
cube = partial(power, exp=3)

print(square(5))
print(cube(2))
```

Позиционные аргументы подставляются **слева**, а именованные можно зафиксировать любые. Так работает и со встроенными функциями:

```python
from functools import partial

from_binary = partial(int, base=2)
print_dashed = partial(print, sep="-")

print(from_binary("1010"))
print_dashed(2026, 12, 8)
```

`partial` особенно удобен там, где нужна функция от одного аргумента, например в `map`:

```python
from functools import partial

def add_tax(rate, price):
    return round(price * (1 + rate), 2)

with_vat = partial(add_tax, 0.12)
print(list(map(with_vat, [100, 250, 999])))
```

## lru_cache: запоминать результаты

Если функция при одинаковых аргументах всегда даёт одинаковый ответ, незачем считать его дважды. Декоратор `lru_cache` сохраняет результаты и при повторном вызове отдаёт готовое значение:

```python
from functools import lru_cache

@lru_cache
def slow_square(x):
    print("Считаю для", x)
    return x * x

print(slow_square(4))
print(slow_square(4))
print(slow_square(5))
```

Строка «Считаю для 4» появилась только один раз. Особенно ярко это видно на рекурсии: без кэша `fib(80)` считался бы десятки лет, а с кэшем — мгновенно.

```python
from functools import lru_cache

@lru_cache(maxsize=None)
def fib(n):
    if n < 2:
        return n
    return fib(n - 1) + fib(n - 2)

print(fib(80))
print(fib.cache_info())
```

`cache_info()` показывает, сколько раз ответ нашёлся в кэше (`hits`) и сколько раз пришлось считать (`misses`). Очистить кэш можно через `fib.cache_clear()`.

```info
LRU значит «least recently used»: когда кэш заполнен (`maxsize`, по умолчанию 128), выбрасывается то, чем дольше всего не пользовались. `maxsize=None` — кэш без ограничения. В Python 3.9+ для этого есть короткий декоратор `@cache`.
```

Аргументы кэшируемой функции должны быть **хешируемыми**, как ключи словаря. Список передать не получится:

```python error
from functools import lru_cache

@lru_cache
def total(numbers):
    return sum(numbers)

print(total([1, 2, 3]))
```

Кортеж `(1, 2, 3)` подошёл бы.

## wraps: декоратор не должен терять имя

Обычный декоратор подменяет функцию обёрткой, и та «забывает» своё имя и документацию. `wraps` копирует их с оригинала на обёртку:

```python
from functools import wraps

def logged(func):
    @wraps(func)
    def wrapper(*args, **kwargs):
        print("Вызов", func.__name__)
        return func(*args, **kwargs)
    return wrapper

@logged
def greet(name):
    """Приветствует по имени."""
    return f"Привет, {name}!"

print(greet("Аня"))
print(greet.__name__)
print(greet.__doc__)
```

Убери строку `@wraps(func)` и запусти снова: вместо `greet` увидишь `wrapper`.

```tip
Пиши `@wraps(func)` в каждом своём декораторе. Это одна строка, а отладка и справка `help()` остаются понятными.
```

```predict
from functools import partial

def sub(a, b):
    return a - b

p = partial(sub, 10)
q = partial(sub, b=10)
print(p(3), q(3))
--- explain
Позиционный аргумент встаёт **слева**: `p(3)` это `sub(10, 3) = 7`. Именованный `b=10` фиксирует второй параметр: `q(3)` это `sub(3, 10) = -7`.
```

```predict
from functools import lru_cache

@lru_cache
def make():
    return []

a = make()
a.append(1)
print(make())
--- explain
Кэш хранит **сам объект**, а не его копию. Второй вызов вернул тот же список, который мы изменили, поэтому в нём уже есть `1`.
```

```quiz
? Что вернёт `f("11")`, если `f = partial(int, base=2)`?
- `11`
+ `3`
- Ошибку
> `partial` зафиксировал `base=2`, так что это `int("11", base=2)`, то есть число 3.
```

```quiz
? Какую функцию НЕ стоит кэшировать через `lru_cache`?
- Вычисление чисел Фибоначчи
+ Функцию, возвращающую текущее время
- Подсчёт числа делителей числа
> Кэш отдаст старый ответ. Кэшировать можно только функции, результат которых зависит лишь от аргументов.
```

```quiz
? Зачем нужен `@wraps(func)` внутри декоратора?
- Ускоряет вызов функции
- Кэширует результат
+ Сохраняет имя и документацию исходной функции
> Без него `func.__name__` у декорированной функции будет `wrapper`.
```

```exercise
# Переводчики систем счисления
С помощью `partial` и встроенной `int` создай две функции: `from_binary(text)` переводит двоичную запись в число, `from_hex(text)` — шестнадцатеричную.
--- starter
from functools import partial

from_binary = None
from_hex = None
--- tests
assert callable(from_binary) and callable(from_hex), "from_binary и from_hex — это функции"
assert from_binary("0") == 0, "from_binary('0') → 0"
assert from_binary("11111111") == 255, "from_binary('11111111') → 255"
assert from_hex("ff") == 255, "from_hex('ff') → 255"
assert from_hex("1A") == 26, "from_hex('1A') → 26"
assert isinstance(from_binary, partial) and isinstance(from_hex, partial), "Обе функции созданы через partial"
--- solution
from functools import partial

from_binary = partial(int, base=2)
from_hex = partial(int, base=16)
--- hint
Первый аргумент `partial` — сама функция `int`, дальше именованный аргумент `base`.
```

```exercise
# Вежливый декоратор
Декоратор `twice` вызывает функцию два раза и возвращает список из двух результатов. Сейчас он теряет имя функции. Почини это и сделай так, чтобы обёртка принимала любые аргументы.
--- starter
from functools import wraps

def twice(func):
    def wrapper():
        return [func(), func()]
    return wrapper
--- tests
@twice
def shout(word, mark="!"):
    """Кричит слово."""
    return word.upper() + mark

assert shout.__name__ == "shout", "Имя функции сохраняется"
assert shout.__doc__ == "Кричит слово.", "Документация сохраняется"
assert shout("да") == ["ДА!", "ДА!"], "shout('да') → ['ДА!', 'ДА!']"
assert shout("нет", mark="?") == ["НЕТ?", "НЕТ?"], "Именованные аргументы передаются дальше"
--- solution
from functools import wraps

def twice(func):
    @wraps(func)
    def wrapper(*args, **kwargs):
        return [func(*args, **kwargs), func(*args, **kwargs)]
    return wrapper
--- hint
Добавь `@wraps(func)` над `wrapper`, а в параметрах и вызовах используй `*args, **kwargs`.
```

```exercise bug
# Фабрика степеней
`make_power(exp)` должна вернуть функцию, возводящую число в степень `exp`: `make_power(2)(5)` даёт `25`. Сейчас результат неверный. Найди ошибку.
--- starter
from functools import partial

def power(base, exp):
    return base ** exp

def make_power(exp):
    return partial(power, exp)
--- tests
square = make_power(2)
cube = make_power(3)
assert square(5) == 25, "make_power(2)(5) → 25"
assert cube(2) == 8, "make_power(3)(2) → 8"
assert make_power(0)(9) == 1, "Любое число в степени 0 равно 1"
assert make_power(1)(7) == 7, "Степень 1 не меняет число"
--- solution
from functools import partial

def power(base, exp):
    return base ** exp

def make_power(exp):
    return partial(power, exp=exp)
--- hint
Позиционные аргументы `partial` подставляются слева, то есть в `base`. Нужно зафиксировать именно `exp`.
```

```exercise
# Лестница
По лестнице можно шагать на 1, 2 или 3 ступеньки. Напиши функцию `stairs(n)`: сколькими способами можно подняться на `n` ступенек. Для `n = 0` способ один (стоять на месте). Используй рекурсию и `lru_cache`, иначе большие `n` не посчитаются.
--- starter
from functools import lru_cache

def stairs(n):
    pass
--- tests
assert hasattr(stairs, "cache_info"), "Функция обёрнута в lru_cache"
assert stairs(0) == 1, "stairs(0) → 1"
assert stairs(1) == 1, "stairs(1) → 1"
assert stairs(3) == 4, "stairs(3) → 4"
assert stairs(5) == 13, "stairs(5) → 13"
big = stairs(60) if hasattr(stairs, "cache_info") else None
assert big == 4680045560037375, "stairs(60) считается быстро и верно"
--- solution
from functools import lru_cache

@lru_cache(maxsize=None)
def stairs(n):
    if n < 0:
        return 0
    if n == 0:
        return 1
    return stairs(n - 1) + stairs(n - 2) + stairs(n - 3)
--- hint
Последний шаг был на 1, 2 или 3 ступеньки, значит ответ — сумма `stairs(n - 1)`, `stairs(n - 2)` и `stairs(n - 3)`. Для отрицательного `n` способов 0.
```

```exercise
# Обменный пункт
Есть функция `convert(rate, fee, amount)`. Напиши `make_converters(rates, fee)`: она получает словарь курсов вида `{"usd": 12800}` и комиссию, а возвращает словарь с теми же ключами, где значение — функция от одной суммы `amount`. Используй `partial`.
--- starter
from functools import partial

def convert(rate, fee, amount):
    return round(amount * rate * (1 - fee), 2)

def make_converters(rates, fee):
    pass
--- tests
shop = make_converters({"usd": 12800, "eur": 14000}, 0.01)
assert isinstance(shop, dict), "make_converters возвращает словарь"
assert sorted(shop) == ["eur", "usd"], "Ключи те же, что у курсов"
assert shop["usd"](100) == 1267200.0, "100 usd по курсу 12800 с комиссией 1% → 1267200.0"
assert shop["eur"](10) == 138600.0, "Каждая функция помнит свой курс"
assert make_converters({"rub": 150}, 0)["rub"](2) == 300, "Без комиссии: 2 * 150 = 300"
assert make_converters({}, 0.5) == {}, "Нет курсов — пустой словарь"
--- solution
from functools import partial

def convert(rate, fee, amount):
    return round(amount * rate * (1 - fee), 2)

def make_converters(rates, fee):
    return {code: partial(convert, rate, fee) for code, rate in rates.items()}
--- hint
Пройди по `rates.items()` генератором словаря. Для каждой валюты зафиксируй первые два аргумента `convert`.
```
