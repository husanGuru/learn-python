---
title: "Разбор задач с собеседований"
xp: 40
minutes: 22
---

На собеседовании проверяют не память на готовые решения, а то, как ты думаешь. У тебя уже есть весь набор инструментов: хеш-таблицы, стек, куча, два указателя, графы и ДП. Осталось научиться выбирать нужный.

## План разбора любой задачи

1. **Уточни условие.** Может ли список быть пустым? Бывают ли отрицательные числа и повторы?
2. **Разбери пример руками.**
3. **Назови решение «в лоб»** и его сложность.
4. **Найди, где повторяется работа**, и подбери структуру данных.
5. **Напиши код** и проверь крайние случаи.

| Признак в условии | Что попробовать |
|---|---|
| «найти пару», «был ли раньше» | `set` или `dict` |
| «отсортированный массив» | бинарный поиск, два указателя |
| «подряд идущие элементы» | скользящее окно, префиксные суммы |
| «вложенность», «скобки» | стек |
| «k самых больших» | куча |
| «кратчайший путь» | BFS |
| «сколько способов», «минимум из вариантов» | ДП |

## Задача 1: две суммы

Найти индексы двух чисел с суммой `target`. В лоб — все пары за `O(n²)`. Но для числа `x` мы ищем конкретное `target - x`, а это работа для словаря:

```python
def two_sum(nums, target):
    seen = {}
    for i, x in enumerate(nums):
        if target - x in seen:
            return seen[target - x], i
        seen[x] = i
    return None

print(two_sum([2, 11, 7, 15], 9))
print(two_sum([3, 3], 6))
```

Один проход, `O(n)` по времени и `O(n)` по памяти.

## Задача 2: правильные скобки

Последняя открытая скобка должна закрыться первой — это в точности стек:

```python
def is_valid(s):
    pairs = {")": "(", "]": "[", "}": "{"}
    stack = []
    for ch in s:
        if ch in pairs.values():
            stack.append(ch)
        elif ch in pairs:
            if not stack or stack.pop() != pairs[ch]:
                return False
    return not stack

for s in ["([]{})", "(]", "((("]:
    print(s, is_valid(s))
```

## Задача 3: топ-k частых

`Counter` считает, а `most_common` отдаёт лидеров (внутри он использует кучу):

```python
from collections import Counter

words = "кот пёс кот ёж кот пёс".split()
print(Counter(words).most_common(2))
```

```tip
Пользоваться стандартной библиотекой на собеседовании нормально. Но будь готов объяснить, что происходит внутри и какая у этого сложность.
```

```predict
from collections import Counter

words = ["б", "а", "б", "а", "в"]
print(Counter(words).most_common(2))
--- explain
И `б`, и `а` встречаются по два раза. При равенстве `most_common` сохраняет порядок первого появления, поэтому `б` идёт раньше `а`.
```

## Задача 4: максимальная сумма подотрезка

Алгоритм Кадане — маленькое ДП: лучший отрезок, заканчивающийся в текущем элементе, либо продолжает предыдущий, либо начинается заново.

```python
def max_subarray(nums):
    best = cur = nums[0]
    for x in nums[1:]:
        cur = max(x, cur + x)
        best = max(best, cur)
    return best

print(max_subarray([-2, 1, -3, 4, -1, 2, 1, -5, 4]))
print(max_subarray([-5, -1, -8]))
```

## Задача 5: префиксные суммы

Сколько отрезков подряд дают сумму `k`? Если суммы префиксов равны `p` и `p - k`, то между ними как раз отрезок с суммой `k`.

```python
from collections import defaultdict

def count_segments(nums, k):
    seen = defaultdict(int)
    seen[0] = 1
    total = result = 0
    for x in nums:
        total += x
        result += seen[total - k]
        seen[total] += 1
    return result

print(count_segments([1, 2, 3, -3, 3], 3))
```

Окно переменной длины здесь не сработало бы: из-за отрицательных чисел сумма может и расти, и падать при расширении.

## Типичная ловушка

Интервьюеры любят спрашивать про изменяемые значения по умолчанию и копии списков. Вот классика — таблица, в которой все строки оказываются одним списком:

