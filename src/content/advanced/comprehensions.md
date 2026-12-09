---
title: Генераторы списков, словарей и множеств
xp: 25
minutes: 12
---

Очень часто в программе нужно взять одну коллекцию и сделать из неё другую: возвести числа в квадрат, оставить только взрослых, посчитать длины слов. Обычно это выглядит так: пустой список, цикл, `append`.

```python
numbers = [1, 2, 3, 4, 5]

squares = []
for n in numbers:
    squares.append(n * n)

print(squares)
```

В Python есть запись короче: **генератор списка** (list comprehension). Всё то же самое, но одной строкой:

```python
numbers = [1, 2, 3, 4, 5]
squares = [n * n for n in numbers]
print(squares)
```

Читается почти как фраза: «`n * n` для каждого `n` из `numbers`». Сначала пишем, **что** положить в новый список, потом — **откуда** брать элементы.

## Фильтр: if в конце

Чтобы взять не все элементы, добавь условие после цикла:

```python
numbers = [5, 12, 7, 20, 3, 18]

big = [n for n in numbers if n > 10]
even_squares = [n * n for n in numbers if n % 2 == 0]

print(big)
print(even_squares)
```

Если же нужно не отбросить элемент, а **выбрать одно из двух значений**, используй `a if условие else b` — он стоит **перед** `for`:

```python
marks = [95, 40, 73, 55]
result = ["зачёт" if m >= 60 else "незачёт" for m in marks]
print(result)
```

```warn
Не путай два `if`. После `for` — это фильтр (без `else`). Перед `for` — это выбор значения (`else` обязателен). Количество элементов меняет только фильтр.
```

## Два цикла и вложенность

Циклов может быть несколько. Они идут в том же порядке, в каком ты написал бы их обычным кодом: внешний первым.

```python
sizes = ["S", "M"]
colors = ["белый", "чёрный"]

variants = [f"{c} {s}" for c in colors for s in sizes]
print(variants)

matrix = [[1, 2], [3, 4], [5, 6]]
flat = [x for row in matrix for x in row]
print(flat)
```

## Словари и множества

С фигурными скобками получаются словарь или множество. Для словаря пишем пару `ключ: значение`:

```python
words = ["кот", "жираф", "слон"]

lengths = {w: len(w) for w in words}
print(lengths)

prices = {"хлеб": 5, "сыр": 40, "икра": 300}
cheap = {name: price for name, price in prices.items() if price < 100}
print(cheap)
```

Без двоеточия это **множество** — повторы исчезают сами:

```python
emails = ["a@mail.ru", "b@gmail.com", "c@mail.ru"]
domains = {e.split("@")[1] for e in emails}
print(domains)
```

## Выражение-генератор

Если результат нужен только для того, чтобы тут же его посчитать, список можно не создавать. Передай выражение прямо в `sum`, `max`, `any` или `all`:

```python
prices = [120, 80, 45]
print(sum(p * 2 for p in prices))
print(any(p > 100 for p in prices))
print(all(p > 50 for p in prices))
```

```tip
Генератор списка хорош, пока читается с одного взгляда. Если в нём три цикла и два условия — напиши обычный цикл. Короче не всегда значит понятнее. И не используй его ради побочных действий вроде `print` — для этого есть `for`.
```

```predict
x = 10
squares = [x * x for x in range(3)]
print(x, squares)
--- explain
Переменная цикла внутри генератора списка живёт в собственной области видимости и не «протекает» наружу, поэтому внешний `x` остался `10`.
```

```predict
pairs = [(i, j) for i in range(3) for j in range(i)]
print(len(pairs), pairs[0])
--- explain
Циклы идут как во вложенном коде: внешний `i`, внутри него `j in range(i)`. Пары: `(1, 0)`, `(2, 0)`, `(2, 1)` — всего три, первая из них `(1, 0)`.
```

```quiz
? Что выведет `print([x * 2 for x in range(5) if x > 2])`?
- `[0, 2, 4, 6, 8]`
+ `[6, 8]`
- `[3, 4]`
> `range(5)` даёт 0…4, фильтр оставляет 3 и 4, а в список кладётся `x * 2`.
```

```quiz
? Что получится из `{len(w) for w in ["да", "нет", "ок"]}`?
- `[2, 3, 2]`
- `{"да": 2, "нет": 3, "ок": 2}`
+ `{2, 3}`
> Фигурные скобки без двоеточия создают множество, поэтому одинаковая длина 2 остаётся один раз.
```

