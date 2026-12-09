---
title: "Линейный и бинарный поиск"
xp: 30
minutes: 15
---

Найти товар по артикулу, пользователя по номеру, момент, когда всё сломалось, — поиск встречается постоянно. Есть два базовых способа, и какой из них доступен, зависит от одного вопроса: **отсортированы ли данные**.

## Линейный поиск

Смотрим элементы по очереди, пока не найдём нужный. Работает с любыми данными, сложность O(n).

```python
def linear_search(items, target):
    for i, x in enumerate(items):
        if x == target:
            return i
    return -1

data = [7, 3, 9, 1, 5]
print(linear_search(data, 9))
print(linear_search(data, 4))
```

Значение `-1` здесь — договорённость «не найдено». Встроенный метод `data.index(x)` делает тот же перебор, но при неудаче бросает `ValueError`.

## Бинарный поиск

Если список отсортирован, перебирать всё не нужно. Смотрим в середину: если там меньше искомого, вся левая половина точно не подходит, и наоборот. Каждый шаг отбрасывает половину — это O(log n).

```python
def binary_search(items, target):
    left, right = 0, len(items) - 1
    while left <= right:
        mid = (left + right) // 2
        print(f"  смотрим [{left}..{right}], середина items[{mid}] = {items[mid]}")
        if items[mid] == target:
            return mid
        if items[mid] < target:
            left = mid + 1
        else:
            right = mid - 1
    return -1

data = [2, 5, 8, 12, 16, 23, 38, 56, 72, 91]
print(binary_search(data, 23))
print(binary_search(data, 6))
```

Три детали, на которых чаще всего ошибаются:

- условие `left <= right`, а не `<`: отрезок из одного элемента тоже надо проверить;
- `mid + 1` и `mid - 1`: середина уже проверена, иначе цикл может стать бесконечным;
- на неотсортированных данных алгоритм не падает, а молча врёт.

```python
unsorted = [50, 10, 40, 20, 30]
left, right, found = 0, 4, False
while left <= right:
    mid = (left + right) // 2
    if unsorted[mid] == 50:
        found = True
        break
    if unsorted[mid] < 50:
        left = mid + 1
    else:
        right = mid - 1
print("Нашли:", found, "хотя 50 в списке есть:", 50 in unsorted)
```

```predict
def binary_search(items, target):
    left, right = 0, len(items) - 1
    while left <= right:
        mid = (left + right) // 2
        if items[mid] == target:
            return mid
        if items[mid] < target:
            left = mid + 1
        else:
            right = mid - 1
    return -1

data = [1, 9, 3, 4, 5]
print(binary_search(data, 3), binary_search(data, 9))
--- explain
Список не отсортирован, и результат случаен. Тройку нашли сразу: `mid = 2`. А девятка стоит на индексе 1, но середина (`3`) заставила идти вправо, и поиск отбросил левую половину вместе с девяткой, так что вышло `-1`.
```

```warn
Бинарный поиск требует сортированных данных. Сортировать ради одного поиска невыгодно (O(n log n) против O(n)), а ради тысяч поисков — очень выгодно.
```

## Поиск границы

Часто нужен не конкретный элемент, а **граница**: первое место, начиная с которого выполняется условие. Например, первый элемент не меньше `target`, даже если одинаковых несколько.

```python
def lower_bound(items, target):
    left, right = 0, len(items)       # right может указывать за конец
    while left < right:
        mid = (left + right) // 2
        if items[mid] < target:
            left = mid + 1
        else:
            right = mid               # mid ещё может быть ответом
    return left

data = [1, 3, 3, 3, 7]
print(lower_bound(data, 3))    # первая тройка
print(lower_bound(data, 4))    # куда вставить 4
print(lower_bound(data, 100))  # за концом списка
```

## Модуль bisect

Поиск границ уже есть в стандартной библиотеке. `bisect_left` возвращает позицию **перед** равными элементами, `bisect_right` — **после** них.

```python
from bisect import bisect_left, bisect_right

data = [1, 3, 3, 3, 7]
print(bisect_left(data, 3))
print(bisect_right(data, 3))
print("Троек:", bisect_right(data, 3) - bisect_left(data, 3))
```

Функция `insort` вставляет элемент, сохраняя порядок:

```python
from bisect import insort

scores = [40, 55, 90]
insort(scores, 70)
insort(scores, 10)
print(scores)
```

