---
title: "Области видимости"
xp: 25
minutes: 12
---

Переменная живёт не везде. Имя, созданное внутри функции, снаружи не видно, и это сделано специально: функции не должны случайно портить чужие данные. Место, где имя доступно, называется **областью видимости** (scope).

## Локальные переменные

Всё, что создано внутри функции (в том числе параметры), — **локальное**. После выхода из функции оно исчезает:

```python
def greet():
    message = "Привет из функции"
    print(message)

greet()
print("Снаружи message не видно")
```

Попробуем обратиться к локальной переменной снаружи:

```python error
def greet():
    message = "Привет"

greet()
print(message)
```

`NameError: name 'message' is not defined` — для внешнего кода такого имени не существует.

## Глобальные переменные

Переменные, созданные на верхнем уровне файла, — **глобальные**. Читать их можно откуда угодно, в том числе из функций:

```python
tax = 0.2

def with_tax(price):
    return price * (1 + tax)

print(with_tax(100))
```

## Правило LEGB

Когда Python встречает имя, он ищет его по очереди в четырёх местах:

1. **L**ocal — внутри текущей функции;
2. **E**nclosing — в функциях, внутри которых вложена текущая;
3. **G**lobal — на уровне файла;
4. **B**uilt-in — встроенные имена (`print`, `len`, `sum`...).

Берётся первое найденное. Если не нашлось нигде — `NameError`.

```python
x = "глобальный"

def outer():
    x = "объемлющий"

    def inner():
        x = "локальный"
        print(x)

    inner()
    print(x)

outer()
print(x)
```

Три разные переменные `x` не мешают друг другу: каждая живёт в своей области.

## Присваивание создаёт локальное имя

Это главная ловушка. Если внутри функции есть присваивание `count = ...`, Python считает `count` локальным **во всей функции**, даже в строках до присваивания:

```python error
counter = 0

def bump():
    counter = counter + 1
    return counter

bump()
```

Получаем `UnboundLocalError`: локальный `counter` ещё не получил значения, а глобальный Python уже «не видит».

## global: можно, но не нужно

Ключевое слово `global` разрешает функции менять глобальную переменную:

```python
counter = 0

def bump():
    global counter
    counter += 1

bump()
bump()
print(counter)
```

Работает, но так писать не стоит: функция становится зависимой от внешнего состояния. Её сложно тестировать (результат зависит от того, что было вызвано раньше) и сложно читать (изменение происходит «из ниоткуда»). Лучше принимать значение параметром и возвращать новое:

```python
def bump(counter):
    return counter + 1

counter = 0
counter = bump(counter)
counter = bump(counter)
print(counter)
```

```tip
Правило большого пальца: функция получает всё нужное через параметры и отдаёт результат через `return`. Тогда ей не нужны ни `global`, ни знания о внешнем мире.
```

## nonlocal

У вложенной функции есть похожий инструмент — `nonlocal`. Он разрешает изменять переменную **объемлющей** функции (не глобальную):

```python
def make_counter():
    count = 0

    def step():
        nonlocal count
        count += 1
        return count

    return step

c = make_counter()
print(c(), c(), c())
```

Каждый вызов `make_counter()` создаёт свой независимый счётчик. Это пригодится позже, когда будем говорить о замыканиях и декораторах.

## Затенение имён

Если назвать свою переменную так же, как встроенную функцию, твоё имя «затенит» встроенное: по LEGB глобальный уровень проверяется раньше встроенного.

```python error
list = [3, 1, 2]
print(sorted(list))
nums = list("abc")
```

Первая и вторая строки работают, а третья падает: `list` теперь не тип, а обычный список, и вызвать его как функцию нельзя (`TypeError: 'list' object is not callable`). Так же опасны имена `sum`, `max`, `min`, `str`, `id`, `input`, `dict`, `len`.

```warn
Не называй переменные именами встроенных функций. Вместо `list` пиши `items` или `numbers`, вместо `sum` — `total`, вместо `max` — `biggest`. Если уже затенил: `del list` вернёт встроенное имя.
```

```python
total = 0
for n in [1, 2, 3]:
    total += n
print(total)
print(sum([1, 2, 3]))
```

```predict
items = [1, 2]

def add(v):
    items.append(v)

def rebind(v):
    items = [v]

add(3)
rebind(9)
print(items)
--- explain
`items.append(v)` не присваивает имя, а меняет существующий список, поэтому `global` не нужен: в списке теперь `[1, 2, 3]`. А `items = [v]` внутри `rebind` создаёт новую локальную переменную, глобальный список остаётся прежним.
```

```predict
x = 1

def outer():
    x = 2
    def inner():
        return x
    x = 3
    return inner()

print(outer(), x)
--- explain
`inner` ищет `x` в момент вызова, а не создания. К этому времени в `outer` у `x` уже значение `3`, поэтому `inner()` вернёт `3`. Глобальная `x` остаётся `1`.
```

