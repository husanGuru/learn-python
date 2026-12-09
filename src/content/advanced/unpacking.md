---
title: Распаковка и звёздочки
xp: 25
minutes: 12
---

**Распаковка** — это когда элементы коллекции за один шаг раскладываются по переменным. Ты уже видел это с кортежами, но у приёма гораздо больше возможностей.

```python
point = (10, 20)
x, y = point
print(x, y)

a, b, c = "abc"
print(a, b, c)

x, y = y, x
print(x, y)
```

Распаковать можно кортеж, список, строку — всё, по чему можно пройти циклом. Главное условие: переменных столько же, сколько элементов.

```python error
a, b = [1, 2, 3]
```

## Звёздочка: «всё остальное»

Если длина заранее неизвестна, поставь `*` перед одной из переменных. Она заберёт всё лишнее и **всегда будет списком**:

```python
scores = [98, 87, 75, 60, 44]

first, *rest = scores
print(first, rest)

best, *middle, worst = scores
print(best, middle, worst)

head, *tail = [1]
print(head, tail)
```

Значения, которые не нужны, по договорённости называют `_`:

```python
row = "2026-12-08;INFO;server;started"
date, _, source, message = row.split(";")
print(date, source, message)

user = ("Анна", ("Ташкент", "Узбекистан"))
name, (city, _) = user
print(name, city)
```

## Распаковка в цикле

Если элементы — пары или тройки, разбирай их прямо в `for`:

```python
orders = [("Али", 3, 15), ("Мия", 1, 40)]

for name, count, price in orders:
    print(f"{name}: {count * price}")
```

## Звёздочка в вызове функции

`*` перед списком «рассыпает» его на отдельные позиционные аргументы, а `**` перед словарём — на именованные:

```python
def greet(name, city):
    print(f"{name} из города {city}")

args = ["Тимур", "Самарканд"]
greet(*args)

kwargs = {"city": "Бухара", "name": "Лола"}
greet(**kwargs)

nums = [1, 2, 3]
print(nums)
print(*nums)
print(*nums, sep=" + ")
```

Это зеркальная пара к тому, что ты видел в объявлении функций: там `*args` **собирает** аргументы, а при вызове звёздочка их **разбирает**.

## Склеиваем коллекции

Звёздочки работают и внутри скобок:

```python
front = [1, 2]
back = [4, 5]
print([0, *front, 3, *back])

defaults = {"theme": "light", "lang": "ru"}
user = {"theme": "dark"}
settings = {**defaults, **user}
print(settings)
```

При совпадении ключей побеждает тот словарь, что стоит **правее**. Исходные словари не меняются.

```tip
Шаблон «настройки по умолчанию + то, что задал пользователь» — это `{**defaults, **user}`. Для двух словарей есть и короткая запись `defaults | user`.
```

```predict
a, b = 1, 2
a, b = b, a + b
a, b = b, a + b
print(a, b)
--- explain
Правая часть целиком вычисляется до присваивания. Первый шаг: `(2, 3)`, второй: `(3, 5)`.
```

```predict
first, *middle, last = [7, 8]
print(first, middle, last)
--- explain
Для `first` и `last` хватает двух элементов, а звёздочка получает пустой **список** `[]`, а не ошибку и не `None`.
```

```quiz
? Чему равно `b` после `a, *b = (1, 2, 3)`?
- `(2, 3)`
+ `[2, 3]`
- `3`
> Переменная со звёздочкой всегда получает список, даже если распаковывали кортеж.
```

```quiz
? Что получится из `{**{"a": 1, "b": 2}, **{"b": 3}}`?
- `{"a": 1, "b": 2}`
+ `{"a": 1, "b": 3}`
- Ошибку из-за повторного ключа
> Правый словарь перезаписывает значения левого.
```

```exercise
# Первый, середина, последний
Напиши функцию `split_ends(items)`, которая возвращает кортеж `(первый, список_середины, последний)`. Гарантируется, что элементов не меньше двух. Используй распаковку со звёздочкой, без индексов и срезов.
--- starter
def split_ends(items):
    return None
--- tests
assert split_ends([1, 2, 3, 4]) == (1, [2, 3], 4), "split_ends([1, 2, 3, 4]) → (1, [2, 3], 4)"
assert split_ends([7, 8]) == (7, [], 8), "Из двух элементов середина пустая"
assert split_ends("кот") == ("к", ["о"], "т"), "Строки тоже распаковываются"
assert split_ends((5, 6, 7)) == (5, [6], 7), "Середина — всегда список"
assert "[0]" not in _code and "[-1]" not in _code and "[1:" not in _code, "Обойдись без индексов и срезов"
--- solution
def split_ends(items):
    first, *middle, last = items
    return first, middle, last
--- hint
Слева от `=` напиши три имени и поставь звёздочку перед средним.
```