```predict
from bisect import bisect_left, bisect_right

data = [10, 20, 20, 30]
print(bisect_left(data, 20), bisect_right(data, 20))
print(bisect_left(data, 5), bisect_right(data, 99))
--- explain
Для `20`: слева от первой двадцатки стоит один элемент (позиция `1`), а после последней — три (позиция `3`). Значение меньше всех даёт позицию `0`, больше всех — `len(data)`, то есть `4`: за концом списка.
```

А ещё `bisect` удобен для шкал: по порогам сразу понятно, в какой диапазон попало число.

```python
from bisect import bisect_right

borders = [60, 75, 90]
grades = ["F", "C", "B", "A"]
for score in [30, 60, 89, 100]:
    print(score, grades[bisect_right(borders, score)])
```

Учти: `insort` находит место за O(log n), но сама вставка в середину списка — O(n), потому что элементы справа приходится сдвигать.

```quiz
? Сколько шагов максимум нужно бинарному поиску на миллионе отсортированных элементов?
- Около 1000
+ Около 20
- Около 500 000
> 2 в степени 20 — чуть больше миллиона, поэтому двадцати делений пополам хватает.
```

```quiz
? Что вернёт `bisect_right([2, 4, 4, 6], 4)`?
- `1`
- `2`
+ `3`
> `bisect_right` указывает на позицию после всех элементов, равных 4.
```

```exercise bug
# Баг в бинарном поиске
Функция `contains(items, target)` должна сказать, есть ли `target` в отсортированном списке. Но на некоторых входах она возвращает `False`, хотя элемент есть. Найди и исправь ошибку в условии цикла.
--- starter
def contains(items, target):
    left, right = 0, len(items) - 1
    while left < right:
        mid = (left + right) // 2
        if items[mid] == target:
            return True
        if items[mid] < target:
            left = mid + 1
        else:
            right = mid - 1
    return False
--- tests
assert contains([4], 4) is True, "Список из одного элемента: 4 там есть"
assert contains([1, 3, 5, 7], 7) is True, "Последний элемент"
assert contains([1, 3, 5, 7], 1) is True, "Первый элемент"
assert contains([1, 3, 5, 7], 5) is True, "Элемент в середине"
assert contains([1, 3, 5, 7], 4) is False, "Такого элемента нет"
assert contains([], 1) is False, "Пустой список"
assert contains([2, 4], 4) is True, "Два элемента, ищем второй"
--- solution
def contains(items, target):
    left, right = 0, len(items) - 1
    while left <= right:
        mid = (left + right) // 2
        if items[mid] == target:
            return True
        if items[mid] < target:
            left = mid + 1
        else:
            right = mid - 1
    return False
--- hint
Когда границы сошлись (`left == right`), остался один непроверенный элемент. Должен ли цикл его проверить?
```

```exercise
# Все позиции
Напиши `find_all(items, target)`, которая возвращает список всех индексов, где стоит `target`. Данные не отсортированы, поэтому здесь нужен линейный поиск.
--- starter
def find_all(items, target):
    return []
--- tests
assert find_all([5, 1, 5, 2, 5], 5) == [0, 2, 4], "Три пятёрки на позициях 0, 2, 4"
assert find_all([1, 2, 3], 3) == [2], "Один результат тоже список"
assert find_all([1, 2, 3], 9) == [], "Не найдено → пустой список"
assert find_all([], 1) == [], "Пустой список"
assert find_all(["a", "b", "a"], "a") == [0, 2], "Работает и со строками"
--- solution
def find_all(items, target):
    return [i for i, x in enumerate(items) if x == target]
--- hint
`enumerate` даёт пары «индекс, значение». Оставь индексы, где значение равно `target`.
```

