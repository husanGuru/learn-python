---
title: "Два указателя и скользящее окно"
xp: 30
minutes: 16
---

Многие задачи на списки и строки решаются «в лоб» двумя вложенными циклами за `O(n²)`. Для тысячи элементов это терпимо, для миллиона — уже нет. Техники **двух указателей** и **скользящего окна** часто превращают такое решение в `O(n)`: мы не начинаем перебор заново, а двигаем два индекса только вперёд или навстречу друг другу.

## Указатели навстречу

Проверим, палиндром ли строка: один указатель в начале, другой в конце, сходимся к середине.

```python
def is_palindrome(s):
    left, right = 0, len(s) - 1
    while left < right:
        if s[left] != s[right]:
            return False
        left += 1
        right -= 1
    return True

print(is_palindrome("шалаш"))
print(is_palindrome("питон"))
```

## Пара с нужной суммой

Дан **отсортированный** список. Есть ли в нём два числа с суммой `target`? Смотрим на крайние:

- сумма мала — двигаем левый указатель вправо, сумма вырастет;
- сумма велика — двигаем правый влево, сумма уменьшится.

```python
def pair_sum(nums, target):
    left, right = 0, len(nums) - 1
    while left < right:
        s = nums[left] + nums[right]
        print(f"{nums[left]} + {nums[right]} = {s}")
        if s == target:
            return nums[left], nums[right]
        if s < target:
            left += 1
        else:
            right -= 1
    return None

print(pair_sum([1, 3, 4, 6, 8, 11], 10))
```

Каждый шаг отбрасывает одно число навсегда, поэтому шагов не больше `n`.

```warn
Этот приём работает только на отсортированных данных. На неотсортированном списке выбор «какой указатель двигать» не имеет смысла: либо сначала отсортируй (`O(n log n)`), либо используй хеш-таблицу.
```

## Читающий и пишущий

Другой вариант: оба указателя идут слева направо с разной скоростью. Так можно убрать дубликаты из отсортированного списка прямо на месте:

```python
def dedupe(nums):
    if not nums:
        return 0
    write = 1
    for read in range(1, len(nums)):
        if nums[read] != nums[write - 1]:
            nums[write] = nums[read]
            write += 1
    return write

data = [1, 1, 2, 2, 2, 3, 5, 5]
n = dedupe(data)
print(data[:n])
```

```predict
nums = [1, 1, 2, 3, 3]
write = 1
for read in range(1, len(nums)):
    if nums[read] != nums[write - 1]:
        nums[write] = nums[read]
        write += 1
print(write, nums)
--- explain
Читающий указатель находит новые значения и копирует их в позицию пишущего. Значит, `write = 3`, а первые три элемента — `1, 2, 3`. Но «хвост» никто не очищал: он остался от старого списка, поэтому весь список выглядит как `[1, 2, 3, 3, 3]`. Поэтому функция возвращает длину, а не просто список.
```

## Окно фиксированной длины

Нужна максимальная выручка за 3 дня подряд. Можно каждый раз считать `sum` заново, а можно **сдвигать окно**: прибавить новый элемент и вычесть ушедший.

```python
def best_sum(nums, k):
    window = sum(nums[:k])
    best = window
    for i in range(k, len(nums)):
        window += nums[i] - nums[i - k]
        best = max(best, window)
    return best

sales = [5, 2, 8, 1, 9, 3, 4]
print(best_sum(sales, 3))
```

```predict
nums = [2, 1, 5, 1, 3, 2]
k = 3
window = sum(nums[:k])
sums = [window]
for i in range(k, len(nums)):
    window += nums[i] - nums[i - k]
    sums.append(window)
print(sums)
--- explain
Первое окно `2 + 1 + 5 = 8`. Дальше сдвигаем: `8 + 1 - 2 = 7`, `7 + 3 - 1 = 9`, `9 + 2 - 5 = 6`. Всего окон `len(nums) - k + 1 = 4`.
```

## Окно переменной длины

Самый мощный вариант: правый край расширяет окно, а левый сжимает его, когда нарушается условие. Найдём самую длинную подстроку без повторяющихся символов:

```python
def longest_unique(s):
    seen = set()
    left = best = 0
    for right, ch in enumerate(s):
        while ch in seen:
            seen.remove(s[left])
            left += 1
        seen.add(ch)
        best = max(best, right - left + 1)
    return best

print(longest_unique("abcabcbb"))
print(longest_unique("питонист"))
```