```exercise
# Настройки приложения
Напиши функцию `build_config(defaults, user, **overrides)`, которая возвращает новый словарь. Значения из `user` важнее `defaults`, а именованные аргументы `overrides` важнее всего. Исходные словари менять нельзя.
--- starter
def build_config(defaults, user, **overrides):
    return defaults
--- tests
d = {"lang": "ru", "size": 12, "theme": "light"}
u = {"theme": "dark"}
assert build_config(d, u) == {"lang": "ru", "size": 12, "theme": "dark"}, "user перекрывает defaults"
assert build_config(d, u, size=16) == {"lang": "ru", "size": 16, "theme": "dark"}, "Именованный аргумент важнее"
assert build_config(d, u, theme="blue")["theme"] == "blue", "overrides важнее user"
assert build_config({}, {}) == {}, "Пустые словари → пустой результат"
assert d == {"lang": "ru", "size": 12, "theme": "light"} and u == {"theme": "dark"}, "Исходные словари не меняются"
--- solution
def build_config(defaults, user, **overrides):
    return {**defaults, **user, **overrides}
--- hint
Внутри фигурных скобок можно рассыпать сразу три словаря. Порядок решает, кто победит.
```

```exercise
# Журнал оценок
Каждая строка журнала — это список вида `["Имя", оценка1, оценка2, ...]`, причём оценок может быть сколько угодно, даже ни одной. Напиши функцию `report(rows)`, которая возвращает словарь `{имя: средний_балл}`. Средний балл округли `round(..., 1)`, а без оценок он равен `0`.
--- starter
def report(rows):
    return {}
--- tests
assert report([["Али", 5, 4, 5], ["Мия", 3]]) == {"Али": 4.7, "Мия": 3.0}, "Средние считаются по всем оценкам"
assert report([["Лола"]]) == {"Лола": 0}, "Без оценок — 0"
assert report([]) == {}, "Пустой журнал → пустой словарь"
assert report([["Ян", 2, 3, 4, 5, 5]]) == {"Ян": 3.8}, "Оценок может быть сколько угодно"
--- solution
def report(rows):
    result = {}
    for name, *marks in rows:
        result[name] = round(sum(marks) / len(marks), 1) if marks else 0
    return result
--- hint
Разбирай строку прямо в цикле: `for name, *marks in rows`. Перед делением проверь, не пуст ли список `marks`.
```

```order
# Сумма без первого
Расставь строки так, чтобы программа напечатала первое число и сумму остальных: `4 39`.
--- lines
nums = [4, 8, 15, 16]
first, *rest = nums
total = sum(rest)
print(first, total)
--- explain
Сначала список, потом распаковка (появляется `rest`), затем сумма и только после неё печать.
```

```exercise
# Расставить точки
Дана функция `distance(x1, y1, x2, y2)`. Напиши функцию `path_length(points)`: она получает список точек-кортежей `(x, y)` и возвращает длину ломаной, проходящей по ним по порядку, округлённую `round(..., 2)`. Передавай точки в `distance` через звёздочки.
--- starter
def distance(x1, y1, x2, y2):
    return ((x2 - x1) ** 2 + (y2 - y1) ** 2) ** 0.5

def path_length(points):
    return None
--- tests
assert path_length([(0, 0), (3, 4)]) == 5.0, "Отрезок 3-4-5"
assert path_length([(0, 0), (3, 4), (3, 0)]) == 9.0, "Два отрезка: 5 + 4"
assert path_length([(1, 1)]) == 0, "Одна точка — длина 0"
assert path_length([]) == 0, "Нет точек — длина 0"
assert path_length([(0, 0), (1, 1), (2, 2)]) == 2.83, "Результат округлён до двух знаков"
assert "*" in _code.split("def path_length")[1], "Передай точки в distance через звёздочку"
--- solution
def distance(x1, y1, x2, y2):
    return ((x2 - x1) ** 2 + (y2 - y1) ** 2) ** 0.5

def path_length(points):
    total = 0
    for a, b in zip(points, points[1:]):
        total += distance(*a, *b)
    return round(total, 2)
--- hint
`zip(points, points[1:])` даёт соседние пары точек. А вызов `distance(*a, *b)` превратит две пары в четыре аргумента.
```
