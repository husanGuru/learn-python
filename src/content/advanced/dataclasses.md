---
title: "dataclasses"
xp: 25
minutes: 15
---

Многие классы нужны, чтобы просто держать данные: товар, точка, пользователь. И каждый раз приходится писать одно и то же: `__init__`, который копирует аргументы в `self`, потом `__repr__`, потом `__eq__`. Декоратор `@dataclass` из стандартной библиотеки пишет всё это за тебя.

```python
class OldProduct:
    def __init__(self, name, price):
        self.name = name
        self.price = price

print(OldProduct("Чай", 90))
print(OldProduct("Чай", 90) == OldProduct("Чай", 90))
```

Вывод непонятный, а два одинаковых товара «не равны». Теперь то же самое через dataclass:

```python
from dataclasses import dataclass

@dataclass
class Product:
    name: str
    price: int
    count: int = 1

tea = Product("Чай", 90)
print(tea)
print(tea == Product("Чай", 90))
print(tea.price * tea.count)
```

## Что за двоеточия?

Запись `name: str` — это **аннотация типа**: подсказка, какое значение здесь ожидается. По аннотациям `@dataclass` находит поля. Строка без аннотации полем не считается.

Важно: Python аннотации **не проверяет**. Это подсказка для людей и редактора кода:

```python
from dataclasses import dataclass

@dataclass
class Point:
    x: int
    y: int

print(Point("раз", [2]))  # никакой ошибки
```

Поля со значениями по умолчанию, как и параметры функций, должны идти после обязательных.

## default_factory: списки и словари

Написать `tags: list = []` нельзя: один список достался бы всем объектам. Dataclass это замечает и ругается сразу:

```python error
from dataclasses import dataclass

@dataclass
class Note:
    text: str
    tags: list = []
```

Вместо готового значения передай **функцию, которая его создаёт**:

```python
from dataclasses import dataclass, field

@dataclass
class Note:
    text: str
    tags: list = field(default_factory=list)

a = Note("купить хлеб")
b = Note("позвонить")
a.tags.append("дом")
print(a)
print(b)
```

## __post_init__: проверки и вычисления

`__init__` уже написан за нас. Если после него нужно что-то проверить или досчитать, определи метод `__post_init__`. Поле с `field(init=False)` не попадает в аргументы конструктора:

```python
from dataclasses import dataclass, field

@dataclass
class Line:
    price: int
    qty: int
    total: int = field(init=False)

    def __post_init__(self):
        if self.qty < 1:
            raise ValueError("Количество должно быть не меньше 1")
        self.total = self.price * self.qty

print(Line(50, 3))
```

## frozen: объект, который нельзя изменить

`@dataclass(frozen=True)` запрещает присваивать поля после создания. Такой объект к тому же можно класть в множество и использовать ключом словаря:

```python
from dataclasses import dataclass, replace

@dataclass(frozen=True)
class Point:
    x: int
    y: int

p = Point(1, 2)
moved = replace(p, x=10)  # новая копия с другим x
print(p, moved)
print(len({Point(1, 2), Point(1, 2)}))
```

```python error
from dataclasses import dataclass

@dataclass(frozen=True)
class Point:
    x: int

p = Point(1)
p.x = 5
```

## order: сравнение и сортировка

С `order=True` объекты сравниваются как кортежи своих полей: сначала первое поле, при равенстве второе и так далее.

```python
from dataclasses import dataclass, asdict

@dataclass(order=True)
class Version:
    major: int
    minor: int

versions = [Version(2, 0), Version(1, 9), Version(1, 10)]
print(sorted(versions))
print(max(versions))
print(asdict(versions[0]))
```

```tip
Порядок объявления полей влияет на сортировку. Если не хочешь, чтобы поле участвовало в сравнении, объяви его так: `note: str = field(default="", compare=False)`.
```

```predict
from dataclasses import dataclass, field

@dataclass
class C:
    items: list = field(default_factory=list)

a = C()
b = C()
a.items.append(1)
print(b.items, a == b)
--- explain
У каждого объекта свой список, поэтому у `b` он пуст. Сравнение сравнивает поля: `[1]` и `[]` — разные, значит `False`.
```

```predict
from dataclasses import dataclass

@dataclass(order=True)
class V:
    major: int
    minor: int

print(V(1, 10) < V(1, 9), V(2, 0) > V(1, 99))
--- explain
Сравнение идёт как у кортежей: `(1, 10)` против `(1, 9)` — при равном `major` решает `minor`, и `10 > 9`, поэтому первое `False`. Во втором случае уже `major` решает всё: `2 > 1`, то есть `True`.
```

```quiz
? Что делает `@dataclass` с аннотацией `price: int`, если передать строку `"сто"`?
- Выбросит `TypeError`
- Преобразует строку в число
+ Ничего: сохранит строку как есть
> Аннотации не проверяются во время выполнения. Проверки пиши сам, например в `__post_init__`.
```

```quiz
? Как объявить поле, у которого по умолчанию пустой список?
- `items: list = []`
+ `items: list = field(default_factory=list)`
- `items: list = field(default=list)`
> `default_factory` вызывает `list()` для каждого нового объекта. Вариант с `default=list` положил бы в поле сам тип `list`.
```

