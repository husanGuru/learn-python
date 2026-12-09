---
title: "Объекты, ссылки и изменяемость"
xp: 25
minutes: 15
---

«Я поменял копию, а изменился оригинал!» — одна из самых частых неожиданностей в Python. Разгадка простая: переменная — не коробка со значением, а **ярлык**, приклеенный к объекту. Присваивание `b = a` не копирует объект, а клеит на него второй ярлык.

```python
a = [1, 2, 3]
b = a
b.append(4)
print(a)
print(b)
```

## id, is и ==

У каждого объекта есть номер, пока он жив: функция `id()`. Оператор `is` проверяет, что это **один и тот же объект**, а `==` — что **значения равны**.

```python
a = [1, 2]
b = a
c = [1, 2]

print(a == c, a is c)
print(a == b, a is b)
print(id(a) == id(b), id(a) == id(c))
```

```warn
Через `is` сравнивают с `None` (`if x is None`). Для чисел и строк используй `==`: из-за внутренней оптимизации `is` иногда «случайно» даёт `True`, а иногда нет.
```

## Изменяемые и неизменяемые

| Неизменяемые | Изменяемые |
| --- | --- |
| `int`, `float`, `bool`, `str`, `tuple`, `frozenset` | `list`, `dict`, `set`, большинство своих объектов |

Неизменяемый объект нельзя поправить на месте — «изменение» создаёт новый. Изменяемый меняется, а его `id` остаётся прежним.

```python
s = "кот"
t = s
s += "ик"
print(s, t)

nums = [1]
other = nums
nums += [2]
print(nums, other)
```

Один и тот же `+=` ведёт себя по-разному: для строки он создал новый объект, а список изменил на месте.

```predict
a = [1, 2]
b = a
a += [3]
a = a + [4]
print(a, b)
--- explain
`a += [3]` меняет список на месте, и `b` это видит. А `a + [4]` создаёт новый список, и ярлык `a` переклеивается на него, `b` остаётся со старым.
```

## Аргументы функций

В функцию тоже передаётся ярлык на тот же объект. Изменения на месте видны снаружи, а новое присваивание — нет:

```python
def mutate(items):
    items.append("новое")

def reassign(items):
    items = ["другое"]

data = ["старое"]
mutate(data)
reassign(data)
print(data)
```

## Копии: поверхностная и глубокая

Копию списка делают `list(x)`, `x[:]` или `x.copy()`. Но это **поверхностная** копия: новый внешний список, а внутри те же объекты.

```python
import copy

grid = [[0, 0], [0, 0]]
shallow = grid.copy()
deep = copy.deepcopy(grid)

grid[0][0] = 9
grid.append([1, 1])

print("grid   ", grid)
print("shallow", shallow)
print("deep   ", deep)
```

`shallow` не увидел новую строку, но увидел девятку внутри старой. `deepcopy` скопировал всё до самого дна.

Та же ловушка прячется в умножении списка:

```python
bad = [[0] * 3] * 2
bad[0][0] = 1
print(bad)

good = [[0] * 3 for _ in range(2)]
good[0][0] = 1
print(good)
```

## Изменяемое значение по умолчанию

Значения по умолчанию вычисляются **один раз** — когда создаётся функция. Список-умолчание становится общим для всех вызовов:

```python
def add_bad(item, basket=[]):
    basket.append(item)
    return basket

print(add_bad("яблоко"))
print(add_bad("груша"))

def add_good(item, basket=None):
    if basket is None:
        basket = []
    basket.append(item)
    return basket

print(add_good("яблоко"))
print(add_good("груша"))
```

```tip
Правило: по умолчанию ставь `None`, а список или словарь создавай внутри функции.
```

```predict
t = ([1], 2)
try:
    t[0] += [9]
except TypeError:
    print("ошибка")
print(t)
--- explain
`+=` сначала меняет список внутри на месте, а потом пытается заново положить результат в `t[0]`, и вот это кортеж запрещает. Ошибка есть, но список уже изменился.
```

```quiz
? Что выведет код: `x = [1]; y = x; y = y + [2]; print(x)`?
+ `[1]`
- `[1, 2]`
- `[2]`
> `y + [2]` создаёт новый список, и ярлык `y` переклеивается на него. `x` не меняется. А вот `y += [2]` изменил бы общий список.
```

```quiz
? Что верно про `t = ([1], 2)`?
- Ничего внутри изменить нельзя
+ `t[0].append(3)` сработает
- `t[1] = 5` сработает
> Кортеж не даёт заменить свои элементы, но если элемент сам изменяемый, его можно менять.
```

