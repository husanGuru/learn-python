---
title: "Сортировки"
xp: 35
minutes: 20
---

В настоящих проектах сортируют встроенной `sorted()`. Но разбирать классические алгоритмы всё равно полезно: на них видны главные идеи — попарные обмены, «разделяй и властвуй», рекурсия — и разница между O(n²) и O(n log n).

## Пузырьковая сортировка

Идём по списку и меняем местами соседей, стоящих не по порядку. За один проход самый большой элемент «всплывает» в конец.

```python
def bubble_sort(items):
    a = items.copy()
    for end in range(len(a) - 1, 0, -1):
        swapped = False
        for i in range(end):
            if a[i] > a[i + 1]:
                a[i], a[i + 1] = a[i + 1], a[i]
                swapped = True
        print(a)
        if not swapped:      # обменов не было — всё уже по порядку
            break
    return a

bubble_sort([5, 2, 9, 1, 3])
```

```predict
a = [5, 2, 9, 1, 3]
for i in range(len(a) - 1):
    if a[i] > a[i + 1]:
        a[i], a[i + 1] = a[i + 1], a[i]
print(a)
--- explain
Это ровно один проход пузырька. Девятка «всплыла» до конца, а остальные элементы лишь слегка сдвинулись: единица и тройка ещё не добрались до своих мест. Для полной сортировки нужны новые проходы.
```

## Сортировка выбором

Находим минимум в неотсортированной части и ставим его в начало этой части.

```python
def selection_sort(items):
    a = items.copy()
    for i in range(len(a)):
        smallest = i
        for j in range(i + 1, len(a)):
            if a[j] < a[smallest]:
                smallest = j
        a[i], a[smallest] = a[smallest], a[i]
    return a

print(selection_sort([5, 2, 9, 1, 3]))
```

Обе сортировки — O(n²): цикл в цикле. Для тысяч элементов это уже заметно.

## Сортировка слиянием

Идея «разделяй и властвуй»: разрезать список пополам, рекурсивно отсортировать половины и **слить** их. Слить два отсортированных списка легко: каждый раз берём меньший из двух первых.

```python
def merge(left, right):
    result = []
    i = j = 0
    while i < len(left) and j < len(right):
        if right[j] < left[i]:
            result.append(right[j])
            j += 1
        else:
            result.append(left[i])
            i += 1
    return result + left[i:] + right[j:]

def merge_sort(items):
    if len(items) <= 1:
        return items
    mid = len(items) // 2
    return merge(merge_sort(items[:mid]), merge_sort(items[mid:]))

print(merge([1, 4, 8], [2, 3, 9]))
print(merge_sort([5, 2, 9, 1, 3, 7]))
```

Уровней деления — log n, на каждом сливаются все n элементов: O(n log n) всегда. Плата — O(n) дополнительной памяти.

## Быстрая сортировка

Выбираем **опорный** элемент, раскладываем остальные на «меньше», «равно» и «больше», потом сортируем крайние части.

```python
import random

def quick_sort(items):
    if len(items) <= 1:
        return items
    pivot = random.choice(items)
    less = [x for x in items if x < pivot]
    equal = [x for x in items if x == pivot]
    greater = [x for x in items if x > pivot]
    return quick_sort(less) + equal + quick_sort(greater)

print(quick_sort([5, 2, 9, 1, 5, 3]))
```

В среднем это O(n log n), но при неудачных опорных элементах — O(n²). Случайный выбор делает такой исход практически невозможным. Этот вариант прост для чтения; классическая реализация переставляет элементы прямо в исходном списке и экономит память.

## sorted и sort

`sorted(x)` возвращает **новый** список из любой коллекции. Метод `list.sort()` меняет сам список и возвращает `None`.

```python
nums = [3, 1, 2]
print(sorted(nums), nums)
print(nums.sort(), nums)
print(sorted("питон"))
print(sorted(nums, reverse=True))
```

```predict
words = ["bb", "a", "cc", "d"]
print(sorted(words, key=len))
print(sorted(words, key=len, reverse=True))
--- explain
Сортировка устойчива, поэтому равные по длине слова остаются в исходном порядке: `a` перед `d`. Даже с `reverse=True` устойчивость сохраняется: `bb` по-прежнему перед `cc`, а `a` перед `d`. Это не то же самое, что перевернуть готовый список.
```

## key: по чему сортировать

В `key` передают функцию: она вызывается для каждого элемента, и сравниваются её результаты. Если вернуть кортеж, сравнение пойдёт по его частям по очереди.

