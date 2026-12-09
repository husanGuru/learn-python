---
title: "Аргументы: позиционные, именованные, *args, **kwargs"
xp: 30
minutes: 15
---

Функции нужно как-то передавать данные, и Python даёт для этого несколько гибких способов. Разберём их по очереди.

## Позиционные аргументы

Самый простой способ: значения сопоставляются параметрам **по порядку**.

```python
def describe(name, age):
    print(f"{name}, {age} лет")

describe("Аня", 25)
describe(25, "Аня")   # перепутали порядок — получилась ерунда
```

## Именованные аргументы

При вызове можно указать имя параметра. Тогда порядок не важен, а код читается лучше:

```python
def describe(name, age):
    print(f"{name}, {age} лет")

describe(age=30, name="Бобур")
describe("Вика", age=22)
```

Правило: позиционные идут **перед** именованными. Наоборот нельзя:

```python error
def describe(name, age):
    print(name, age)

describe(age=30, "Бобур")
```

## Значения по умолчанию

Параметру можно задать значение на случай, если аргумент не передали:

```python
def greet(name, greeting="Привет"):
    print(f"{greeting}, {name}!")

greet("Анна")
greet("Анна", "Добрый день")
greet("Анна", greeting="Салом")
```

Параметры со значениями по умолчанию должны стоять **после** обязательных.

## Ловушка: изменяемое значение по умолчанию

Значение по умолчанию создаётся **один раз**, при определении функции, а не при каждом вызове. Если это список, все вызовы будут делить один и тот же список:

```python
def add_item(item, basket=[]):
    basket.append(item)
    return basket

print(add_item("хлеб"))
print(add_item("молоко"))   # сюрприз!
```

Корзина «помнит» прошлые вызовы. Стандартное решение: ставить `None` и создавать новый список внутри:

```python
def add_item(item, basket=None):
    if basket is None:
        basket = []
    basket.append(item)
    return basket

print(add_item("хлеб"))
print(add_item("молоко"))
```

```warn
Никогда не пиши `def f(x, items=[])` или `def f(x, data={})`. Для списков, словарей и множеств по умолчанию используй `None` и создавай объект внутри функции.
```

## *args: сколько угодно позиционных

Звёздочка перед параметром собирает все «лишние» позиционные аргументы в **кортеж**:

```python
def total(*args):
    print(args)
    return sum(args)

print(total(1, 2, 3))
print(total(10))
print(total())
```

Принято называть `*args`, но имя после звёздочки может быть любым.

## **kwargs: сколько угодно именованных

Две звёздочки собирают лишние именованные аргументы в **словарь**:

```python
def show(**kwargs):
    for key, value in kwargs.items():
        print(key, "=", value)

show(name="Аня", city="Ташкент", age=25)
```

## Порядок параметров и распаковка

Если нужны все виды сразу, порядок такой: обычные, затем со значениями по умолчанию, затем `*args`, затем `**kwargs`.

```python
def demo(a, b=0, *args, **kwargs):
    print(a, b, args, kwargs)

demo(1)
demo(1, 2, 3, 4, x=5, y=6)
```

Звёздочки работают и при вызове, распаковывая список или словарь в аргументы:

```python
def add(a, b, c):
    return a + b + c

nums = [1, 2, 3]
print(add(*nums))

params = {"a": 10, "b": 20, "c": 30}
print(add(**params))
```

```tip
Для функций с флагами вроде `connect(host, True, False, 3)` лучше требовать именованные аргументы: `connect(host, secure=True, retries=3)`. Читаешь код через месяц и сразу понимаешь, что есть что.
```

```predict
def f(a, b=2, *rest):
    print(a, b, rest)

f(1)
f(1, 5, 6, 7)
--- explain
Если передан один аргумент, `b` берёт значение по умолчанию, а `rest` — пустой кортеж `()`. Во втором вызове `a = 1`, `b = 5`, а все «лишние» аргументы собираются в кортеж `(6, 7)`.
```

```predict
def add(x, seen=[]):
    seen.append(x)
    return len(seen)

print(add("a"), add("b"), add("c", []), add("d"))
--- explain
Список по умолчанию создаётся один раз. Первые два вызова делят его: длина `1`, затем `2`. Третий получает свой новый список, поэтому `1`. Четвёртый снова берёт общий список по умолчанию, где уже лежат `a`, `b`, и добавляет `d`: длина `3`.
```

```quiz
? Что напечатает `print(add_item("a"))`, потом `print(add_item("b"))` для `def add_item(x, lst=[]): lst.append(x); return lst`?
- `['a']` и `['b']`
+ `['a']` и `['a', 'b']`
- Ошибку
> Список по умолчанию создаётся один раз и переиспользуется между вызовами, поэтому второй вызов видит `'a'`.
```

