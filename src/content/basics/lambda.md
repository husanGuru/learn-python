---
title: "Лямбда-функции"
xp: 20
minutes: 10
---

Иногда нужна крошечная функция на одно выражение, которую используют ровно в одном месте. Писать ради неё полноценный `def` с именем лень. Для этого есть **лямбда** — анонимная функция.

```python
def double(x):
    return x * 2

double_l = lambda x: x * 2

print(double(5))
print(double_l(5))
```

Синтаксис: `lambda параметры: выражение`. Выражение вычисляется и **автоматически возвращается**, слова `return` нет. Параметров может быть сколько угодно, а может не быть совсем:

```python
add = lambda a, b: a + b
hello = lambda: "Привет!"
check = lambda n: "чётное" if n % 2 == 0 else "нечётное"

print(add(2, 3))
print(hello())
print(check(7))
```

```warn
В лямбде допустимо только одно выражение: никаких присваиваний, циклов и нескольких строк. Если логика не влезает в одну короткую строку, пиши обычный `def`. И не присваивай лямбду переменной ради красоты: для именованной функции `def` читается лучше.
```

## Главное применение: key=

Лямбды живут там, где функцию надо **передать** другой функции. Самый частый случай — параметр `key` у `sorted`, `max`, `min`. Он говорит, **по какому признаку** сравнивать элементы:

```python
words = ["яблоко", "кот", "арбуз", "слон", "я"]

print(sorted(words))
print(sorted(words, key=lambda w: len(w)))
print(sorted(words, key=lambda w: len(w), reverse=True))
```

Для каждого элемента `key` вычисляет значение, и сравнение идёт уже по этим значениям.

Особенно удобно со сложными данными. Допустим, список студентов — это список кортежей:

```python
students = [("Аня", 85), ("Борис", 92), ("Вика", 78)]

print(sorted(students, key=lambda s: s[1]))
print(max(students, key=lambda s: s[1]))
print(min(students, key=lambda s: s[1])[0])
```

То же со словарями:

```python
products = [
    {"name": "Ручка", "price": 30},
    {"name": "Тетрадь", "price": 120},
    {"name": "Линейка", "price": 45},
]

cheapest = min(products, key=lambda p: p["price"])
print(cheapest["name"])

for p in sorted(products, key=lambda p: p["price"], reverse=True):
    print(p["name"], p["price"])
```

```tip
Чтобы отсортировать по нескольким признакам, верни из `key` кортеж: `key=lambda p: (p["city"], -p["age"])` сначала сортирует по городу, а внутри города — по убыванию возраста.
```

## map и filter

Две встроенные функции тоже принимают другую функцию. `map(f, items)` применяет `f` к каждому элементу, `filter(f, items)` оставляет те, для которых `f` вернула истину. Оба возвращают ленивый объект, поэтому результат оборачивают в `list()`:

```python
nums = [1, 2, 3, 4, 5, 6]

squares = list(map(lambda n: n ** 2, nums))
evens = list(filter(lambda n: n % 2 == 0, nums))

print(squares)
print(evens)
```

```info
На практике `map` и `filter` с лямбдами пишут редко: для этого в Python есть генераторы списков вроде `[n ** 2 for n in nums]`. Они короче и читаются лучше. Мы изучим их чуть позже, а пока знай, что `map`/`filter` встречаются в чужом коде. А вот `key=lambda ...` остаётся самым живым применением лямбд.
```

```predict
pairs = [(1, "b"), (2, "a"), (3, "b")]
print(sorted(pairs, key=lambda p: p[1]))
--- explain
Сортировка идёт по второму элементу: сначала `"a"`, потом две пары с `"b"`. Сортировка в Python устойчивая: равные по ключу элементы остаются в исходном порядке, поэтому `(1, "b")` стоит перед `(3, "b")`.
```

```predict
nums = [1, 2, 3, 4]
print(max(nums, key=lambda n: -n))
print(list(map(lambda n: n % 3, nums)))
--- explain
`max` с ключом `-n` ищет элемент с наибольшим `-n`, то есть наименьшее число: `1`. А `map` применяет `n % 3` к каждому: остатки `1, 2, 0, 1`.
```

```quiz
? Что вернёт `(lambda x, y: x * y)(3, 4)`?
- `7`
+ `12`
- Саму функцию
> Лямбда вызывается сразу в скобках с аргументами 3 и 4, результат выражения `3 * 4` и возвращается.
```

```quiz
? Что выведет `sorted(["bb", "a", "ccc"], key=lambda s: -len(s))`?
- `['a', 'bb', 'ccc']`
+ `['ccc', 'bb', 'a']`
- `['bb', 'a', 'ccc']`
> Ключ `-len(s)` для длинных строк меньше, поэтому они идут первыми.
```

```quiz
? Что делает `max(items, key=...)`?
- Возвращает максимальное значение ключа
+ Возвращает элемент, у которого значение ключа максимально
- Сортирует элементы
> `key` лишь задаёт критерий сравнения. Результат — сам элемент из исходной коллекции.
```

```exercise
# Квадрат
Запиши в переменную `square` лямбду, которая возводит число в квадрат. Используй `lambda`.
--- starter
square = None
--- tests
assert square(3) == 9, "square(3) возвращает 9"
assert square(-4) == 16, "square(-4) возвращает 16"
assert square(0) == 0, "square(0) возвращает 0"
assert "lambda" in _code, "Нужно использовать lambda"
--- solution
square = lambda x: x ** 2
--- hint
Форма записи: `square = lambda x: ...`, после двоеточия идёт выражение с `x`.
```