```exercise
# Квадраты чётных
Напиши функцию `even_squares(numbers)`, которая возвращает список квадратов только чётных чисел, в исходном порядке. Используй генератор списка.
--- starter
def even_squares(numbers):
    return []
--- tests
assert even_squares([1, 2, 3, 4]) == [4, 16], "even_squares([1, 2, 3, 4]) → [4, 16]"
assert even_squares([]) == [], "Пустой список → пустой список"
assert even_squares([7, 9]) == [], "Нет чётных — пустой список"
assert even_squares([-6, 0, 5, 10]) == [36, 0, 100], "Работает с нулём и отрицательными"
assert ".append" not in _code, "Обойдись без append — используй генератор списка"
--- solution
def even_squares(numbers):
    return [n * n for n in numbers if n % 2 == 0]
--- hint
Форма такая: `[что for n in numbers if условие]`. Чётность проверяется через `n % 2 == 0`.
```

```exercise
# Чистим имена
Из формы регистрации пришли имена с лишними пробелами и в разном регистре, а часть строк пустая. Напиши функцию `clean_names(raw)`: убери пробелы по краям, сделай первую букву заглавной (метод `capitalize()`) и выкинь пустые строки (в том числе состоящие из одних пробелов).
--- starter
def clean_names(raw):
    return raw
--- tests
assert clean_names(["  анна ", "БОРИС", ""]) == ["Анна", "Борис"], "Пробелы убраны, регистр исправлен, пустое удалено"
assert clean_names(["   ", ""]) == [], "Одни пробелы — это тоже пусто"
assert clean_names([]) == [], "Пустой список → пустой список"
assert clean_names(["eve", " bOB  "]) == ["Eve", "Bob"], "clean_names(['eve', ' bOB  ']) → ['Eve', 'Bob']"
--- solution
def clean_names(raw):
    return [name.strip().capitalize() for name in raw if name.strip()]
--- hint
Пустая строка считается ложью, поэтому фильтр может быть просто `if name.strip()`.
```

```exercise
# Витрина магазина
Есть словарь `stock` вида `{"товар": (цена, количество)}`. Напиши функцию `showcase(stock, discount)`, которая возвращает новый словарь `{товар: цена_со_скидкой}` только для товаров, которых больше нуля. `discount` — скидка в процентах, цену округли `round(..., 2)`.
--- starter
def showcase(stock, discount):
    return {}
--- tests
shop = {"чай": (100, 5), "кофе": (250, 0), "мёд": (399, 2)}
assert showcase(shop, 10) == {"чай": 90.0, "мёд": 359.1}, "Скидка 10%, кофе нет в наличии"
assert showcase(shop, 0) == {"чай": 100, "мёд": 399}, "Скидка 0% не меняет цены"
assert showcase({}, 50) == {}, "Пустой склад → пустой словарь"
assert showcase({"сок": (99, 1)}, 15) == {"сок": 84.15}, "Цена округляется до двух знаков"
assert shop["чай"] == (100, 5), "Исходный словарь менять нельзя"
--- solution
def showcase(stock, discount):
    return {
        name: round(price * (100 - discount) / 100, 2)
        for name, (price, count) in stock.items()
        if count > 0
    }
--- hint
Пройди по `stock.items()`. Кортеж можно разобрать прямо в цикле: `for name, (price, count) in ...`.
```

```exercise bug
# Метки чисел
Функция `labels(numbers)` должна вернуть для каждого **положительного** числа метку `"чёт"` или `"нечёт"`, в исходном порядке. Ноль и отрицательные числа пропускаются. Сейчас метки перепутаны, а ноль почему-то попадает в результат. Найди ошибки.
--- starter
def labels(numbers):
    return ["чёт" if n % 2 == 1 else "нечёт" for n in numbers if n >= 0]
--- tests
assert labels([1, 2, 3]) == ["нечёт", "чёт", "нечёт"], "labels([1, 2, 3]) → нечёт, чёт, нечёт"
assert labels([0, 4]) == ["чёт"], "Ноль пропускается"
assert labels([-3, -2, 5]) == ["нечёт"], "Отрицательные пропускаются"
assert labels([]) == [], "Пустой список → пустой список"
--- solution
def labels(numbers):
    return ["чёт" if n % 2 == 0 else "нечёт" for n in numbers if n > 0]
--- hint
Проверь условие внутри `if ... else` (какой остаток у чётных?) и границу фильтра в конце: ноль не положительный.
```

```exercise
# Общие теги
У каждой статьи есть список тегов. Напиши функцию `all_tags(articles)`: она получает список списков и возвращает **множество** всех тегов в нижнем регистре.
--- starter
def all_tags(articles):
    return set()
--- tests
assert all_tags([["Python", "web"], ["python", "AI"]]) == {"python", "web", "ai"}, "Регистр не важен, повторов нет"
assert all_tags([]) == set(), "Нет статей — пустое множество"
assert all_tags([[], []]) == set(), "Статьи без тегов — пустое множество"
assert all_tags([["Go"], ["GO"], ["go"]]) == {"go"}, "Три написания — один тег"
--- solution
def all_tags(articles):
    return {tag.lower() for tags in articles for tag in tags}
--- hint
Нужны два `for` внутри фигурных скобок: сначала по статьям, потом по тегам статьи.
```
