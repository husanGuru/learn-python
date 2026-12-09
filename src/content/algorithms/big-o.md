---
title: "Сложность алгоритмов: O-нотация"
xp: 30
minutes: 15
---

Две программы дают один и тот же ответ. На десяти элементах обе работают мгновенно, а на миллионе одна отвечает за долю секунды, а другая — несколько часов. Разница в **алгоритме**, и чтобы увидеть её заранее, нужна оценка сложности.

Секунды зависят от компьютера, поэтому считают не время, а **количество операций** и смотрят, как оно растёт вместе с размером данных `n`. Это и записывают как O(...): «о большое».

## O(1): постоянное время

Объём работы не зависит от размера данных. Взять элемент по индексу, узнать длину списка, найти ключ в словаре — всё это в среднем O(1).

```python
small = list(range(10))
big = list(range(100_000))

def first_and_last(items):
    return items[0] + items[-1]   # две операции при любом размере

print(first_and_last(small))
print(first_and_last(big))
```

## O(n): линейное время

Нужно посмотреть на каждый элемент. Вдвое больше данных — вдвое больше работы.

```python
def total(items):
    steps = 0
    s = 0
    for x in items:
        s += x
        steps += 1
    return s, steps

for n in [10, 100, 1000]:
    print(n, "->", total(range(n))[1], "шагов")
```

## O(n²): квадратичное время

Типичный признак — цикл внутри цикла по тем же данным. Вдвое больше данных — в **четыре** раза больше работы.

```python
def pairs_steps(n):
    steps = 0
    for i in range(n):
        for j in range(n):
            steps += 1
    return steps

for n in [10, 20, 40, 80]:
    print(n, "->", pairs_steps(n))
```

## O(log n): логарифмическое время

На каждом шаге задача уменьшается вдвое. Так ищут слово в бумажном словаре: открыли посередине и отбросили половину.

```python
def halvings(n):
    steps = 0
    while n > 1:
        n //= 2
        steps += 1
    return steps

for n in [10, 1000, 1_000_000, 1_000_000_000]:
    print(n, "->", halvings(n))
```

Миллиард элементов — всего 29 шагов. Это очень мощный приём, он подробно разобран в уроке про бинарный поиск.

```predict
def halvings(n):
    steps = 0
    while n > 1:
        n //= 2
        steps += 1
    return steps

print(halvings(8), halvings(1000), halvings(1))
--- explain
`8 → 4 → 2 → 1` — три шага. Для 1000: `1000 → 500 → 250 → 125 → 62 → 31 → 15 → 7 → 3 → 1` — девять шагов (log₂ 1000 ≈ 9,97, целую часть берём из-за `//`). Для `1` цикл не выполняется ни разу.
```

## O(n log n)

Данные делят пополам (log n уровней), и на каждом уровне обрабатывают все `n` элементов. Так работают хорошие сортировки, в том числе встроенная `sorted()`.

| n | O(log n) | O(n) | O(n log n) | O(n²) |
|---|---|---|---|---|
| 10 | 3 | 10 | 33 | 100 |
| 1 000 | 10 | 1 000 | 10 000 | 1 000 000 |
| 1 000 000 | 20 | 1 000 000 | 20 000 000 | 1 000 000 000 000 |

## Как упрощать оценку

- Константы отбрасывают: `2n + 5` — это O(n).
- Оставляют самое быстрорастущее слагаемое: `n² + n` — это O(n²).
- Циклы **подряд** складываются: O(n) + O(n) = O(n). Циклы **вложенные** умножаются: O(n · n).
- Разные входы — разные буквы: два вложенных цикла по спискам длиной `n` и `m` дают O(n · m).

```warn
Цикл бывает спрятан. `x in my_list`, `my_list.count(x)`, `my_list.index(x)`, срез `my_list[1:]`, `min`, `max`, `sum` — всё это O(n). Если такое стоит внутри цикла, получается O(n²). А вот `x in my_set` в среднем O(1).
```

```python
def comparisons_in_list(n):
    data = list(range(n))
    steps = 0
    for wanted in range(n):
        for x in data:          # то же самое делает "wanted in data"
            steps += 1
            if x == wanted:
                break
    return steps