```quiz
? Чем становится `args` в `def f(*args)` при вызове `f(1, 2, 3)`?
- Списком `[1, 2, 3]`
+ Кортежем `(1, 2, 3)`
- Числом `1`
> `*args` собирает позиционные аргументы в кортеж, а `**kwargs` собирает именованные в словарь.
```

```quiz
? Какое объявление верное?
- `def f(a=1, b):`
+ `def f(b, a=1):`
- `def f(**kwargs, *args):`
> Параметры без значений по умолчанию идут раньше тех, у которых оно есть. И `*args` всегда перед `**kwargs`.
```

```exercise
# Сумма всего
Напиши функцию `total(*numbers)`, которая возвращает сумму любого количества чисел. Без аргументов — `0`.
--- starter
def total(*numbers):
    pass
--- tests
assert total(1, 2, 3) == 6, "total(1, 2, 3) → 6"
assert total(10) == 10, "total(10) → 10"
assert total() == 0, "total() → 0"
assert total(-5, 5, 2.5) == 2.5, "total(-5, 5, 2.5) → 2.5"
--- solution
def total(*numbers):
    return sum(numbers)
--- hint
Внутри функции `numbers` — обычный кортеж. Его можно передать в `sum()`.
```

```order
# Сумма любого количества чисел
Расставь строки так, чтобы функция складывала все переданные числа, а программа напечатала `6`.
--- lines
def total(*numbers):
    result = 0
    for n in numbers:
        result += n
    return result
print(total(1, 2, 3))
--- explain
Сначала заголовок функции, потом накопитель `result`, цикл по кортежу `numbers`, возврат после цикла и в конце вызов с печатью.
```

```exercise
# Степень по умолчанию
Напиши функцию `power(base, exp=2)`, которая возводит `base` в степень `exp`. Если степень не передали, возводи в квадрат.
--- starter
def power(base, exp):
    return base
--- tests
assert power(3) == 9, "power(3) → 9 (по умолчанию квадрат)"
assert power(2, 10) == 1024, "power(2, 10) → 1024"
assert power(5, 0) == 1, "power(5, 0) → 1"
assert power(-3) == 9, "power(-3) → 9"
assert power(2, exp=3) == 8, "power(2, exp=3) → 8, именованный аргумент работает"
--- solution
def power(base, exp=2):
    return base ** exp
--- hint
Задай значение по умолчанию в самой сигнатуре: `exp=2`. Возведение в степень — оператор `**`.
```

```exercise
# Безопасная корзина
Исправь функцию `add_to_cart(item, cart=None)`: она добавляет товар в список `cart` и возвращает его. Если `cart` не передали, создаётся **новый** пустой список, и разные вызовы не должны влиять друг на друга. Если список передали, добавь товар в него же.
--- starter
def add_to_cart(item, cart=[]):
    cart.append(item)
    return cart
--- tests
a = add_to_cart("хлеб")
b = add_to_cart("молоко")
assert a == ["хлеб"], "Первый вызов: ['хлеб']"
assert b == ["молоко"], "Второй вызов не должен помнить первый: ['молоко']"
mine = ["чай"]
res = add_to_cart("сахар", mine)
assert res == ["чай", "сахар"], "В переданный список товар добавляется"
assert res is mine, "Возвращается тот же переданный список"
assert add_to_cart("x") == ["x"], "Третий вызов без списка — снова чистый список"
--- solution
def add_to_cart(item, cart=None):
    if cart is None:
        cart = []
    cart.append(item)
    return cart
--- hint
Поставь `cart=None` и в начале функции проверь `if cart is None:` — тогда создай `cart = []`.
```

```exercise
# Профиль пользователя
Напиши функцию `make_profile(name, **info)`, которая возвращает словарь: ключ `"name"` со значением имени плюс все переданные именованные аргументы. Например, `make_profile("Аня", age=25, city="Ташкент")` даёт `{"name": "Аня", "age": 25, "city": "Ташкент"}`.
--- starter
def make_profile(name):
    return {}
--- tests
assert make_profile("Аня", age=25, city="Ташкент") == {"name": "Аня", "age": 25, "city": "Ташкент"}, "make_profile('Аня', age=25, city='Ташкент') → словарь с name, age, city"
assert make_profile("Бобур") == {"name": "Бобур"}, "Без доп. данных — только name"
assert make_profile("Вика", job="дизайнер") == {"name": "Вика", "job": "дизайнер"}, "Один доп. аргумент"
--- solution
def make_profile(name, **info):
    profile = {"name": name}
    profile.update(info)
    return profile
--- hint
`info` внутри функции — обычный словарь. Создай словарь с `name` и добавь в него `info` через `update()` или распаковку `{"name": name, **info}`.
```