```exercise bug
# Топ-3 по цене
Функция `top3(products)` должна вернуть **названия** трёх самых дорогих товаров, начиная с самого дорогого. Если товаров меньше трёх, вернуть сколько есть. Сейчас порядок получается неправильный. Найди и исправь две ошибки.
--- starter
def top3(products):
    ordered = sorted(products, key=lambda p: p["name"])
    names = []
    for p in ordered[:3]:
        names.append(p["name"])
    return names
--- tests
shop = [
    {"name": "Ручка", "price": 30},
    {"name": "Тетрадь", "price": 120},
    {"name": "Линейка", "price": 45},
    {"name": "Блокнот", "price": 150},
    {"name": "Ластик", "price": 10},
]
assert top3(shop) == ["Блокнот", "Тетрадь", "Линейка"], "Три самых дорогих: Блокнот, Тетрадь, Линейка"
assert top3(shop[:2]) == ["Тетрадь", "Ручка"], "Товаров меньше трёх — вернуть оба, дорогой первым"
assert top3([]) == [], "Пустой список — пустой результат"
assert [p["name"] for p in shop][0] == "Ручка", "Исходный список менять нельзя"
--- solution
def top3(products):
    ordered = sorted(products, key=lambda p: p["price"], reverse=True)
    names = []
    for p in ordered[:3]:
        names.append(p["name"])
    return names
--- hint
Сортировать нужно по цене (`p["price"]`), а не по названию, и по убыванию — добавь `reverse=True`.
```

```exercise
# Самое длинное слово
Напиши функцию `longest(words)`, которая возвращает самое длинное слово из списка. Если таких несколько, верни первое из них. Для пустого списка верни `None`. Используй `max` с `key`.
--- starter
def longest(words):
    return None
--- tests
assert longest(["кот", "слон", "муха"]) == "слон", "Из «кот», «слон», «муха» самое длинное — «слон»"
assert longest(["a", "bb", "cc"]) == "bb", "При равной длине берётся первое слово"
assert longest(["одно"]) == "одно", "Одно слово — оно и есть ответ"
assert longest([]) is None, "Для пустого списка вернуть None"
assert "key" in _code, "Используй параметр key"
--- solution
def longest(words):
    if not words:
        return None
    return max(words, key=lambda w: len(w))
--- hint
`max(words, key=len)` уже работает по длине. Не забудь отдельно обработать пустой список, иначе будет ошибка.
```

```exercise
# Рейтинг по баллам
Дан список кортежей `(имя, баллы)`. Напиши функцию `ranking(players)`, которая возвращает список **имён**, отсортированных по баллам по убыванию. При равных баллах имена идут по алфавиту. Исходный список не меняй.
--- starter
def ranking(players):
    return []
--- tests
data = [("Аня", 50), ("Боря", 70), ("Вика", 50)]
assert ranking(data) == ["Боря", "Аня", "Вика"], "Боря первый, Аня и Вика с равными баллами по алфавиту"
assert data == [("Аня", 50), ("Боря", 70), ("Вика", 50)], "Исходный список не изменился"
assert ranking([]) == [], "Пустой список даёт пустой результат"
assert ranking([("Яна", 1)]) == ["Яна"], "Один игрок"
assert ranking([("Б", 5), ("А", 5), ("В", 9)]) == ["В", "А", "Б"], "Ничья разрешается по алфавиту"
--- solution
def ranking(players):
    ordered = sorted(players, key=lambda p: (-p[1], p[0]))
    names = []
    for name, score in ordered:
        names.append(name)
    return names
--- hint
В `key` верни кортеж `(-баллы, имя)`: минус даёт убывание по баллам, а имя разрешает ничьи. Имена потом достань циклом `for` и `append`.
```

```exercise
# Самый дорогой в категории
Дан список словарей-товаров с ключами `name`, `category`, `price`. Напиши функцию `priciest(products, category)`, которая возвращает **название** самого дорогого товара в указанной категории или `None`, если товаров такой категории нет. Подсказка: сначала отфильтруй, потом `max` с `key`.
--- starter
def priciest(products, category):
    return None
--- tests
shop = [
    {"name": "Ручка", "category": "канцелярия", "price": 30},
    {"name": "Яблоко", "category": "еда", "price": 20},
    {"name": "Блокнот", "category": "канцелярия", "price": 150},
    {"name": "Хлеб", "category": "еда", "price": 45},
]
assert priciest(shop, "канцелярия") == "Блокнот", "Самый дорогой в канцелярии — Блокнот"
assert priciest(shop, "еда") == "Хлеб", "Самый дорогой в еде — Хлеб"
assert priciest(shop, "техника") is None, "Нет такой категории — None"
assert priciest([], "еда") is None, "Пустой список товаров — None"
assert priciest([{"name": "Гвоздь", "category": "быт", "price": 1}], "быт") == "Гвоздь", "Единственный товар категории"
--- solution
def priciest(products, category):
    items = []
    for p in products:
        if p["category"] == category:
            items.append(p)
    if not items:
        return None
    return max(items, key=lambda p: p["price"])["name"]
--- hint
Собери в новый список товары нужной категории в цикле. Если он пуст, верни `None`, иначе `max(items, key=...)` вернёт нужный словарь, и из него берётся `["name"]`.
```