```python
grid = [[0] * 3] * 3
grid[0][0] = 1
print(grid)

good = [[0] * 3 for _ in range(3)]
good[0][0] = 1
print(good)
```

```predict
def add(x, acc=[]):
    acc.append(x)
    return acc

print(add(1), add(2))
--- explain
Значение по умолчанию создаётся один раз при определении функции, и все вызовы делят один и тот же список. Оба вызова вернули ссылку на него, и к моменту печати в нём уже лежат `1` и `2`, так что дважды печатается `[1, 2]`.
```

```info
Если застрял — рассуждай вслух. Рабочее решение за `O(n²)` с честной оценкой сложности намного лучше молчания, а подсказку к оптимальному интервьюер часто даст сам.
```

```quiz
? Нужно проверить, есть ли в списке дубликаты, как можно быстрее. Что лучше?
- Два вложенных цикла
+ Запоминать увиденное в `set`
- Стек
> Проверка в множестве в среднем `O(1)`, весь проход — `O(n)`.
```

```quiz
? Из миллиарда чисел нужно найти 10 самых больших, всё в память не помещается. Что подойдёт?
- Отсортировать всё целиком
+ Держать min-кучу из 10 элементов
- Бинарный поиск
> Читаем числа потоком; если новое больше вершины кучи, заменяем её. Память — всего 10 элементов.
```

```quiz
? Что напечатает `a = [[]] * 2; a[0].append(1); print(a)`?
- `[[1], []]`
+ `[[1], [1]]`
- `[1, []]`
> Умножение списка копирует ссылки: оба элемента — один и тот же внутренний список.
```

```exercise bug
# Баг: две суммы
Функция `pair_indices(nums, target)` возвращает индексы двух **разных** элементов с суммой `target` или `None`. Сейчас она иногда возвращает один и тот же индекс дважды. Исправь порядок действий в цикле.
--- starter
def pair_indices(nums, target):
    seen = {}
    for i, x in enumerate(nums):
        seen[x] = i
        if target - x in seen:
            return seen[target - x], i
    return None
--- tests
assert pair_indices([2, 11, 7, 15], 9) == (0, 2), "2 + 7 = 9"
assert pair_indices([3, 2, 4], 6) == (1, 2), "3 нельзя брать дважды: нужны 2 и 4"
assert pair_indices([3, 3], 6) == (0, 1), "Два одинаковых числа на разных позициях"
assert pair_indices([1, 2], 10) is None, "Пары нет"
assert pair_indices([5], 10) is None, "Один элемент — пары нет"
assert pair_indices([], 0) is None, "Пустой список"
--- solution
def pair_indices(nums, target):
    seen = {}
    for i, x in enumerate(nums):
        if target - x in seen:
            return seen[target - x], i
        seen[x] = i
    return None
--- hint
Что будет, если текущее число запомнить раньше, чем искать для него пару? Оно найдёт само себя.
```

```exercise
# Анаграммы по группам
Напиши функцию `group_anagrams(words)`: сгруппируй слова, состоящие из одних и тех же букв. Верни список групп. Порядок групп — по первому появлению, порядок слов внутри группы — как во входном списке.
--- starter
def group_anagrams(words):
    pass
--- tests
assert group_anagrams(["кот", "ток", "дом", "кто", "мод"]) == [["кот", "ток", "кто"], ["дом", "мод"]], "Две группы в порядке появления"
assert group_anagrams([]) == [], "Пустой список"
assert group_anagrams(["a"]) == [["a"]], "Одно слово — одна группа"
assert group_anagrams(["ab", "abb", "ba"]) == [["ab", "ba"], ["abb"]], "Количество букв тоже важно"
assert group_anagrams(["x", "x"]) == [["x", "x"]], "Повторы остаются в группе"
--- solution
def group_anagrams(words):
    groups = {}
    for word in words:
        key = "".join(sorted(word))
        groups.setdefault(key, []).append(word)
    return list(groups.values())
--- hint
У анаграмм одинаковая «подпись»: отсортированные буквы. Используй её как ключ словаря.
```