```exercise
# Книга
Создай dataclass `Book` с полями `title`, `author` (строки) и `pages` (число, по умолчанию `100`). Добавь метод `is_long()`, который возвращает `True`, если страниц больше 300.
--- starter
from dataclasses import dataclass

class Book:
    pass
--- tests
b = Book("Дюна", "Герберт", 700)
assert (b.title, b.author, b.pages) == ("Дюна", "Герберт", 700), "Поля title, author, pages сохраняются"
assert Book("a", "b").pages == 100, "pages по умолчанию 100"
assert Book("a", "b", 5) == Book("a", "b", 5), "Одинаковые книги равны"
assert Book("a", "b", 5) != Book("a", "b", 6), "Разные книги не равны"
assert "Дюна" in repr(b), "repr показывает название"
assert b.is_long() is True, "700 страниц — длинная"
assert Book("a", "b", 300).is_long() is False, "Ровно 300 — ещё не длинная"
assert Book("a", "b", 301).is_long() is True, "301 — длинная"
--- solution
from dataclasses import dataclass

@dataclass
class Book:
    title: str
    author: str
    pages: int = 100

    def is_long(self):
        return self.pages > 300
--- hint
Поставь `@dataclass` над классом и перечисли поля с аннотациями. Метод пишется как в обычном классе.
```

```exercise
# Таблица рекордов
Создай dataclass `Score` с `order=True` и полями `points`, `name` (именно в таком порядке). Напиши функцию `top(scores, n)`, которая возвращает список из `n` лучших результатов по убыванию. Исходный список менять нельзя.
--- starter
from dataclasses import dataclass

@dataclass
class Score:
    points: int
    name: str

def top(scores, n):
    pass
--- tests
data = [Score(50, "Аня"), Score(90, "Бек"), Score(70, "Вера")]
assert top(data, 2) == [Score(90, "Бек"), Score(70, "Вера")], "Два лучших: Бек и Вера"
assert data[0] == Score(50, "Аня"), "Исходный список не изменён"
assert top(data, 10) == [Score(90, "Бек"), Score(70, "Вера"), Score(50, "Аня")], "n больше длины — все по убыванию"
assert top(data, 0) == [], "top(..., 0) → []"
assert top([], 3) == [], "Пустой список → []"
assert Score(1, "я") < Score(2, "а"), "Сначала сравниваются очки"
--- solution
from dataclasses import dataclass

@dataclass(order=True)
class Score:
    points: int
    name: str

def top(scores, n):
    return sorted(scores, reverse=True)[:n]
--- hint
С `order=True` объекты можно сортировать обычным `sorted`. Добавь `reverse=True` и возьми срез.
```

```order
# Свой dataclass
Расставь строки так, чтобы программа напечатала `Point(x=1, y=2)`.
--- lines
from dataclasses import dataclass
@dataclass
class Point:
    x: int
    y: int
print(Point(1, 2))
--- explain
Сначала импорт, затем декоратор прямо над классом, потом поля в порядке `x`, `y` (в этом порядке они идут в конструктор), и в конце — печать.
```

```exercise
# Корзина покупок
Сделай два dataclass. `Item` — неизменяемый (`frozen=True`): `name`, `price`, `qty` (по умолчанию `1`). В `__post_init__` выбрасывай `ValueError`, если `price < 0` или `qty < 1`. `Cart`: поле `items` — по умолчанию пустой список. Методы: `add(item)` добавляет товар, `total()` возвращает сумму `price * qty`, `most_expensive()` возвращает название товара с самой большой ценой за штуку или `None` для пустой корзины.
--- starter
from dataclasses import dataclass, field

@dataclass
class Item:
    name: str
    price: int
    qty: int = 1

class Cart:
    pass
--- tests
c = Cart()
assert c.items == [], "Новая корзина пуста"
assert c.total() == 0, "Сумма пустой корзины — 0"
assert c.most_expensive() is None, "В пустой корзине нет самого дорогого"
c.add(Item("хлеб", 40, 2))
c.add(Item("сыр", 300))
c.add(Item("вода", 20, 20))
assert c.total() == 780, "40*2 + 300 + 20*20 = 780"
assert c.most_expensive() == "сыр", "Самый дорогой за штуку — сыр"
assert Cart().items == [], "У каждой корзины свой список"
def fails(action, error):
    try:
        action()
    except error:
        return True
    return False
assert fails(lambda: Item("x", -1), ValueError), "Отрицательная цена → ValueError"
assert fails(lambda: Item("x", 5, 0), ValueError), "qty = 0 → ValueError"
assert Item("подарок", 0).price == 0, "Цена 0 допустима"
assert fails(lambda: setattr(Item("x", 1), "price", 2), AttributeError), "Item должен быть frozen"
--- solution
from dataclasses import dataclass, field

@dataclass(frozen=True)
class Item:
    name: str
    price: int
    qty: int = 1

    def __post_init__(self):
        if self.price < 0 or self.qty < 1:
            raise ValueError("Некорректный товар")

@dataclass
class Cart:
    items: list = field(default_factory=list)

    def add(self, item):
        self.items.append(item)

    def total(self):
        return sum(i.price * i.qty for i in self.items)

    def most_expensive(self):
        if not self.items:
            return None
        return max(self.items, key=lambda i: i.price).name
--- hint
Список по умолчанию задаётся через `field(default_factory=list)`. Для поиска дорогого товара пригодится `max` с `key`.
```
