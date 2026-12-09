---
title: "Свои функции"
xp: 30
minutes: 15
---

Ты уже пользуешься готовыми функциями: `print()`, `len()`, `sorted()`. Пора делать свои. **Функция** — это именованный кусок кода, который можно запускать снова и снова одной строкой.

```python
def greet():
    print("Привет!")
    print("Рад тебя видеть.")

greet()
greet()
```

Разбор:

- `def` — ключевое слово «определить функцию»;
- `greet` — имя, `()` — скобки для параметров (пока пустые), `:` в конце строки;
- тело функции сдвинуто на 4 пробела, как в `if`;
- само определение ничего не выполняет, код внутри запускается только при **вызове** `greet()`.

## Параметры

Чтобы функция была полезнее, ей передают данные. Имена в скобках при определении — **параметры**, а значения при вызове — **аргументы**:

```python
def greet(name):
    print(f"Привет, {name}!")

greet("Анна")
greet("Бобур")
```

Параметров может быть несколько, через запятую:

```python
def rectangle_area(width, height):
    print(width * height)

rectangle_area(3, 4)
rectangle_area(10, 2)
```

## Зачем нужны функции

Представь, что скидку считаешь в десяти местах программы:

```python
price1 = 200
price2 = 500
print(price1 - price1 * 10 / 100)
print(price2 - price2 * 10 / 100)
```

А теперь начальник просит сделать скидку 15%. Придётся найти и поправить каждую копию, и одну легко забыть. С функцией формула живёт в одном месте:

```python
def with_discount(price):
    print(price - price * 10 / 100)

with_discount(200)
with_discount(500)
```