```python
people = [("Оля", 31), ("Ян", 25), ("Мария", 25)]

print(sorted(people, key=lambda p: p[1]))
print(sorted(people, key=lambda p: (p[1], p[0])))    # возраст, затем имя
print(sorted(people, key=lambda p: (-p[1], p[0])))   # возраст по убыванию, имя по возрастанию
```

## Устойчивость

Сортировка **устойчива**, если равные по ключу элементы сохраняют исходный порядок. `sorted` устойчива (внутри неё алгоритм Timsort), поэтому можно сортировать в несколько проходов: сначала по второстепенному признаку, потом по главному.

```python
tasks = [("отчёт", 2), ("баг", 1), ("звонок", 2), ("релиз", 1)]
tasks.sort(key=lambda t: t[0])   # по названию
tasks.sort(key=lambda t: t[1])   # по приоритету, порядок названий сохранится
for task in tasks:
    print(task)
```

```tip
На практике пиши `sorted` с `key`: это O(n log n), код на C и без ошибок. Свои сортировки нужны для учёбы и собеседований.
```

| Алгоритм | В среднем | В худшем | Устойчива |
|---|---|---|---|
| Пузырьком | O(n²) | O(n²) | да |
| Выбором | O(n²) | O(n²) | нет |
| Слиянием | O(n log n) | O(n log n) | да |
| Быстрая | O(n log n) | O(n²) | зависит от реализации |
| `sorted` (Timsort) | O(n log n) | O(n log n) | да |

```fact
Timsort придумал Тим Питерс специально для Python. Он находит уже упорядоченные куски, поэтому на почти отсортированных данных работает почти за O(n).
```

```quiz
? Что окажется в `x` после `x = [3, 1, 2].sort()`?
- `[1, 2, 3]`
+ `None`
- `[3, 1, 2]`
> Метод `sort()` сортирует список на месте и ничего не возвращает.
```

```quiz
? Какая из сортировок гарантирует O(n log n) даже в худшем случае?
- Быстрая
+ Слиянием
- Пузырьковая
> Слияние всегда делит ровно пополам. Быстрая сортировка зависит от удачности опорного элемента.
```

```order
# Сортировка выбором
Собери сортировку выбором, которая меняет список на месте и печатает результат.
--- lines
def selection_sort(a):
    for i in range(len(a)):
        smallest = i
        for j in range(i + 1, len(a)):
            if a[j] < a[smallest]:
                smallest = j
        a[i], a[smallest] = a[smallest], a[i]
    return a
print(selection_sort([4, 2, 3, 1]))
--- explain
Внешний цикл задаёт начало неотсортированной части, внутренний ищет в ней минимум. Обмен делается после внутреннего цикла, а `return` стоит уже после внешнего.
```

```exercise
# Пузырёк
Напиши `bubble_sort(items)`: вернуть **новый** отсортированный по возрастанию список, не меняя исходный. `sorted` и `.sort` не используй.
--- starter
def bubble_sort(items):
    return items
--- tests
assert "sorted(" not in _code and ".sort(" not in _code, "Отсортируй сам, без sorted и sort"
assert bubble_sort([5, 2, 9, 1, 3]) == [1, 2, 3, 5, 9], "Обычный список"
assert bubble_sort([]) == [], "Пустой список"
assert bubble_sort([4]) == [4], "Один элемент"
assert bubble_sort([3, -1, 3, 0]) == [-1, 0, 3, 3], "Повторы и отрицательные числа"
assert bubble_sort([5, 4, 3, 2, 1]) == [1, 2, 3, 4, 5], "Список в обратном порядке"
src = [2, 1]
assert bubble_sort(src) == [1, 2] and src == [2, 1], "Исходный список не меняется"
--- solution
def bubble_sort(items):
    a = list(items)
    for end in range(len(a) - 1, 0, -1):
        for i in range(end):
            if a[i] > a[i + 1]:
                a[i], a[i + 1] = a[i + 1], a[i]
    return a
--- hint
Сначала сделай копию. Внешний цикл сокращает неотсортированную часть, внутренний меняет соседей: `a[i], a[i + 1] = a[i + 1], a[i]`.
```

