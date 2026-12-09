---
title: "Магические методы"
xp: 35
minutes: 17
---

Почему `len()` работает и со строками, и со списками, а `+` складывает и числа, и строки? За этим стоят **магические методы** (dunder-методы, от double underscore): их имена окружены двумя подчёркиваниями. Один такой ты уже знаешь — `__init__`. Определив другие, ты научишь свои объекты вести себя как встроенные.

Ты не вызываешь эти методы напрямую: Python делает это сам, когда видит `print`, `len`, `+`, `==` и так далее.

## __str__ и __repr__

Без них объект печатается невнятно. `__str__` задаёт вид для человека, `__repr__` — для разработчика:

```python
class Point:
    def __init__(self, x, y):
        self.x = x
        self.y = y

    def __str__(self):
        return f"точка ({self.x}, {self.y})"

    def __repr__(self):
        return f"Point({self.x}, {self.y})"

p = Point(1, 2)
print(p)
print(repr(p))
print([p, p])
```

Внутри списка Python использует `__repr__`. Если определить только `__repr__`, он подойдёт и для `print`.

## __eq__: равенство

По умолчанию `==` сравнивает, один ли это объект, а не одинаковы ли данные:

```python
class Plain:
    def __init__(self, n):
        self.n = n

class Smart:
    def __init__(self, n):
        self.n = n

    def __eq__(self, other):
        if not isinstance(other, Smart):
            return NotImplemented
        return self.n == other.n

print(Plain(1) == Plain(1))
print(Smart(1) == Smart(1))
print(Smart(1) == 1)
```

`NotImplemented` означает «я не умею сравнивать с таким типом»: Python попробует другую сторону и в итоге вернёт `False`.

```warn
Если определить `__eq__`, объект перестаёт быть хешируемым: его нельзя положить в множество или сделать ключом словаря, пока не определишь и `__hash__`, например `return hash(self.n)`.
```

## Арифметика и сравнения

`a + b` вызывает `a.__add__(b)`, `a < b` — `a.__lt__(b)`. Зная «меньше», Python уже умеет сортировать:

```python
class Money:
    def __init__(self, amount):
        self.amount = amount

    def __add__(self, other):
        return Money(self.amount + other.amount)

    def __lt__(self, other):
        return self.amount < other.amount

    def __repr__(self):
        return f"Money({self.amount})"

wallet = [Money(50), Money(10), Money(30)]
print(Money(5) + Money(7))
print(sorted(wallet))
print(min(wallet))
```

Без `__add__` сложение просто не сработает:

```python error
class Box:
    pass

Box() + Box()
```

## Свой контейнер

Методы `__len__`, `__getitem__`, `__contains__` и `__iter__` делают объект похожим на коллекцию:

```python
class Deck:
    def __init__(self, cards):
        self.cards = list(cards)

    def __len__(self):
        return len(self.cards)

    def __getitem__(self, index):
        return self.cards[index]

    def __contains__(self, card):
        return card in self.cards

    def __iter__(self):
        return iter(self.cards)

deck = Deck(["туз", "король", "дама"])
print(len(deck))
print(deck[0], deck[-1])
print("дама" in deck)
for card in deck:
    print(card)
```

Объект, у которого `len()` равен 0, считается ложным в `if`, как пустой список.

| Запись | Метод |
|---|---|
| `str(x)`, `print(x)` | `__str__` |
| `x == y` | `__eq__` |
| `x < y` | `__lt__` |
| `x + y` | `__add__` |
| `x * y` | `__mul__` |
| `len(x)` | `__len__` |
| `x[i]` | `__getitem__` |
| `item in x` | `__contains__` |
| `for item in x` | `__iter__` |
| `x()` | `__call__` |

```tip
Не придумывай собственные имена вида `__что_то__`: они зарезервированы за языком. И переопределяй операторы только там, где смысл очевиден: сложить две суммы денег понятно, а двух пользователей — нет.
```

```predict
class P:
    def __init__(self, x):
        self.x = x

    def __repr__(self):
        return f"P({self.x})"

print([P(1)], P(2))
--- explain
Если `__str__` не определён, `print` использует `__repr__`. Внутри списка всегда используется `__repr__`. Итог: `[P(1)] P(2)`.
```

```predict
class Bag:
    def __init__(self, items):
        self.items = items

    def __len__(self):
        return len(self.items)

print(bool(Bag([])), bool(Bag([0])))
--- explain
Если у класса нет `__bool__`, истинность определяет `__len__`: ноль — ложь, всё остальное — истина. В `Bag([0])` лежит один элемент (пусть и `0`), поэтому `True`.
```

```quiz
? Какой метод вызывается при `len(obj)`?
- `__size__`
+ `__len__`
- `__count__`
> `len()` обращается к `__len__`, который должен вернуть неотрицательное целое число.
```

```quiz
? У класса не определён `__eq__`. Что вернёт `A() == A()`?
- `True`
+ `False`
- Ошибку
> По умолчанию объекты равны, только если это один и тот же объект. Здесь их два разных.
```

