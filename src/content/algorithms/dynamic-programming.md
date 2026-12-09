---
title: "Динамическое программирование"
xp: 40
minutes: 22
---

**Динамическое программирование** (ДП) звучит страшно, но идея простая: если задача распадается на подзадачи поменьше и они **повторяются**, реши каждую один раз и запомни ответ.

## Проблема повторных вычислений

Числа Фибоначчи через обычную рекурсию считаются катастрофически долго:

```python
calls = 0

def fib(n):
    global calls
    calls += 1
    if n < 2:
        return n
    return fib(n - 1) + fib(n - 2)

print(fib(20), "— вызовов:", calls)
```

Больше двадцати тысяч вызовов ради двадцатого числа! `fib(18)`, `fib(17)` и остальные считаются снова и снова.

## Мемоизация: сверху вниз

Добавим кеш — получим тот самый `lru_cache`, с которым ты уже знаком:

```python
from functools import lru_cache

@lru_cache(maxsize=None)
def fib(n):
    if n < 2:
        return n
    return fib(n - 1) + fib(n - 2)

print(fib(90))
print(fib.cache_info())
```

Теперь каждое значение вычисляется ровно один раз: `O(n)` вместо экспоненты.

## Табуляция: снизу вверх

Второй способ — без рекурсии: начинаем с самых маленьких подзадач и заполняем таблицу.

```python
def fib(n):
    prev, cur = 0, 1
    for _ in range(n):
        prev, cur = cur, prev + cur
    return prev

print(fib(90))
print(len(str(fib(5000))), "цифр в fib(5000)")
```

Тут даже таблица не нужна: хватает двух последних значений.

```predict
coins = [2, 5]
dp = [0] + [float("inf")] * 7
for s in range(1, 8):
    for c in coins:
        if c <= s:
            dp[s] = min(dp[s], dp[s - c] + 1)
print(dp[7], dp[3], dp[6])
--- explain
`7 = 2 + 5` — две монеты. Тройку набрать нельзя (меньше пятёрки, а двойка оставляет единицу), поэтому там остаётся `inf`. `6 = 2 + 2 + 2` — три монеты. Значения `inf` в таблице означают «этот вариант невозможен».
```

## Как решать задачи на ДП

1. **Состояние** — что означает `dp[i]`? Сформулируй словами.
2. **Переход** — как получить `dp[i]` из меньших значений?
3. **База** — какие значения известны сразу?
4. **Ответ** — где он лежит?

Пример: по лестнице из `n` ступенек можно шагать на 1 или 2. Сколько способов подняться? `dp[i]` — число способов добраться до ступеньки `i`. Последний шаг был с `i-1` или с `i-2`, значит `dp[i] = dp[i-1] + dp[i-2]`.

```python
def stairs(n):
    dp = [0] * (n + 1)
    dp[0] = 1
    for i in range(1, n + 1):
        dp[i] = dp[i - 1]
        if i >= 2:
            dp[i] += dp[i - 2]
    print(dp)
    return dp[n]

print("Способов:", stairs(6))
```

## Размен монет: почему не жадность

Нужно набрать сумму минимальным числом монет. Жадный подход «бери самую крупную» может ошибаться:

```python
def greedy(coins, amount):
    used = []
    for c in sorted(coins, reverse=True):
        while amount >= c:
            amount -= c
            used.append(c)
    return used

print(greedy([1, 3, 4], 6))  # три монеты, хотя хватило бы двух: 3 + 3
```

ДП перебирает все варианты последней монеты: `dp[s] = 1 + min(dp[s - c])`.

```python
def min_coins(coins, amount):
    dp = [0] + [float("inf")] * amount
    for s in range(1, amount + 1):
        for c in coins:
            if c <= s:
                dp[s] = min(dp[s], dp[s - c] + 1)
    return dp[amount]

print(min_coins([1, 3, 4], 6))
print(min_coins([5], 3))  # inf — набрать нельзя
```