```info
Внутри `for` есть `while`, но это всё равно `O(n)`: левый указатель за всё время продвинется не более чем на `n` позиций. Считай общее число шагов, а не количество вложенных циклов.
```

Сравним скорость на деле:

```python
def slow(nums, k):
    ops = 0
    for i in range(len(nums) - k + 1):
        for j in range(i, i + k):
            ops += 1
    return ops

def fast(nums, k):
    return len(nums)  # каждый элемент входит в окно один раз

data = list(range(10000))
print("Заново каждый раз:", slow(data, 500), "операций")
print("Скользящее окно:  ", fast(data, 500), "шагов")
```

```quiz
? Что обязательно нужно, чтобы искать пару с заданной суммой указателями навстречу?
+ Отсортированный список
- Только положительные числа
- Чётная длина списка
> Порядок гарантирует: сдвиг левого указателя увеличивает сумму, правого — уменьшает.
```

```quiz
? Окно длины `k` сдвигается на один элемент вправо. Как обновить его сумму?
- Посчитать `sum` всего окна заново
+ Прибавить вошедший элемент и вычесть вышедший
- Умножить старую сумму на `k`
> Это `O(1)` на сдвиг вместо `O(k)`.
```

```exercise bug
# Баг в скользящем окне
Функция `longest_distinct(s)` должна вернуть длину самой длинной подстроки без повторяющихся символов. На строках вроде `"abba"` она ошибается: левая граница окна сдвигается недостаточно. Найди и исправь ошибку.
--- starter
def longest_distinct(s):
    seen = set()
    left = best = 0
    for right, ch in enumerate(s):
        if ch in seen:
            seen.remove(s[left])
            left += 1
        seen.add(ch)
        best = max(best, right - left + 1)
    return best
--- tests
assert longest_distinct("abcabcbb") == 3, "abc — три символа"
assert longest_distinct("") == 0, "Пустая строка — 0"
assert longest_distinct("bbbbb") == 1, "Все символы одинаковые"
assert longest_distinct("abba") == 2, "abba: после второй b окно должно сжаться до одного символа"
assert longest_distinct("pwwkew") == 3, "wke — три символа"
assert longest_distinct("dvdf") == 3, "vdf — три символа"
assert longest_distinct("a" * 1000 + "b") == 2, "Длинный повтор"
--- solution
def longest_distinct(s):
    seen = set()
    left = best = 0
    for right, ch in enumerate(s):
        while ch in seen:
            seen.remove(s[left])
            left += 1
        seen.add(ch)
        best = max(best, right - left + 1)
    return best
--- hint
Один сдвиг левой границы не всегда убирает повтор. Окно нужно сжимать, пока повтор не исчезнет.
```

```exercise
# Разворот на месте
Напиши функцию `reverse_in_place(items)`, которая разворачивает список, меняя элементы местами двумя указателями. Новый список не создавай и ничего не возвращай. Метод `reverse`, функцию `reversed` и срез с шагом `-1` использовать нельзя.
--- starter
def reverse_in_place(items):
    pass
--- tests
a = [1, 2, 3, 4]
r = reverse_in_place(a)
assert a == [4, 3, 2, 1], "Чётная длина: [1, 2, 3, 4] превращается в [4, 3, 2, 1]"
assert r is None, "Функция ничего не возвращает"
b = [1, 2, 3]
reverse_in_place(b)
assert b == [3, 2, 1], "Нечётная длина"
c = []
reverse_in_place(c)
assert c == [], "Пустой список не ломает функцию"
d = ["x"]
reverse_in_place(d)
assert d == ["x"], "Один элемент остаётся на месте"
assert "reverse(" not in _code and "reversed(" not in _code and "::-1" not in _code, "Обойдись без reverse, reversed и [::-1]"
--- solution
def reverse_in_place(items):
    left, right = 0, len(items) - 1
    while left < right:
        items[left], items[right] = items[right], items[left]
        left += 1
        right -= 1
--- hint
Поменяй местами `items[left]` и `items[right]`, затем сдвинь оба указателя к середине.
```