```exercise
# Красивая книга
Добавь в класс `Book` метод `__str__`, возвращающий строку вида `«Дюна» — Герберт`, и метод `__repr__`, возвращающий строку вида `Book('Дюна', 'Герберт')`.
--- starter
class Book:
    def __init__(self, title, author):
        self.title = title
        self.author = author
--- tests
b = Book("Дюна", "Герберт")
assert str(b) == "«Дюна» — Герберт", "str(book) → «Дюна» — Герберт"
assert repr(b) == "Book('Дюна', 'Герберт')", "repr(book) → Book('Дюна', 'Герберт')"
assert str(Book("Идиот", "Достоевский")) == "«Идиот» — Достоевский", "Работает для любой книги"
assert repr([Book("А", "Б")]) == "[Book('А', 'Б')]", "В списке виден repr"
--- solution
class Book:
    def __init__(self, title, author):
        self.title = title
        self.author = author

    def __str__(self):
        return f"«{self.title}» — {self.author}"

    def __repr__(self):
        return f"Book({self.title!r}, {self.author!r})"
--- hint
Оба метода возвращают строку, а не печатают её. В f-строке `{self.title!r}` добавит кавычки.
```

```order
# Печать точки
Расставь строки так, чтобы программа напечатала `Point(3)`. Объект печатается через свой `__repr__`.
--- lines
class Point:
    def __init__(self, x):
        self.x = x
    def __repr__(self):
        return f"Point({self.x})"
print(Point(3))
--- explain
Класс объявляется целиком раньше, чем используется. Внутри класса `__init__` задаёт атрибут, а `__repr__` его использует. `print` стоит в самом конце.
```

```exercise
# Вектор
Напиши класс `Vector` с координатами `x` и `y`. Поддержи сложение двух векторов (`+`), умножение вектора на число (`v * 3`) и сравнение на равенство (`==`). Операции возвращают новый вектор и не меняют исходные.
--- starter
class Vector:
    def __init__(self, x, y):
        self.x = x
        self.y = y
--- tests
assert Vector(1, 2) == Vector(1, 2), "Векторы с одинаковыми координатами равны"
assert Vector(1, 2) != Vector(2, 1), "Разные координаты — не равны"
assert (Vector(1, 2) == (1, 2)) is False, "Вектор не равен кортежу и не падает с ошибкой"
a = Vector(1, 2)
b = Vector(3, -5)
c = a + b
assert (c.x, c.y) == (4, -3), "(1, 2) + (3, -5) = (4, -3)"
d = a * 3
assert (d.x, d.y) == (3, 6), "(1, 2) * 3 = (3, 6)"
assert (a.x, a.y, b.x, b.y) == (1, 2, 3, -5), "Исходные векторы не изменились"
--- solution
class Vector:
    def __init__(self, x, y):
        self.x = x
        self.y = y

    def __add__(self, other):
        return Vector(self.x + other.x, self.y + other.y)

    def __mul__(self, number):
        return Vector(self.x * number, self.y * number)

    def __eq__(self, other):
        if not isinstance(other, Vector):
            return NotImplemented
        return (self.x, self.y) == (other.x, other.y)
--- hint
Нужны `__add__`, `__mul__` и `__eq__`. В первых двух создавай и возвращай новый `Vector`.
```

```exercise
# Плейлист
Напиши класс `Playlist`. При создании он пустой. Метод `add(title, seconds)` добавляет трек. Поддержи: `len(p)` — число треков; `p[i]` — название трека по индексу; `название in p`; перебор `for` по названиям; `str(p)` — строку вида `2 трек(ов), 5:05` (общая длительность в минутах и секундах, секунды всегда двумя цифрами).
--- starter
class Playlist:
    def __init__(self):
        self.tracks = []

    def add(self, title, seconds):
        self.tracks.append((title, seconds))
--- tests
p = Playlist()
assert len(p) == 0, "Новый плейлист пустой"
assert str(p) == "0 трек(ов), 0:00", "Пустой плейлист → 0 трек(ов), 0:00"
p.add("Заря", 200)
p.add("Ночь", 105)
assert len(p) == 2, "Два трека"
assert p[0] == "Заря" and p[-1] == "Ночь", "p[i] возвращает название"
assert "Ночь" in p, "'Ночь' есть в плейлисте"
assert "День" not in p, "'День' в плейлисте нет"
assert [t for t in p] == ["Заря", "Ночь"], "Перебор даёт названия по порядку"
assert str(p) == "2 трек(ов), 5:05", "305 секунд → 5:05"
assert len(Playlist()) == 0, "У каждого плейлиста свои треки"
--- solution
class Playlist:
    def __init__(self):
        self.tracks = []

    def add(self, title, seconds):
        self.tracks.append((title, seconds))

    def __len__(self):
        return len(self.tracks)

    def __getitem__(self, index):
        return self.tracks[index][0]

    def __contains__(self, title):
        return any(name == title for name, _ in self.tracks)

    def __iter__(self):
        return (name for name, _ in self.tracks)

    def __str__(self):
        total = sum(seconds for _, seconds in self.tracks)
        return f"{len(self)} трек(ов), {total // 60}:{total % 60:02d}"
--- hint
Понадобятся пять методов из таблицы. Минуты — `total // 60`, секунды — `total % 60`, формат `:02d` добавит ведущий ноль.
```
