---
title: "Возврат значений"
xp: 25
minutes: 12
---

`print()` показывает значение человеку. `return` отдаёт значение **программе**: вызвавший код может положить результат в переменную, сложить с чем-то, передать другой функции. Разница фундаментальная.

```python
def add_print(a, b):
    print(a + b)

def add_return(a, b):
    return a + b

x = add_print(2, 3)
y = add_return(2, 3)
print("x =", x)
print("y =", y)
print(y * 10)
```

Функция `add_print` выводит `5` на экран, но `x` остаётся `None`. Функция `add_return` ничего не показывает сама, зато `y` можно использовать дальше.

```tip
Хорошая привычка: функции считают и возвращают, а печатает тот, кто их вызвал. Такие функции легко тестировать и переиспользовать.
```

## return завершает функцию

Как только Python доходит до `return`, функция заканчивается. Всё, что ниже, не выполнится:

```python
def f():
    return 1
    print("Сюда не дойдём")

print(f())
```

## Ранний return

Это свойство удобно использовать: сначала отсеять особые случаи, а потом спокойно писать основную логику. Вместо вложенных `if/else`:

```python
def safe_divide(a, b):
    if b == 0:
        return None
    return a / b

print(safe_divide(10, 4))
print(safe_divide(5, 0))
```

Такой приём называют «защитными условиями» (guard clauses). Код остаётся плоским и читается сверху вниз.

```python
def grade(score):
    if score < 0 or score > 100:
        return "ошибка"
    if score >= 90:
        return "отлично"
    if score >= 60:
        return "зачёт"
    return "незачёт"

for s in [95, 70, 30, 120]:
    print(s, grade(s))
```

Никакого `else` не нужно: если условие сработало, функция уже вышла.

## Несколько значений

Функция может вернуть сразу несколько значений: просто перечисли их через запятую. На самом деле Python упаковывает их в **кортеж**, а вызывающий код может распаковать его по переменным:

```python
def min_max(numbers):
    return min(numbers), max(numbers)

result = min_max([4, 9, 1, 7])
print(result)

lowest, highest = min_max([4, 9, 1, 7])
print("Минимум:", lowest)
print("Максимум:", highest)
```

```info
Когда значений больше трёх-четырёх, лучше вернуть словарь: по ключам понятнее, что есть что, чем по позициям в кортеже.
```

## Композиция функций

Результат одной функции можно сразу отдать в другую. Из маленьких простых функций собираются сложные вещи:

```python
def clean(text):
    return text.strip().lower()

def is_yes(text):
    return clean(text) == "да"

print(is_yes("  ДА "))
print(is_yes("нет"))
print(len(clean("  Привет  ")))
```

Каждая функция делает одно дело, а вместе они решают задачу. Так программы проще писать, проверять и менять.

## Что вернёт функция, если return не сработал

Если выполнение дошло до конца без `return`, результат — `None`. Бывает и коварный случай: `return` есть, но не на всех путях.

```python
def sign(n):
    if n > 0:
        return "плюс"
    elif n < 0:
        return "минус"

print(sign(5))
print(sign(0))
```

Для нуля ни одна ветка не сработала, и пришёл `None`. Следи, чтобы функция возвращала значение на каждом пути.

```predict
def f(x):
    for i in range(3):
        if i == x:
            return i * 10
    return -1

print(f(2), f(5))
--- explain
При `x = 2` на последнем шаге цикла `i` совпадает с `x`, и `return` сразу выходит из функции с `20`. При `x = 5` совпадения нет, цикл заканчивается, и срабатывает `return -1`.
```

```predict
def split(n):
    return n // 10, n % 10

r = split(47)
print(r)
print(r[0] + r[1])
--- explain
`return a, b` возвращает один кортеж, поэтому `r` — это `(4, 7)`, и к нему можно обращаться по индексам: `4 + 7 = 11`.
```

```quiz
? Что напечатает `print(f(3))`, если `def f(x): x * 2`?
- `6`
- `3`
+ `None`
> В теле нет `return`, поэтому функция возвращает `None`. Вычисленное `x * 2` просто пропало.
```

```quiz
? Что получит `a, b = f()`, если `def f(): return 1, 2`?
+ `a = 1`, `b = 2`
- `a = (1, 2)`, `b` останется пустым
- Ошибку: `return` умеет возвращать только одно значение
> `return 1, 2` возвращает кортеж `(1, 2)`, а присваивание `a, b = ...` распаковывает его по переменным.
```

```quiz
? Сколько раз выведется `x` в `def f(): return 1; print("x")` после вызова `f()`?
- Один раз
- Два раза
+ Ни разу
> После `return` функция заканчивается, следующие строки недостижимы.
```

```exercise
# Максимум из двух
Напиши функцию `bigger(a, b)`, которая возвращает большее из двух чисел (без использования `max`). Если числа равны, верни любое из них.
--- starter
def bigger(a, b):
    pass
--- tests
assert bigger(3, 7) == 7, "bigger(3, 7) → 7"
assert bigger(10, -2) == 10, "bigger(10, -2) → 10"
assert bigger(5, 5) == 5, "bigger(5, 5) → 5"
assert bigger(-4, -9) == -4, "bigger(-4, -9) → -4"
assert "max(" not in _code, "Встроенный max() использовать нельзя"
--- solution
def bigger(a, b):
    if a >= b:
        return a
    return b
--- hint
Проверь `if a >= b:` и сделай `return a`, а иначе `return b`.
```

