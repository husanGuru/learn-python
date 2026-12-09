---
title: Хеш-таблицы
xp: 30
minutes: 15
---

Почему `d["alice"]` в словаре из миллиона ключей находится так же быстро, как в словаре из трёх? Линейный поиск перебирал бы всё подряд, а бинарному нужны отсортированные данные. Словарь и множество используют третий подход — **хеш-таблицу**: по ключу сразу *вычисляется* место, где лежит значение.

## Хеш-функция

**Хеш-функция** превращает объект в целое число. Одинаковые объекты всегда дают одинаковое число. В Python это встроенная `hash()`:

```python
print(hash(42))
print(hash((1, 2, 3)))
print(hash("кот") == hash("кот"))
print(hash("кот") == hash("кит"))
```

```info
Хеши строк внутри одного запуска программы постоянны, но при новом запуске интерпретатора могут измениться — это защита от атак. Не сохраняй `hash()` в файлы и базы данных.
```

## Корзины

Таблица — это список **корзин**. Номер корзины получают остатком от деления хеша на их количество. Чтобы пример был предсказуемым, напишем свою простую хеш-функцию:

```python
def simple_hash(key):
    return sum(ord(ch) for ch in key)

size = 8
for key in ["кот", "пёс", "ёж", "лиса"]:
    print(key, "-> корзина", simple_hash(key) % size)
```

Чтобы найти ключ, не нужно смотреть все корзины: считаем номер и идём прямо туда. Это в среднем **O(1)**.

## Коллизии

Корзин мало, а ключей бесконечно много, поэтому разные ключи иногда попадают в одну корзину. Это **коллизия**. Наша наивная функция особенно плоха: у слов из тех же букв хеш совпадает.

```python
def simple_hash(key):
    return sum(ord(ch) for ch in key)

print(simple_hash("кот"), simple_hash("ток"), simple_hash("кто"))
```

Самое простое решение — **метод цепочек**: в каждой корзине лежит список пар `[ключ, значение]`.

```python
def bucket_index(key, size):
    return sum(ord(ch) for ch in key) % size

table = [[] for _ in range(4)]
for key, value in [("кот", 1), ("ток", 2), ("ёж", 3)]:
    table[bucket_index(key, 4)].append([key, value])

for i, bucket in enumerate(table):
    print(i, bucket)
```

Если все ключи свалятся в одну корзину, поиск превратится в линейный — **O(n)**. Поэтому хорошая хеш-функция размазывает ключи равномерно, а таблица при заполнении увеличивается и перераскладывает элементы. Python делает это за тебя.

```quiz
? Что такое коллизия в хеш-таблице?
- Ключ не найден в таблице
+ Разные ключи попали в одну и ту же корзину
- Один ключ записали дважды
> Коллизии неизбежны, и таблица умеет с ними жить — например, хранит в корзине несколько пар.
```

```predict
d = {}
d[1] = "int"
d[1.0] = "float"
d[True] = "bool"
print(len(d), d[1])

e = {"a": 1, "b": 2, "c": 3}
del e["a"]
e["a"] = 9
print(list(e))
--- explain
`1`, `1.0` и `True` равны и имеют одинаковый хеш, поэтому это один и тот же ключ: словарь хранит одну запись, значение которой перезаписано последним, `"bool"`. Порядок ключей — порядок вставки: удалённый и заново добавленный `"a"` оказывается в конце.
```

## Что можно сделать ключом

Ключом словаря или элементом множества может быть только **хешируемый** объект. Неизменяемые `int`, `str`, `tuple` (из хешируемых элементов) подходят, а `list`, `dict`, `set` — нет:

```python
seen = {(0, 0), (1, 2)}
print((1, 2) in seen)
```

```python error
seen = set()
seen.add([1, 2])
```

Причина проста: если изменить список, изменится и его «адрес» в таблице, и найти его уже не получится.

## Свои классы: `__eq__` и `__hash__`

По умолчанию два объекта твоего класса равны, только если это один и тот же объект. Если переопределить `__eq__`, нужно определить и `__hash__`, иначе объект станет нехешируемым.

```python
class Point:
    def __init__(self, x, y):
        self.x = x
        self.y = y

    def __eq__(self, other):
        if not isinstance(other, Point):
            return NotImplemented
        return (self.x, self.y) == (other.x, other.y)

    def __hash__(self):
        return hash((self.x, self.y))

points = {Point(1, 2), Point(1, 2), Point(3, 4)}
print(len(points))
print(Point(3, 4) in points)
```

```warn
Главное правило: если `a == b`, то и `hash(a) == hash(b)`. Обратное не обязательно. И не меняй поля, участвующие в хеше, пока объект лежит в словаре или множестве. Удобный вариант — `@dataclass(frozen=True)`: он сам создаёт оба метода.
```

```quiz
? Что из этого **нельзя** использовать как ключ словаря?
- `(1, "a")`
- `"hello"`
+ `(1, [2, 3])`
> Кортеж хешируем, только если хешируемы все его элементы. Список внутри всё портит.
```