## Двумерные таблицы

Иногда состояние задаётся двумя числами. Сколько путей из левого верхнего угла поля в правый нижний, если ходить только вправо и вниз?

```python
def paths(rows, cols):
    dp = [[1] * cols for _ in range(rows)]
    for r in range(1, rows):
        for c in range(1, cols):
            dp[r][c] = dp[r - 1][c] + dp[r][c - 1]
    for row in dp:
        print(row)
    return dp[-1][-1]

print("Путей:", paths(3, 4))
```

```predict
rows, cols = 3, 3
dp = [[1] * cols for _ in range(rows)]
for r in range(1, rows):
    for c in range(1, cols):
        dp[r][c] = dp[r - 1][c] + dp[r][c - 1]
print(dp[1], dp[2][2])
--- explain
Первая строка и первый столбец заполнены единицами: туда ведёт один путь. Во второй строке: `[1, 1+1, 2+1]` = `[1, 2, 3]`. В последней клетке `dp[2][2] = dp[1][2] + dp[2][1] = 3 + 3 = 6`.
```

```tip
Начинай с рекурсивного решения с `lru_cache` — оно ближе к тому, как мы рассуждаем. Если глубина рекурсии получается большой (тысячи), перепиши на цикл с таблицей.
```

```quiz
? Когда ДП даёт выигрыш?
+ Когда одни и те же подзадачи решаются много раз
- Когда нужно отсортировать список
- Всегда, когда есть рекурсия
> Если подзадачи не пересекаются (как в сортировке слиянием), запоминать нечего.
```

```quiz
? Чем табуляция отличается от мемоизации?
- Табуляция всегда медленнее по асимптотике
+ Табуляция заполняет таблицу циклом снизу вверх, мемоизация кеширует рекурсию сверху вниз
- Мемоизация не хранит результаты
> Это два способа реализовать одну и ту же идею.
```

```order
# Можно ли набрать сумму
Собери функцию, которая отвечает, можно ли набрать сумму монетами заданных номиналов (по числу монет не ограничены).
--- lines
def can_make(coins, amount):
    dp = [True] + [False] * amount
    for s in range(1, amount + 1):
        for c in coins:
            if c <= s and dp[s - c]:
                dp[s] = True
    return dp[amount]
print(can_make([3, 5], 8), can_make([3, 5], 4))
--- explain
Таблица создаётся первой: нулевую сумму набрать можно всегда. Затем для каждой суммы проверяем все монеты, а ответ берём после циклов. Вывод: `True False` (`8 = 3 + 5`, а `4` набрать нельзя).
```

```exercise
# Лестница с большим шагом
Напиши функцию `count_ways(n)`: сколькими способами можно подняться на `n` ступенек, шагая на 1, 2 или 3. Для `n = 0` способ один (никуда не идти). Функция должна быстро работать для `n = 100`.
--- starter
def count_ways(n):
    pass
--- tests
assert count_ways(0) == 1, "count_ways(0) → 1"
assert count_ways(1) == 1, "count_ways(1) → 1"
assert count_ways(2) == 2, "count_ways(2) → 2"
assert count_ways(3) == 4, "count_ways(3) → 4"
assert count_ways(5) == 13, "count_ways(5) → 13"
assert count_ways(100) == 180396380815100901214157639, "count_ways(100) считается быстро и точно"
--- solution
def count_ways(n):
    a, b, c = 1, 0, 0  # способы для i, i-1, i-2
    for _ in range(n):
        a, b, c = a + b + c, a, b
    return a
--- hint
`dp[i] = dp[i-1] + dp[i-2] + dp[i-3]`. Обычная рекурсия без кеша для 100 не дождётся ответа.
```