```exercise bug
# Первое чётное
Функция `first_even(numbers)` должна **вернуть** первое чётное число списка, а если чётных нет (или список пуст) — `None`. Сейчас она работает неправильно почти на любых данных. Найди и исправь две ошибки.
--- starter
def first_even(numbers):
    for n in numbers:
        if n % 2 == 0:
            print(n)
        return None
--- tests
assert first_even([1, 3, 4, 6]) == 4, "first_even([1, 3, 4, 6]) → 4"
assert first_even([2, 5]) == 2, "first_even([2, 5]) → 2"
assert first_even([1, 3, 5]) is None, "Нет чётных — None"
assert first_even([]) is None, "Пустой список — None"
assert first_even([7, 9, 10, 12]) == 10, "Вернуть нужно первое чётное, а не последнее"
--- solution
def first_even(numbers):
    for n in numbers:
        if n % 2 == 0:
            return n
    return None
--- hint
Здесь `print` вместо `return`. А `return None` стоит внутри цикла, поэтому функция выходит уже после первого элемента. Его место — после цикла.
```

```exercise
# Минимум и максимум
Напиши функцию `min_max(numbers)`, которая возвращает кортеж `(минимум, максимум)`. Для пустого списка верни `(None, None)`.
--- starter
def min_max(numbers):
    return None
--- tests
assert min_max([4, 9, 1, 7]) == (1, 9), "min_max([4, 9, 1, 7]) → (1, 9)"
assert min_max([5]) == (5, 5), "Один элемент — и минимум, и максимум"
assert min_max([-3, -8, 0]) == (-8, 0), "min_max([-3, -8, 0]) → (-8, 0)"
assert min_max([]) == (None, None), "Пустой список → (None, None)"
lo, hi = min_max([2, 6])
assert (lo, hi) == (2, 6), "Результат распаковывается в две переменные"
--- solution
def min_max(numbers):
    if not numbers:
        return None, None
    return min(numbers), max(numbers)
--- hint
Сначала ранний `return None, None` для пустого списка (`if not numbers:`), потом `return min(numbers), max(numbers)`.
```

```exercise
# Категория по возрасту
Напиши функцию `age_group(age)`: для отрицательного возраста верни `"ошибка"`, до 12 включительно — `"ребёнок"`, до 17 — `"подросток"`, до 64 — `"взрослый"`, дальше — `"пенсионер"`. Используй ранние `return` вместо `elif`.
--- starter
def age_group(age):
    pass
--- tests
assert age_group(-1) == "ошибка", "age_group(-1) → 'ошибка'"
assert age_group(0) == "ребёнок", "age_group(0) → 'ребёнок'"
assert age_group(12) == "ребёнок", "age_group(12) → 'ребёнок'"
assert age_group(13) == "подросток", "age_group(13) → 'подросток'"
assert age_group(17) == "подросток", "age_group(17) → 'подросток'"
assert age_group(18) == "взрослый", "age_group(18) → 'взрослый'"
assert age_group(64) == "взрослый", "age_group(64) → 'взрослый'"
assert age_group(65) == "пенсионер", "age_group(65) → 'пенсионер'"
assert "elif" not in _code and "else" not in _code, "Обойдись без elif и else, только ранние return"
--- solution
def age_group(age):
    if age < 0:
        return "ошибка"
    if age <= 12:
        return "ребёнок"
    if age <= 17:
        return "подросток"
    if age <= 64:
        return "взрослый"
    return "пенсионер"
--- hint
Пиши подряд `if age < 0: return ...`, `if age <= 12: return ...` и так далее. Раз предыдущие ветки вышли из функции, нижнюю границу проверять не нужно.
```

```exercise
# Статистика заказа
Напиши две функции. `subtotal(prices)` возвращает сумму цен. `order_summary(prices, discount_percent)` использует `subtotal` и возвращает кортеж `(сумма_без_скидки, сумма_со_скидкой)`. Скидка применяется в процентах, результат со скидкой округли `round(..., 2)`. Для пустого заказа верни `(0, 0)`.
--- starter
def subtotal(prices):
    pass

def order_summary(prices, discount_percent):
    pass
--- tests
assert subtotal([100, 50, 25]) == 175, "subtotal([100, 50, 25]) → 175"
assert subtotal([]) == 0, "subtotal([]) → 0"
assert order_summary([100, 50, 50], 10) == (200, 180.0), "order_summary([100, 50, 50], 10) → (200, 180.0)"
assert order_summary([99.99], 15) == (99.99, 84.99), "Скидка округляется до двух знаков"
assert order_summary([40, 60], 0) == (100, 100), "Скидка 0% — суммы равны"
assert order_summary([], 20) == (0, 0), "Пустой заказ → (0, 0)"
total, final = order_summary([10, 10], 50)
assert (total, final) == (20, 10), "Результат распаковывается: 20 и 10"
--- solution
def subtotal(prices):
    return sum(prices)

def order_summary(prices, discount_percent):
    total = subtotal(prices)
    final = round(total * (100 - discount_percent) / 100, 2)
    return total, final
--- hint
В `order_summary` вызови `subtotal(prices)`, посчитай `total * (100 - discount_percent) / 100`, округли и верни обе суммы через запятую. Для пустого списка `sum` даёт 0, и формула сама даст 0.
```