```exercise bug
# Баг: равные, но с разным хешем
Товары считаются одинаковыми, если совпадает артикул `sku` (название может отличаться). В классе `Product` это записано в `__eq__`, но множество всё равно не считает такие товары одним. Исправь `__hash__`, чтобы он согласовывался с `__eq__`.
--- starter
class Product:
    def __init__(self, sku, title):
        self.sku = sku
        self.title = title

    def __eq__(self, other):
        if not isinstance(other, Product):
            return NotImplemented
        return self.sku == other.sku

    def __hash__(self):
        return hash((self.sku, self.title))
--- tests
a = Product("A-1", "Чайник")
b = Product("A-1", "Чайник электрический")
c = Product("B-2", "Кружка")
assert a == b, "Одинаковый артикул — равные товары"
assert a != c, "Разные артикулы — разные товары"
assert hash(a) == hash(b), "У равных объектов должен быть одинаковый хеш"
assert len({a, b, c}) == 2, "В множестве два товара"
assert b in {a}, "Поиск в множестве находит равный товар"
stock = {a: 5}
stock[b] = 7
assert len(stock) == 1 and stock[a] == 7, "Ключ словаря с тем же артикулом перезаписывается"
--- solution
class Product:
    def __init__(self, sku, title):
        self.sku = sku
        self.title = title

    def __eq__(self, other):
        if not isinstance(other, Product):
            return NotImplemented
        return self.sku == other.sku

    def __hash__(self):
        return hash(self.sku)
--- hint
В хеш должны входить только те поля, по которым объекты сравниваются в `__eq__`.
```

```exercise
# Пара с нужной суммой
Напиши функцию `has_pair(numbers, target)`: верни `True`, если в списке есть два элемента (на разных позициях), дающие в сумме `target`. Сделай это за один проход с помощью множества.
--- starter
def has_pair(numbers, target):
    pass
--- tests
assert has_pair([2, 7, 11, 15], 9) is True, "2 + 7 = 9"
assert has_pair([1, 2, 3], 7) is False, "Такой пары нет"
assert has_pair([5], 10) is False, "Один элемент нельзя использовать дважды"
assert has_pair([5, 5], 10) is True, "Две пятёрки на разных позициях — это пара"
assert has_pair([], 0) is False, "Пустой список → False"
assert has_pair([-3, 8, 4], 1) is True, "-3 + 4 = 1"
assert has_pair(list(range(100000)), -1) is False, "На большом списке тоже работает быстро"
--- solution
def has_pair(numbers, target):
    seen = set()
    for n in numbers:
        if target - n in seen:
            return True
        seen.add(n)
    return False
--- hint
Для каждого числа `n` спроси: встречалось ли уже `target - n`? Только после этого добавляй `n` в множество.
```

```exercise
# Своя хеш-таблица
Допиши класс `HashTable` с методом цепочек. `put(key, value)` добавляет пару или заменяет значение существующего ключа. `get(key, default=None)` возвращает значение или `default`. `__len__` возвращает количество ключей. Хранить данные нужно в `self.buckets`, номер корзины — `hash(key) % len(self.buckets)`.
--- starter
class HashTable:
    def __init__(self, size=8):
        self.buckets = [[] for _ in range(size)]

    def put(self, key, value):
        pass

    def get(self, key, default=None):
        pass

    def __len__(self):
        return 0
--- tests
t = HashTable()
t.put("a", 1)
t.put("b", 2)
assert t.get("a") == 1 and t.get("b") == 2, "put и get работают"
t.put("a", 10)
assert t.get("a") == 10, "Повторный put заменяет значение"
assert len(t) == 2, "Замена не создаёт новый ключ"
assert t.get("zzz") is None, "Нет ключа → None"
assert t.get("zzz", 0) == 0, "Нет ключа → default"
small = HashTable(size=1)
for i in range(5):
    small.put(i, i * i)
assert [small.get(i) for i in range(5)] == [0, 1, 4, 9, 16], "Коллизии обрабатываются: все ключи в одной корзине"
assert len(small) == 5, "len считает все ключи"
assert len(small.buckets[0]) == 5, "Пары лежат в корзинах self.buckets"
--- solution
class HashTable:
    def __init__(self, size=8):
        self.buckets = [[] for _ in range(size)]

    def _bucket(self, key):
        return self.buckets[hash(key) % len(self.buckets)]

    def put(self, key, value):
        bucket = self._bucket(key)
        for pair in bucket:
            if pair[0] == key:
                pair[1] = value
                return
        bucket.append([key, value])

    def get(self, key, default=None):
        for k, v in self._bucket(key):
            if k == key:
                return v
        return default

    def __len__(self):
        return sum(len(b) for b in self.buckets)
--- hint
Сначала найди нужную корзину, потом пройди по её парам и сравни ключи. В `put`, если ключ не нашёлся, добавь `[key, value]` в конец.
```

```exercise
# Уникальные посетители
Сайт записывает визиты объектами `User(email, name)`. Пользователи считаются одинаковыми, если совпадает email **без учёта регистра** (имя не важно). Добавь в класс `__eq__` и `__hash__`, а затем напиши `unique_users(users)`: список пользователей без повторов в порядке первого появления.
--- starter
class User:
    def __init__(self, email, name):
        self.email = email
        self.name = name

def unique_users(users):
    pass
--- tests
a = User("Ann@mail.com", "Аня")
b = User("ann@MAIL.com", "Анна")
c = User("bob@mail.com", "Боб")
assert a == b, "Один email в разном регистре — один пользователь"
assert a != c, "Разные email — разные пользователи"
assert hash(a) == hash(b), "У равных объектов должен быть равный хеш"
assert len({a, b, c}) == 2, "В множестве остаётся двое"
result = unique_users([c, a, b, c])
assert [u.name for u in result] == ["Боб", "Аня"], "Порядок первого появления сохраняется"
assert unique_users([]) == [], "Пустой список → пустой список"
--- solution
class User:
    def __init__(self, email, name):
        self.email = email
        self.name = name

    def __eq__(self, other):
        if not isinstance(other, User):
            return NotImplemented
        return self.email.lower() == other.email.lower()

    def __hash__(self):
        return hash(self.email.lower())

def unique_users(users):
    return list(dict.fromkeys(users))
--- hint
И `__eq__`, и `__hash__` должны опираться на `self.email.lower()`. Для удаления повторов держи множество уже увиденных или используй `dict.fromkeys`.
```