```exercise
# Грабитель клумб
Садовник собирает цветы с клумб, стоящих в ряд, но две соседние клумбы трогать нельзя. Напиши функцию `max_flowers(beds)`: `beds` — список количеств цветов (не отрицательных), верни наибольшую возможную сумму.
--- starter
def max_flowers(beds):
    pass
--- tests
assert max_flowers([]) == 0, "Нет клумб — 0"
assert max_flowers([5]) == 5, "Одна клумба"
assert max_flowers([2, 9]) == 9, "Из двух соседних берём большую"
assert max_flowers([1, 2, 3, 1]) == 4, "1 + 3 = 4"
assert max_flowers([2, 7, 9, 3, 1]) == 12, "2 + 9 + 1 = 12"
assert max_flowers([10, 1, 1, 10]) == 20, "Крайние клумбы, а не через одну"
assert max_flowers([1] * 1001) == 501, "Должно быстро работать на длинном ряду"
--- solution
def max_flowers(beds):
    skip, best = 0, 0
    for flowers in beds:
        skip, best = best, max(best, skip + flowers)
    return best
--- hint
Для каждой клумбы выбор из двух: пропустить её (остаётся лучший результат до этого) или взять (её цветы плюс лучший результат без соседа).
```

```exercise
# Кассовый аппарат
Напиши функцию `change(coins, amount)`: верни **список монет** наименьшей длины, дающих в сумме `amount`, отсортированный по убыванию. Монет каждого номинала сколько угодно. Если набрать сумму нельзя, верни `None`. Для `amount = 0` верни пустой список.
--- starter
def change(coins, amount):
    pass
--- tests
assert change([1, 3, 4], 6) == [3, 3], "Жадность тут ошибается: нужно [3, 3]"
assert change([1, 5, 10], 28) == [10, 10, 5, 1, 1, 1], "28 = 10+10+5+1+1+1"
assert change([5, 10], 3) is None, "Набрать нельзя"
assert change([2], 0) == [], "Нулевая сумма — пустой список"
assert change([7, 5], 24) == [7, 7, 5, 5], "24 = 7+7+5+5"
r = change([186, 419, 83, 408], 6249)
assert r is not None and sum(r) == 6249 and len(r) == 20, "Большая сумма: 20 монет"
--- solution
def change(coins, amount):
    best = [[]] + [None] * amount
    for s in range(1, amount + 1):
        for c in coins:
            if c <= s and best[s - c] is not None:
                if best[s] is None or len(best[s - c]) + 1 < len(best[s]):
                    best[s] = best[s - c] + [c]
    if best[amount] is None:
        return None
    return sorted(best[amount], reverse=True)
--- hint
Это размен монет, но в таблице храни не число монет, а сам набор (или запоминай последнюю монету и восстанови ответ). `None` означает, что сумму набрать нельзя.
```

```exercise
# Подсказка «возможно, вы имели в виду»
Поисковики исправляют опечатки с помощью **расстояния редактирования**: минимального числа операций (вставить, удалить или заменить один символ), чтобы из строки `a` получить `b`. Напиши функцию `edit_distance(a, b)`.
--- starter
def edit_distance(a, b):
    pass
--- tests
assert edit_distance("кот", "кот") == 0, "Одинаковые строки — 0"
assert edit_distance("кот", "кит") == 1, "Одна замена"
assert edit_distance("кот", "крот") == 1, "Одна вставка"
assert edit_distance("", "abc") == 3, "Из пустой строки — три вставки"
assert edit_distance("abc", "") == 3, "В пустую строку — три удаления"
assert edit_distance("kitten", "sitting") == 3, "kitten → sitting за 3 операции"
assert edit_distance("пайтон", "питон") == 2, "пайтон → питон за 2 операции"
assert edit_distance("a" * 200, "b" * 200) == 200, "Длинные строки считаются быстро"
--- solution
def edit_distance(a, b):
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1]
--- hint
`dp[i][j]` — расстояние между первыми `i` символами `a` и первыми `j` символами `b`. Варианты: удаление `dp[i-1][j] + 1`, вставка `dp[i][j-1] + 1`, замена `dp[i-1][j-1] + 1` (или `+ 0`, если символы равны).
```