```exercise
# Слить две ленты
Две ленты событий уже отсортированы по времени. Напиши `merge(a, b)`, которая объединяет их в один отсортированный список за O(n + m). `sorted` и `.sort` не используй — порядок в `a` и `b` уже есть.
--- starter
def merge(a, b):
    return a + b
--- tests
assert "sorted(" not in _code and ".sort(" not in _code, "Не сортируй заново, а сливай"
assert merge([1, 4, 8], [2, 3, 9]) == [1, 2, 3, 4, 8, 9], "Чередующиеся элементы"
assert merge([], [1, 2]) == [1, 2], "Первый пустой"
assert merge([1, 2], []) == [1, 2], "Второй пустой"
assert merge([], []) == [], "Оба пустые"
assert merge([2, 2], [2]) == [2, 2, 2], "Повторы сохраняются"
assert merge([5, 6, 7], [1]) == [1, 5, 6, 7], "Разная длина"
ops = [0]
class Num(int):
    def __lt__(self, o):
        ops[0] += 1
        return int(self) < int(o)
    def __gt__(self, o):
        ops[0] += 1
        return int(self) > int(o)
    def __le__(self, o):
        ops[0] += 1
        return int(self) <= int(o)
    def __ge__(self, o):
        ops[0] += 1
        return int(self) >= int(o)
a = [Num(i) for i in range(0, 600, 2)]
b = [Num(i) for i in range(1, 600, 2)]
assert merge(a, b) == list(range(600)) and ops[0] <= 600, "Не больше одного сравнения на каждый добавленный элемент"
--- solution
def merge(a, b):
    result = []
    i = j = 0
    while i < len(a) and j < len(b):
        if b[j] < a[i]:
            result.append(b[j])
            j += 1
        else:
            result.append(a[i])
            i += 1
    return result + a[i:] + b[j:]
--- hint
Два индекса, по одному на список. Пока оба не дошли до конца, добавляй меньший элемент и двигай его индекс. Остаток приклей срезом.
```

```exercise
# Номера версий
Строки вроде `"1.10.0"` и `"1.9.2"` как текст сортируются неправильно. Напиши `sort_versions(versions)`, которая возвращает новый список по возрастанию версий: части сравниваются как числа.
--- starter
def sort_versions(versions):
    return sorted(versions)
--- tests
assert sort_versions(["1.10.0", "1.9.2", "1.2.0"]) == ["1.2.0", "1.9.2", "1.10.0"], "1.9 раньше, чем 1.10"
assert sort_versions(["10.0", "2.0", "2.0.1"]) == ["2.0", "2.0.1", "10.0"], "Версии разной длины"
assert sort_versions([]) == [], "Пустой список"
src = ["3.0", "1.0"]
assert sort_versions(src) == ["1.0", "3.0"] and src == ["3.0", "1.0"], "Исходный список не меняется"
--- solution
def sort_versions(versions):
    return sorted(versions, key=lambda v: [int(part) for part in v.split(".")])
--- hint
Передай в `key` функцию, которая превращает `"1.10.0"` в список чисел `[1, 10, 0]`: пригодятся `split(".")` и `int`.
```

```exercise
# Таблица лидеров
Каждый игрок — словарь с ключами `name`, `score`, `time`. Напиши `leaderboard(players, top)`: имена лучших `top` игроков. Выше тот, у кого больше очков; при равенстве — у кого меньше время; если и время равно — по алфавиту. Исходный список не меняй.
--- starter
def leaderboard(players, top):
    return [p["name"] for p in players][:top]
--- tests
ps = [
    {"name": "Вика", "score": 50, "time": 40},
    {"name": "Борис", "score": 90, "time": 70},
    {"name": "Аня", "score": 90, "time": 55},
    {"name": "Глеб", "score": 50, "time": 40},
]
before = [p["name"] for p in ps]
assert leaderboard(ps, 4) == ["Аня", "Борис", "Вика", "Глеб"], "Очки по убыванию, затем время, затем имя"
assert leaderboard(ps, 2) == ["Аня", "Борис"], "Только первые два"
assert leaderboard(ps, 10) == ["Аня", "Борис", "Вика", "Глеб"], "top больше числа игроков"
assert leaderboard(ps, 0) == [], "top = 0 → пустой список"
assert leaderboard([], 3) == [], "Нет игроков"
assert [p["name"] for p in ps] == before, "Исходный список не изменился"
assert leaderboard([{"name": "Я", "score": 1, "time": 1}, {"name": "А", "score": 2, "time": 9}], 1) == ["А"], "Очки важнее времени"
--- solution
def leaderboard(players, top):
    ordered = sorted(players, key=lambda p: (-p["score"], p["time"], p["name"]))
    return [p["name"] for p in ordered[:top]]
--- hint
`key` может вернуть кортеж из трёх значений. Чтобы очки шли по убыванию, возьми их со знаком минус.
```