for n in [100, 200, 400]:
    print(n, "->", comparisons_in_list(n))
```

## Память тоже считается

Так же оценивают **дополнительную память**: сколько алгоритм заводит сверх входных данных. Часто память меняют на скорость: запоминаем увиденное в множестве (O(n) памяти) и получаем O(n) времени вместо O(n²).

```python
def first_repeat(items):
    seen = set()             # растёт вместе с данными: O(n) памяти
    for x in items:          # один проход: O(n) времени
        if x in seen:        # O(1) в среднем
            return x
        seen.add(x)
    return None

print(first_repeat([3, 1, 4, 1, 5, 9]))
print(first_repeat([1, 2, 3]))
```

```info
O-нотация говорит о росте, а не о конкретной скорости. Для десяти элементов «медленный» O(n²) может быть быстрее «быстрого» алгоритма. Оценка становится важной, когда данных много.
```

```quiz
? Какая сложность у функции, в которой два цикла `for x in items` идут **друг за другом**?
+ O(n)
- O(n²)
- O(log n)
> Последовательные части складываются: n + n = 2n, а константу 2 отбрасывают.
```

```quiz
? Внутри `for x in a:` стоит проверка `if x in b:`, где `a` и `b` — списки длиной `n`. Какая сложность?
- O(n)
- O(n log n)
+ O(n²)
> `in` для списка сам перебирает элементы. Получается цикл в цикле.
```

```quiz
? Алгоритм O(n²) работает на 1000 элементов 1 секунду. Сколько примерно займёт 10 000 элементов?
- 10 секунд
+ 100 секунд
- 20 секунд
> Данных в 10 раз больше, значит работы в 10² = 100 раз больше.
```

```order
# Уникальные по порядку
Собери функцию `dedupe`, которая убирает повторы, сохраняя порядок первых появлений, и работает за O(n): проверка `in` идёт по множеству.
--- lines
def dedupe(items):
    seen = set()
    result = []
    for x in items:
        if x not in seen:
            seen.add(x)
            result.append(x)
    return result
print(dedupe([3, 1, 3, 2, 1]))
--- explain
`seen` и `result` заводим до цикла. Внутри цикла сначала проверяем, не видели ли элемент, и только потом запоминаем его и добавляем в результат. Вернуть результат можно лишь после цикла.
```

```exercise
# Пары без цикла
В турнире `n` участников, каждый играет с каждым ровно один раз. Напиши функцию `count_games(n)`, которая возвращает число игр за O(1) — без циклов, по формуле.
--- starter
def count_games(n):
    games = 0
    for i in range(n):
        for j in range(i + 1, n):
            games += 1
    return games
--- tests
assert "for " not in _code and "while " not in _code, "Обойдись без циклов: нужна формула за O(1)"
assert "for " in _code or count_games(0) == 0, "Нет участников — нет игр"
assert "for " in _code or count_games(1) == 0, "Один участник ни с кем не играет"
assert "for " in _code or count_games(4) == 6, "count_games(4) → 6"
assert "for " in _code or count_games(11) == 55, "count_games(11) → 55"
assert "for " in _code or count_games(1_000_000_000) == 499999999500000000, "Миллиард участников считается мгновенно и точно"
--- solution
def count_games(n):
    return n * (n - 1) // 2
--- hint
Каждый из `n` участников играет с `n - 1` соперниками, но так каждая игра посчитана дважды. Дели нацело: `//`.
```

```exercise
# Дубликаты за O(n)
Функция `has_duplicates(items)` возвращает `True`, если в списке есть повторы. Заготовка работает, но за O(n²). Перепиши за O(n) с помощью множества.
--- starter
def has_duplicates(items):
    for i in range(len(items)):
        for j in range(i + 1, len(items)):
            if items[i] == items[j]:
                return True
    return False