```quiz
? Что выведет код: `x = 5`, `def f(): x = 10`, `f()`, `print(x)`?
+ `5`
- `10`
- Ошибку
> Присваивание внутри функции создаёт локальную `x`. Глобальная остаётся нетронутой.
```

```quiz
? Что произойдёт при вызове `f()`, если `n = 1` на верхнем уровне, а `def f(): n = n + 1`?
- Вернётся `2`
- Глобальная `n` станет равна `2`
+ `UnboundLocalError`
> Присваивание делает `n` локальной во всей функции, а справа её значение ещё не определено.
```

```quiz
? Что делает `nonlocal x`?
- Делает `x` глобальной
+ Позволяет вложенной функции менять `x` из объемлющей функции
- Запрещает менять `x`
> `nonlocal` ссылается на переменную ближайшей объемлющей функции, а `global` — на переменную уровня файла.
```

```exercise
# Изолированный счётчик
Напиши функцию `increment(n)`, которая возвращает `n + 1` и ничего не меняет снаружи. Не используй `global`.
--- starter
def increment(n):
    pass
--- tests
assert increment(0) == 1, "increment(0) возвращает 1"
assert increment(41) == 42, "increment(41) возвращает 42"
assert increment(-1) == 0, "increment(-1) возвращает 0"
assert "global" not in _code, "Слово global использовать нельзя"
--- solution
def increment(n):
    return n + 1
--- hint
Параметр `n` уже локальный: просто верни `n + 1`.
```

```order
# Счётчик через замыкание
Расставь строки так, чтобы программа напечатала `1 2`: функция `make_counter` возвращает вложенную функцию, которая помнит свой счёт.
--- lines
def make_counter():
    count = 0
    def step():
        nonlocal count
        count += 1
        return count
    return step
c = make_counter()
print(c(), c())
--- explain
Сначала внешняя функция с переменной `count`, внутри неё `step` с `nonlocal`, затем `return step`. Вызовы и печать — после определения функции.
```

```exercise
# Не трогай оригинал
Напиши функцию `with_item(items, item)`, которая возвращает **новый** список: все элементы из `items` и `item` в конце. Исходный список менять нельзя.
--- starter
def with_item(items, item):
    return items
--- tests
a = [1, 2]
b = with_item(a, 3)
assert b == [1, 2, 3], "with_item([1, 2], 3) возвращает [1, 2, 3]"
assert a == [1, 2], "Исходный список не изменился"
assert b is not a, "Возвращается новый список, а не тот же объект"
assert with_item([], "x") == ["x"], "Пустой список тоже работает"
t = []
with_item(t, 1)
assert t == [], "Пустой исходный список остался пустым"
--- solution
def with_item(items, item):
    return items + [item]
--- hint
Оператор `+` для списков создаёт новый список, а `append` меняет существующий.
```

```exercise
# Фабрика счётчиков
Напиши функцию `make_counter(start)`, которая возвращает функцию-счётчик. Каждый вызов счётчика увеличивает значение на 1 и возвращает его. Первый вызов возвращает `start + 1`. Счётчики независимы друг от друга. Используй `nonlocal`.
--- starter
def make_counter(start):
    def counter():
        return start
    return counter
--- tests
c = make_counter(0)
assert c() == 1, "Первый вызов счётчика с 0 возвращает 1"
assert c() == 2, "Второй вызов возвращает 2"
assert c() == 3, "Третий вызов возвращает 3"
d = make_counter(10)
assert d() == 11, "Счётчик с 10 начинает с 11"
assert c() == 4, "Счётчики независимы: c продолжает с 4"
e = make_counter(-2)
assert (e(), e(), e()) == (-1, 0, 1), "Счётчик работает через ноль"
--- solution
def make_counter(start):
    def counter():
        nonlocal start
        start += 1
        return start
    return counter
--- hint
Внутри вложенной функции объяви `nonlocal start`, затем увеличь `start` и верни его.
```

```exercise
# Без затенения
Функция `average(numbers)` должна вернуть среднее арифметическое списка, а для пустого списка — `0`. Сейчас в ней переменная затеняет встроенную `sum`, и код падает. Исправь, переименовав переменную.
--- starter
def average(numbers):
    if not numbers:
        return 0
    sum = 0
    for n in numbers:
        sum += n
    return sum(numbers) / len(numbers)
--- tests
assert average([2, 4, 6]) == 4, "average([2, 4, 6]) возвращает 4"
assert average([5]) == 5, "Один элемент: среднее равно ему"
assert average([]) == 0, "Пустой список даёт 0"
assert average([1, 2]) == 1.5, "average([1, 2]) возвращает 1.5"
assert "sum =" not in _code and "sum=" not in _code, "Переменную с именем sum нужно переименовать или убрать"
--- solution
def average(numbers):
    if not numbers:
        return 0
    total = 0
    for n in numbers:
        total += n
    return total / len(numbers)
--- hint
Назови накапливаемую переменную `total` и дели именно её на `len(numbers)`.
```