```exercise
# Слияние двух лент
Напиши функцию `merge_sorted(a, b)`: оба списка отсортированы по возрастанию, нужно вернуть общий отсортированный список за `O(n + m)`. Исходные списки не меняй. Функцию `sorted` и метод `sort` использовать нельзя.
--- starter
def merge_sorted(a, b):
    return a + b
--- tests
assert merge_sorted([1, 4, 7], [2, 3, 9]) == [1, 2, 3, 4, 7, 9], "Обычное слияние"
assert merge_sorted([], [1, 2]) == [1, 2], "Первый список пуст"
assert merge_sorted([5], []) == [5], "Второй список пуст"
assert merge_sorted([1, 2, 2], [2, 2]) == [1, 2, 2, 2, 2], "Повторы сохраняются"
assert merge_sorted([10, 11], [1, 2]) == [1, 2, 10, 11], "Все элементы b меньше"
x, y = [1, 3], [2]
merge_sorted(x, y)
assert x == [1, 3] and y == [2], "Исходные списки не изменились"
import re
assert not re.search(r"\bsorted\s*\(|\.sort\s*\(", _code), "Обойдись без sorted и sort"
--- solution
def merge_sorted(a, b):
    result = []
    i = j = 0
    while i < len(a) and j < len(b):
        if a[i] <= b[j]:
            result.append(a[i])
            i += 1
        else:
            result.append(b[j])
            j += 1
    result.extend(a[i:])
    result.extend(b[j:])
    return result
--- hint
Держи по указателю на каждый список и забирай меньший из двух текущих элементов. Когда один список кончится, добавь хвост другого.
```

```exercise
# Самая жаркая неделя
Метеостанция записывает температуру каждый день. Напиши функцию `best_window(temps, k)`: верни кортеж `(начальный_индекс, средняя_температура)` для `k` дней подряд с наибольшим средним. Среднее округли до 2 знаков. Если таких окон несколько, берётся самое раннее. Если `k` меньше 1 или больше длины списка, верни `None`.
--- starter
def best_window(temps, k):
    pass
--- tests
assert best_window([10, 20, 30, 15], 2) == (1, 25.0), "Лучшее окно начинается с индекса 1"
assert best_window([5, 1, 1, 5], 1) == (0, 5.0), "При равенстве — самое раннее окно"
assert best_window([1, 2, 4], 3) == (0, 2.33), "Окно во весь список, среднее округлено"
assert best_window([-5, -2, -8, -1], 2) == (0, -3.5), "Отрицательные температуры"
assert best_window([1, 2], 3) is None, "k больше длины — None"
assert best_window([1, 2], 0) is None, "k = 0 — None"
assert best_window([], 1) is None, "Нет данных — None"
big = [0] * 100000
big[70000] = 50000
assert best_window(big, 50000) == (20001, 1.0), "Должно быстро работать на больших данных"
--- solution
def best_window(temps, k):
    if k < 1 or k > len(temps):
        return None
    window = sum(temps[:k])
    best, start = window, 0
    for i in range(k, len(temps)):
        window += temps[i] - temps[i - k]
        if window > best:
            best, start = window, i - k + 1
    return start, round(best / k, 2)
--- hint
Сравнивай суммы, а делить на `k` достаточно один раз в конце. Обновляй лучшее только при строгом `>` — тогда останется самое раннее окно.
```

```exercise
# Рекламный бюджет
Есть список расходов на рекламу по дням (все числа положительные). Напиши функцию `longest_within(costs, budget)`: максимальное число дней **подряд**, суммарный расход за которые не превышает `budget`. Если ни один день не помещается, верни `0`.
--- starter
def longest_within(costs, budget):
    pass
--- tests
assert longest_within([3, 1, 2, 1, 1, 5], 5) == 4, "Дни 1, 2, 1, 1 дают в сумме 5"
assert longest_within([10, 20], 5) == 0, "Ничего не помещается"
assert longest_within([], 100) == 0, "Нет дней — 0"
assert longest_within([1, 1, 1], 100) == 3, "Помещается всё"
assert longest_within([5], 5) == 1, "Ровно в бюджет — тоже подходит"
assert longest_within([4, 9, 1, 1], 3) == 2, "Дорогой день посередине нужно пропустить"
assert longest_within([1] * 100000, 50000) == 50000, "Должно быстро работать на больших данных"
--- solution
def longest_within(costs, budget):
    left = total = best = 0
    for right, cost in enumerate(costs):
        total += cost
        while total > budget:
            total -= costs[left]
            left += 1
        best = max(best, right - left + 1)
    return best
--- hint
Расширяй окно вправо и прибавляй расход. Пока сумма больше бюджета, убирай дни слева. После этого длина окна — `right - left + 1`.
```