--- tests
assert has_duplicates([1, 2, 3, 2]) is True, "Есть повтор → True"
assert has_duplicates(["a", "b", "c"]) is False, "Все разные → False"
assert has_duplicates([]) is False, "Пустой список → False"
assert has_duplicates([7, 7]) is True, "Два одинаковых → True"
calls = [0]
class Item:
    def __init__(self, v):
        self.v = v
    def __hash__(self):
        return hash(self.v)
    def __eq__(self, other):
        calls[0] += 1
        return self.v == other.v
data = [Item(i) for i in range(300)]
assert has_duplicates(data) is False and calls[0] <= 600, "На 300 разных элементах не больше 600 сравнений (сейчас решение сравнивает каждый с каждым?)"
assert has_duplicates(data + [Item(5)]) is True, "Равные, но разные объекты тоже считаются повтором"
--- solution
def has_duplicates(items):
    seen = set()
    for x in items:
        if x in seen:
            return True
        seen.add(x)
    return False
--- hint
Заведи `seen = set()`. Для каждого элемента сначала проверь, не встречался ли он, потом добавь.
```

```exercise
# Подарочный сертификат
Покупатель хочет потратить сертификат на сумму `target` ровно на два товара. Напиши `has_pair(prices, target)`: есть ли два **разных** товара (по позициям), цены которых в сумме дают `target`. Нужно O(n): один проход и множество уже увиденных цен.
--- starter
def has_pair(prices, target):
    return False
--- tests
assert has_pair([100, 250, 400], 500) is True, "100 + 400 = 500"
assert has_pair([100, 250, 400], 600) is False, "Такой пары нет"
assert has_pair([250], 500) is False, "Один товар нельзя взять дважды"
assert has_pair([250, 250], 500) is True, "Два разных товара по 250 подходят"
assert has_pair([], 0) is False, "Пустой список → False"
ops = [0]
class Price(int):
    __hash__ = int.__hash__
    def __add__(self, o):
        ops[0] += 1
        return int(self) + int(o)
    __radd__ = __add__
    def __sub__(self, o):
        ops[0] += 1
        return int(self) - int(o)
    def __rsub__(self, o):
        ops[0] += 1
        return int(o) - int(self)
    def __eq__(self, o):
        ops[0] += 1
        return int(self) == o
data = [Price(i) for i in range(1, 401)]
assert has_pair(data, 100_000) is False and ops[0] <= 1600, "На 400 товарах работа растёт линейно, а не как n²"
--- solution
def has_pair(prices, target):
    seen = set()
    for price in prices:
        if target - price in seen:
            return True
        seen.add(price)
    return False
--- hint
Для цены `price` нужна пара `target - price`. Проверь, есть ли она среди уже увиденных, и только потом добавь `price`.
```

```exercise
# Общие подписчики
Даны два списка id подписчиков. Напиши `common(a, b)`: список элементов из `a`, которые есть и в `b`, в порядке списка `a`. Списки бывают огромными, поэтому нужно O(n + m), а не O(n · m). Повторов внутри списков нет.
--- starter
def common(a, b):
    return [x for x in a if x in b]
--- tests
assert common([1, 2, 3, 4], [4, 2, 9]) == [2, 4], "Порядок берётся из первого списка"
assert common(["ann", "bob"], ["eve"]) == [], "Нет общих → пустой список"
assert common([], [1]) == [], "Пустой первый список"
assert common([1], []) == [], "Пустой второй список"
calls = [0]
class User:
    def __init__(self, v):
        self.v = v
    def __hash__(self):
        return hash(self.v)
    def __eq__(self, other):
        calls[0] += 1
        return self.v == other.v
a = [User(i) for i in range(300)]
b = [User(i) for i in range(150, 450)]
res = common(a, b)
used = calls[0]
assert [u.v for u in res] == list(range(150, 300)), "Найдены все 150 общих подписчиков"
assert used <= 900, "Сравнений должно быть мало: поиск идёт по множеству, а не по списку"
--- solution
def common(a, b):
    in_b = set(b)
    return [x for x in a if x in in_b]
--- hint
Один раз преврати `b` в множество **до** цикла (или генератора списка). Если писать `set(b)` внутри условия, оно будет строиться заново на каждом шаге.
```