```exercise
# Когда потеплеет
Напиши функцию `days_until_warmer(temps)`: для каждого дня верни, через сколько дней станет **строго** теплее. Если такого дня не будет, поставь `0`. Решение должно работать за `O(n)`.
--- starter
def days_until_warmer(temps):
    return [0] * len(temps)
--- tests
assert days_until_warmer([73, 74, 75, 71, 69, 72, 76, 73]) == [1, 1, 4, 2, 1, 1, 0, 0], "Пример из восьми дней"
assert days_until_warmer([]) == [], "Пустой список"
assert days_until_warmer([30, 30, 30]) == [0, 0, 0], "Равная температура — не теплее"
assert days_until_warmer([1, 2, 3]) == [1, 1, 0], "Каждый день теплее"
assert days_until_warmer([5, 4, 3, 10]) == [3, 2, 1, 0], "Один тёплый день отвечает сразу всем"
n = 100000
assert days_until_warmer(list(range(n, 0, -1))) == [0] * n, "Большие данные обрабатываются быстро"
--- solution
def days_until_warmer(temps):
    result = [0] * len(temps)
    stack = []
    for i, t in enumerate(temps):
        while stack and temps[stack[-1]] < t:
            j = stack.pop()
            result[j] = i - j
        stack.append(i)
    return result
--- hint
Держи в стеке индексы дней, для которых более тёплый ещё не найден. Новый день «закрывает» все более холодные дни с вершины стека.
```

```exercise
# Расписание переговорок
Офис-менеджер хочет знать, сколько переговорок нужно. Напиши функцию `min_rooms(meetings)`: `meetings` — список кортежей `(начало, конец)` в любом порядке, где `начало < конец`. Если одна встреча заканчивается в тот же момент, когда начинается другая, им хватит одной комнаты. Исходный список не меняй.
--- starter
def min_rooms(meetings):
    return len(meetings)
--- tests
assert min_rooms([]) == 0, "Нет встреч — 0 комнат"
assert min_rooms([(9, 10)]) == 1, "Одна встреча"
assert min_rooms([(0, 30), (5, 10), (15, 20)]) == 2, "Две комнаты"
assert min_rooms([(10, 11), (9, 10), (11, 12)]) == 1, "Встречи встык помещаются в одну комнату"
assert min_rooms([(1, 5), (2, 6), (3, 7)]) == 3, "Все три пересекаются"
assert min_rooms([(1, 10), (2, 3), (4, 5), (6, 7)]) == 2, "Одна длинная и три коротких"
m = [(5, 6), (1, 2)]
min_rooms(m)
assert m == [(5, 6), (1, 2)], "Исходный список не изменился"
--- solution
import heapq

def min_rooms(meetings):
    ends = []
    for start, end in sorted(meetings):
        if ends and ends[0] <= start:
            heapq.heapreplace(ends, end)
        else:
            heapq.heappush(ends, end)
    return len(ends)
--- hint
Отсортируй встречи по началу и храни в min-куче времена окончания. Если самая ранняя комната уже освободилась, переиспользуй её, иначе нужна новая.
```

```exercise
# Острова на карте
Классика собеседований. Напиши функцию `count_islands(grid)`: `grid` — список строк одинаковой длины, `1` — суша, `0` — вода. Остров — это клетки суши, соединённые по горизонтали или вертикали. Верни число островов.
--- starter
def count_islands(grid):
    pass
--- tests
assert count_islands([]) == 0, "Пустая карта"
assert count_islands(["000", "000"]) == 0, "Сплошная вода"
assert count_islands(["1"]) == 1, "Одна клетка суши"
assert count_islands(["110", "010", "001"]) == 2, "Диагональ не соединяет"
assert count_islands(["101", "000", "101"]) == 4, "Четыре острова по углам"
assert count_islands(["111", "101", "111"]) == 1, "Кольцо — один остров"
assert count_islands(["1" * 100] * 100) == 1, "Большой материк 100x100"
--- solution
def count_islands(grid):
    land = {(r, c) for r, row in enumerate(grid) for c, cell in enumerate(row) if cell == "1"}
    count = 0
    while land:
        count += 1
        stack = [land.pop()]
        while stack:
            r, c = stack.pop()
            for cell in [(r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)]:
                if cell in land:
                    land.remove(cell)
                    stack.append(cell)
    return count
--- hint
Это компоненты связности на сетке. Найдя непосещённую сушу, увеличь счётчик и «затопи» весь остров обходом с помощью стека или очереди.
```