```exercise
# Не трогай оригинал
Напиши функцию `with_item(items, item)`, которая возвращает **новый** список: все элементы `items` плюс `item` в конце. Переданный список не должен измениться.
--- starter
def with_item(items, item):
    items.append(item)
    return items
--- tests
src = [1, 2]
res = with_item(src, 3)
assert res == [1, 2, 3], "with_item([1, 2], 3) → [1, 2, 3]"
assert src == [1, 2], "Исходный список не изменился"
assert res is not src, "Возвращается новый список"
empty = []
assert with_item(empty, "a") == ["a"] and empty == [], "Работает и с пустым списком"
--- solution
def with_item(items, item):
    return items + [item]
--- hint
Сложение списков `+` создаёт новый список. Метод `append` меняет существующий.
```

```exercise
# Почини журнал
Функция `log(message, journal)` должна добавлять сообщение в журнал и возвращать его. Если журнал не передан, должен создаваться **новый пустой** список. Сейчас вызовы без журнала накапливают чужие сообщения — исправь.
--- starter
def log(message, journal=[]):
    journal.append(message)
    return journal
--- tests
assert log("старт") == ["старт"], "Первый вызов → ['старт']"
assert log("стоп") == ["стоп"], "Второй вызов не помнит первый"
mine = ["a"]
res = log("b", mine)
assert res is mine and mine == ["a", "b"], "Переданный журнал дополняется"
empty = []
assert log("x", empty) is empty, "Даже пустой переданный журнал нужно использовать"
--- solution
def log(message, journal=None):
    if journal is None:
        journal = []
    journal.append(message)
    return journal
--- hint
Поставь по умолчанию `None` и проверяй именно `is None`: пустой список тоже считается «ложным».
```

```exercise
# Черновик заказа
Заказ — это словарь вида `{"id": 1, "items": [{"name": "чай", "qty": 2}]}`. Напиши функцию `change_qty(order, name, qty)`: она возвращает **новый** заказ, где у товара `name` количество равно `qty`. Если `qty` равно `0`, товар удаляется. Исходный заказ, включая вложенные словари и список, должен остаться прежним.
--- starter
def change_qty(order, name, qty):
    draft = order.copy()
    for item in draft["items"]:
        if item["name"] == name:
            item["qty"] = qty
    return draft
--- tests
import copy
order = {"id": 7, "items": [{"name": "чай", "qty": 2}, {"name": "мёд", "qty": 1}]}
before = copy.deepcopy(order)
new = change_qty(order, "чай", 5)
assert new["items"][0] == {"name": "чай", "qty": 5}, "Количество чая стало 5"
assert new["id"] == 7 and new["items"][1] == {"name": "мёд", "qty": 1}, "Остальное сохранилось"
assert order == before, "Исходный заказ не изменился"
gone = change_qty(order, "чай", 0)
assert gone["items"] == [{"name": "мёд", "qty": 1}], "qty = 0 удаляет товар"
assert order == before, "Удаление тоже не трогает оригинал"
same = change_qty(order, "кофе", 3)
assert same == before, "Нет такого товара — заказ такой же"
same["items"][0]["qty"] = 100
assert order == before, "Правки черновика не затрагивают оригинал"
assert change_qty({"id": 1, "items": []}, "чай", 1) == {"id": 1, "items": []}, "Пустой заказ остаётся пустым"
--- solution
import copy

def change_qty(order, name, qty):
    draft = copy.deepcopy(order)
    for item in draft["items"]:
        if item["name"] == name:
            item["qty"] = qty
    draft["items"] = [i for i in draft["items"] if i["qty"] > 0]
    return draft
--- hint
`order.copy()` копирует только внешний словарь. Нужна `copy.deepcopy`. Удалять элементы удобнее, собрав новый список без них.
```

```exercise bug
# Найди баг: поле для игры
Функция `make_board(n)` должна возвращать поле `n` на `n` из нулей, а `new_player(name, items=None)` — словарь `{"name": ..., "items": [...]}`, где у каждого игрока свой список вещей. Сейчас отметка в одной клетке появляется сразу во всей колонке, а предметы игроков смешиваются. Найди две ошибки.
--- starter
def make_board(n):
    return [[0] * n] * n

def new_player(name, items=[]):
    return {"name": name, "items": items}
--- tests
b = make_board(3)
b[0][1] = 1
assert b == [[0, 1, 0], [0, 0, 0], [0, 0, 0]], "Отметка попала только в одну клетку"
assert make_board(0) == [], "Поле 0 на 0 пустое"
p1 = new_player("Аня")
p1["items"].append("меч")
p2 = new_player("Бек")
assert p2["items"] == [], "У нового игрока пустой список вещей"
bag = ["щит"]
p3 = new_player("Вера", bag)
assert p3["items"] == ["щит"], "Переданный список используется"
--- solution
def make_board(n):
    return [[0] * n for _ in range(n)]

def new_player(name, items=None):
    if items is None:
        items = []
    return {"name": name, "items": items}
--- hint
`[[0] * n] * n` повторяет одну и ту же строку `n` раз. А значение по умолчанию создаётся один раз при объявлении функции.
```