Это принцип **DRY** (Don't Repeat Yourself, «не повторяйся»). Вторая выгода: хорошее имя объясняет, что делает кусок кода, и читать программу становится проще.

```tip
Называй функции глаголами в `snake_case`: `calculate_total`, `send_email`, `is_valid`. По имени должно быть понятно, что функция делает.
```

## Docstring

Первой строкой тела можно написать строку в тройных кавычках: это **docstring**, описание функции. Её видит `help()` и редакторы кода:

```python
def square(x):
    """Возвращает квадрат числа."""
    return x * x

print(square(7))
help(square)
```

## Функция без return

Если в функции нет `return`, она всё равно что-то возвращает: специальное значение `None` («ничего»). Новички часто путают печать результата с его возвратом:

```python
def say_hi(name):
    print("Привет,", name)

result = say_hi("Аня")
print(result)
```

`print` внутри функции показал текст на экране, но `result` остался `None`. Подробнее про `return` поговорим в одном из следующих уроков, а пока посмотри на самый простой пример:

```python
def double(x):
    return x * 2

print(double(21))
```

## Ошибки

Нельзя вызвать функцию до того, как она определена, и нельзя забывать аргументы:

```python error
def add(a, b):
    return a + b

print(add(1))
```

`TypeError`: функция требует два аргумента, а передан один.

```fact
Функции в Python — тоже значения. Их можно положить в переменную, передать другой функции или хранить в списке. Это даёт много возможностей, к которым мы дойдём позже.
```

```predict
print("старт")

def hello():
    print("внутри")

print("конец")
hello()
--- explain
`def` только создаёт функцию, ничего не выполняя. Поэтому сначала печатаются `старт` и `конец`, а `внутри` появляется лишь при вызове `hello()`.
```

```predict
def bump(x):
    x = x + 1
    print(x)

n = 5
bump(n)
print(n)
--- explain
Внутрь функции попадает значение `5`, и там создаётся своя переменная `x`. Она становится `6` и печатается, но `n` снаружи остаётся прежней: `5`.
```

```quiz
? Что выведет код `def f(): print("a")` и затем `x = f()` и `print(x)`?
- `a` и потом `a`
- Только `None`
+ `a`, а затем `None`
> При вызове `f()` печатается `a`. Но `return` нет, поэтому в `x` попадает `None`, и его печатает последний `print`.
```

```quiz
? Что произойдёт, если написать `def hello(): print("hi")` и больше ничего?
- Выведется `hi`
+ Ничего не выведется: функцию определили, но не вызвали
- Будет ошибка
> `def` только создаёт функцию. Тело выполняется при вызове `hello()`.
```

```quiz
? Как называется `name` в `def greet(name):` и `"Аня"` в `greet("Аня")`?
- Оба — параметры
+ `name` — параметр, `"Аня"` — аргумент
- `name` — аргумент, `"Аня"` — параметр
> Параметр — имя в определении функции, аргумент — конкретное значение при вызове.
```

```exercise
# Чётное ли число
Напиши функцию `is_even(n)`: она возвращает `True`, если число чётное, и `False`, если нет.
--- starter
def is_even(n):
    pass
--- tests
assert is_even(4) is True, "is_even(4) → True"
assert is_even(7) is False, "is_even(7) → False"
assert is_even(0) is True, "is_even(0) → True"
assert is_even(-2) is True, "is_even(-2) → True"
assert is_even(-3) is False, "is_even(-3) → False"
--- solution
def is_even(n):
    return n % 2 == 0
--- hint
Число чётное, если остаток от деления на 2 равен нулю. Результат сравнения можно сразу вернуть через `return`.
```

```exercise bug
# Среднее трёх
Функция `average(a, b, c)` должна **возвращать** среднее арифметическое трёх чисел. Сейчас она возвращает `None`, а в вычислении есть ошибка. Найди и исправь обе.
--- starter
def average(a, b, c):
    result = a + b + c / 3
    print(result)
--- tests
r = average(3, 6, 9)
assert r is not None, "Функция должна возвращать значение через return, а не только печатать"
assert r == 6, "average(3, 6, 9) → 6"
assert average(0, 0, 0) == 0, "average(0, 0, 0) → 0"
assert average(1, 2, 6) == 3, "average(1, 2, 6) → 3"
assert abs(average(1, 1, 2) - 4 / 3) < 1e-9, "average(1, 1, 2) → 1.333..."
--- solution
def average(a, b, c):
    result = (a + b + c) / 3
    return result
--- hint
Деление выполняется раньше сложения, поэтому сумму нужно взять в скобки. А вместо `print` здесь нужен `return`.
```

```exercise
# Периметр прямоугольника
Напиши функцию `perimeter(width, height)`, которая **возвращает** периметр прямоугольника (не печатает!). Добавь docstring.
--- starter
def perimeter(width, height):
    pass
--- tests
assert perimeter(3, 4) == 14, "perimeter(3, 4) → 14"
assert perimeter(1, 1) == 4, "perimeter(1, 1) → 4"
assert perimeter(0, 5) == 10, "perimeter(0, 5) → 10"
assert perimeter(2.5, 1) == 7.0, "perimeter(2.5, 1) → 7.0"
assert perimeter.__doc__ and perimeter.__doc__.strip(), "У функции должен быть docstring"
--- solution
def perimeter(width, height):
    """Возвращает периметр прямоугольника."""
    return 2 * (width + height)
--- hint
Периметр — это `2 * (width + height)`. Docstring — строка в тройных кавычках первой строкой тела.
```

```exercise
# Приветствие по имени
Напиши функцию `make_greeting(name)`, которая **возвращает** строку `Привет, <имя>!`. Если имя пустое (`""`), верни `Привет, незнакомец!`.
--- starter
def make_greeting(name):
    print("Привет,", name)
--- tests
assert make_greeting("Анна") == "Привет, Анна!", "make_greeting('Анна') → 'Привет, Анна!'"
assert make_greeting("Бобур") == "Привет, Бобур!", "make_greeting('Бобур') → 'Привет, Бобур!'"
assert make_greeting("") == "Привет, незнакомец!", "Для пустого имени — «Привет, незнакомец!»"
--- solution
def make_greeting(name):
    if name == "":
        return "Привет, незнакомец!"
    return f"Привет, {name}!"
--- hint
Функция должна именно вернуть строку через `return`, а не напечатать. Пустую строку можно проверить через `if not name:` или `name == ""`.
```

```exercise
# Цена с налогом
Напиши функцию `price_with_tax(price, percent)`: она возвращает цену после добавления налога в процентах. Например, `price_with_tax(200, 12)` даёт `224.0`. Результат округли до двух знаков через `round(..., 2)`.
--- starter
def price_with_tax(price, percent):
    return price
--- tests
assert price_with_tax(200, 12) == 224.0, "price_with_tax(200, 12) → 224.0"
assert price_with_tax(100, 0) == 100, "Налог 0% — цена не меняется"
assert price_with_tax(0, 20) == 0, "Цена 0 — итог 0"
assert price_with_tax(99.99, 10) == 109.99, "Результат округляется до двух знаков"
assert price_with_tax(50, -10) == 45, "Отрицательный процент работает как скидка"
--- solution
def price_with_tax(price, percent):
    return round(price * (1 + percent / 100), 2)
--- hint
Итог — `price * (1 + percent / 100)`. Не забудь обернуть в `round(..., 2)`.
```