```exercise
# Свой бинарный поиск
Напиши `binary_search(items, target)` для отсортированного списка без повторов: вернуть индекс или `-1`. Модуль `bisect` и метод `index` не используй. Тесты считают, сколько элементов ты посмотрел.
--- starter
def binary_search(items, target):
    for i in range(len(items)):
        if items[i] == target:
            return i
    return -1
--- tests
assert "bisect" not in _code and ".index(" not in _code, "Напиши поиск сам, без bisect и index"
assert binary_search([2, 5, 8, 12], 2) == 0, "Первый элемент"
assert binary_search([2, 5, 8, 12], 12) == 3, "Последний элемент"
assert binary_search([2, 5, 8, 12], 7) == -1, "Нет такого → -1"
assert binary_search([], 1) == -1, "Пустой список → -1"
assert binary_search([4], 4) == 0, "Список из одного элемента"
class Spy:
    def __init__(self, data):
        self.data = data
        self.reads = 0
    def __len__(self):
        return len(self.data)
    def __getitem__(self, i):
        if isinstance(i, slice):
            raise TypeError("срезы копируют данные, двигай границы left и right")
        value = self.data[i]
        self.reads += 1
        return value
s = Spy(range(0, 200_000, 2))
assert binary_search(s, 154_320) == 77_160 and s.reads <= 60, "В 100 000 элементов поиск делает всего несколько десятков обращений"
s2 = Spy(range(0, 200_000, 2))
assert binary_search(s2, 199_999) == -1 and s2.reads <= 60, "Отсутствующий элемент тоже определяется быстро"
--- solution
def binary_search(items, target):
    left, right = 0, len(items) - 1
    while left <= right:
        mid = (left + right) // 2
        if items[mid] == target:
            return mid
        if items[mid] < target:
            left = mid + 1
        else:
            right = mid - 1
    return -1
--- hint
Держи границы `left` и `right`, смотри `items[mid]` и сдвигай ту границу, за которой ответа быть не может. Цикл идёт, пока `left <= right`.
```

```exercise
# Сколько заказов на сумму
Суммы заказов уже отсортированы по возрастанию. Напиши `count_between(amounts, low, high)`: сколько заказов с суммой от `low` до `high` **включительно**. Нужно O(log n) — используй `bisect`.
--- starter
def count_between(amounts, low, high):
    return len([a for a in amounts if low <= a <= high])
--- tests
assert count_between([10, 20, 20, 30, 50], 20, 30) == 3, "20, 20 и 30"
assert count_between([10, 20, 20, 30, 50], 20, 20) == 2, "Обе границы включительно"
assert count_between([10, 20, 30], 40, 99) == 0, "Ничего не подходит"
assert count_between([], 1, 5) == 0, "Нет заказов"
assert count_between([10, 20, 30], 0, 100) == 3, "Подходят все"
class Spy:
    def __init__(self, data):
        self.data = data
        self.reads = 0
    def __len__(self):
        return len(self.data)
    def __getitem__(self, i):
        value = self.data[i]
        self.reads += 1
        return value
s = Spy(range(100_000))
assert count_between(s, 500, 90_499) == 90_000 and s.reads <= 60, "Не перебирай все заказы: найди две границы бинарным поиском"
--- solution
from bisect import bisect_left, bisect_right

def count_between(amounts, low, high):
    return bisect_right(amounts, high) - bisect_left(amounts, low)
--- hint
Найди позицию первого элемента не меньше `low` и позицию сразу после последнего не больше `high`. Разность и есть количество.
```

```exercise
# Первая сломанная версия
Вышли версии программы с номерами от 1 до `n`. Начиная с какой-то из них появился баг, и все следующие тоже с багом. Функция `is_bad(v)` запускает долгие тесты и говорит, сломана ли версия. Напиши `first_bad(n, is_bad)`: номер первой сломанной версии или `-1`, если все исправны. Вызывай `is_bad` как можно реже.
--- starter
def first_bad(n, is_bad):
    for v in range(1, n + 1):
        if is_bad(v):
            return v
    return -1
--- tests
assert first_bad(10, lambda v: v >= 4) == 4, "Баг появился в версии 4"
assert first_bad(10, lambda v: True) == 1, "Сломаны все → 1"
assert first_bad(10, lambda v: v >= 10) == 10, "Сломана только последняя"
assert first_bad(10, lambda v: False) == -1, "Всё исправно → -1"
assert first_bad(1, lambda v: True) == 1, "Всего одна версия"
calls = []
def check(v):
    calls.append(v)
    return v >= 73_001
assert first_bad(100_000, check) == 73_001 and len(calls) <= 25, "На 100 000 версий хватает примерно 17 проверок"
assert all(1 <= v <= 100_000 for v in calls), "Проверяются только существующие версии"
--- solution
def first_bad(n, is_bad):
    left, right = 1, n + 1
    while left < right:
        mid = (left + right) // 2
        if is_bad(mid):
            right = mid
        else:
            left = mid + 1
    return left if left <= n else -1
--- hint
Это поиск границы, как в `lower_bound`: если версия сломана, ответ в ней или левее (`right = mid`), иначе правее (`left = mid + 1`).
```

```fact
Тот же приём встроен в Git: команда `git bisect` бинарным поиском находит коммит, после которого появилась ошибка.
```
