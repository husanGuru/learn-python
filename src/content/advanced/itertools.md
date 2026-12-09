---
title: itertools и ленивые вычисления
xp: 30
minutes: 14
---

Ты уже знаешь генераторы: они выдают значения по одному и только тогда, когда их просят. Это и называется **ленивыми вычислениями**. Модуль `itertools` из стандартной библиотеки — набор готовых «деталей» для работы с такими потоками: склеить, обрезать, перебрать все пары, посчитать накопительный итог.

Зачем это нужно? Чтобы не писать одни и те же циклы заново и не держать в памяти миллионы элементов ради первых десяти.

## Бесконечные потоки и islice

`count()` считает без конца, `cycle()` крутит последовательность по кругу. Обычный срез у них не взять, зато есть `islice` — «ленивый срез»:

```python
from itertools import count, cycle, islice

print(list(islice(count(10, 5), 4)))
print(list(islice(cycle(["красный", "жёлтый", "зелёный"]), 7)))
```

```warn
Не вызывай `list()`, `sum()` или `max()` прямо от бесконечного потока: программа никогда не закончит работу. Сначала ограничь его через `islice` или `takewhile`.
```

## Ничего лишнего

Посмотри, когда на самом деле вызывается функция:

```python
from itertools import count, islice

def square(x):
    print("считаю квадрат", x)
    return x * x

squares = (square(n) for n in count(1))
print("Генератор создан, но ещё ничего не посчитано")
print(list(islice(squares, 3)))
```

Источник бесконечный, а посчитано ровно три квадрата.

## takewhile, dropwhile и chain

`takewhile` берёт элементы, **пока** условие истинно, `dropwhile` — пропускает их, пока истинно, а дальше отдаёт всё. `chain` склеивает несколько коллекций в один поток без копирования.

```python
from itertools import takewhile, dropwhile, chain

temps = [3, 5, 8, -1, 4]
print(list(takewhile(lambda t: t > 0, temps)))
print(list(dropwhile(lambda t: t > 0, temps)))
print(list(chain([1, 2], (3, 4), "аб")))
```

## accumulate: накопительный итог

```python
from itertools import accumulate

income = [100, -30, 50, -80]
print(list(accumulate(income)))
print(list(accumulate(income, initial=500)))
print(list(accumulate([3, 1, 4, 1, 5], max)))
```

Вторым аргументом можно передать свою функцию: с `max` получится «рекорд на текущий момент».

## Комбинаторика

Вместо трёх вложенных циклов — одна функция:

```python
from itertools import product, combinations, permutations

print(list(product(["S", "M"], ["белый", "чёрный"])))
print(list(combinations("ABC", 2)))
print(list(permutations("ABC", 2)))
```

- `product` — все сочетания «каждый с каждым» из разных наборов;
- `combinations` — выбор без учёта порядка (`AB` и `BA` — одно и то же);
- `permutations` — порядок важен.

## groupby

`groupby` объединяет **соседние** элементы с одинаковым ключом и выдаёт пары «ключ, группа»:

```python
from itertools import groupby

orders = [("пн", 200), ("пн", 150), ("вт", 300), ("пн", 50)]

for day, group in groupby(orders, key=lambda o: o[0]):
    print(day, [amount for _, amount in group])
```

«пн» встретился дважды, потому что последний заказ стоит отдельно. Если нужна одна группа на ключ, сначала отсортируй данные по тому же ключу.

```predict
from itertools import islice

it = iter(range(10))
print(list(islice(it, 3)))
print(next(it))
--- explain
`islice` берёт элементы из итератора и они из него исчезают. После трёх взятых (`0, 1, 2`) следующий `next()` отдаёт `3`.
```

```predict
from itertools import groupby

print([key for key, _ in groupby("aabaa")])
--- explain
`groupby` склеивает только **соседние** одинаковые элементы: `aa`, `b`, `aa`. Буква `a` встречается в двух разных группах, поэтому ключей три: `['a', 'b', 'a']`.
```

```quiz
? Что выведет `list(takewhile(lambda x: x < 3, [1, 2, 5, 1]))`?
- `[1, 2, 1]`
+ `[1, 2]`
- `[5, 1]`
> `takewhile` останавливается на первом элементе, который не подходит, и дальше не смотрит. Этим он отличается от `filter`.
```

```quiz
? Сколько пар даст `combinations(["Аня", "Боря", "Вика", "Гена"], 2)`?
- 16
- 12
+ 6
> Порядок не важен и пары с самим собой не берутся: 4 * 3 / 2 = 6. `permutations` дал бы 12, а `product` списка на себя — 16.
```

```exercise
# Кратные числа
Напиши функцию `multiples(k, n)`, которая возвращает список первых `n` положительных чисел, кратных `k`. Используй `count` и `islice` из `itertools`.
--- starter
from itertools import count, islice

def multiples(k, n):
    pass
--- tests
assert multiples(3, 4) == [3, 6, 9, 12], "multiples(3, 4) → [3, 6, 9, 12]"
assert multiples(10, 1) == [10], "multiples(10, 1) → [10]"
assert multiples(7, 0) == [], "При n = 0 список пуст"
assert len(multiples(2, 1000)) == 1000 and multiples(2, 1000)[-1] == 2000, "Работает и для большого n"
assert "islice(" in _code and "count(" in _code, "Используй count и islice"
--- solution
from itertools import count, islice

def multiples(k, n):
    return list(islice(count(k, k), n))
--- hint
`count(start, step)` умеет начинать с любого числа и шагать на любую величину.
```

```exercise
# Расписание турнира
Каждый игрок должен сыграть с каждым ровно один раз. Напиши `matches(players)`, которая возвращает список строк вида `Аня - Боря` — в том порядке, в каком игроки стоят в списке.
--- starter
from itertools import combinations

def matches(players):
    pass
--- tests
assert matches(["Аня", "Боря", "Вика"]) == ["Аня - Боря", "Аня - Вика", "Боря - Вика"], "Для трёх игроков — три матча"
assert matches(["X", "Y"]) == ["X - Y"], "Для двух игроков — один матч"
assert matches(["Один"]) == [], "С одним игроком матчей нет"
assert matches([]) == [], "Пустой список → пустое расписание"
assert len(matches(list("abcdef"))) == 15, "Для шести игроков — 15 матчей"
--- solution
from itertools import combinations

def matches(players):
    return [f"{a} - {b}" for a, b in combinations(players, 2)]
--- hint
`combinations(players, 2)` выдаёт кортежи из двух игроков — распакуй их прямо в генераторе списка.
```

```exercise
# Выручка по дням
Касса присылает список продаж `(день, сумма)` **в произвольном порядке**. Напиши `daily_totals(sales)`, которая возвращает список кортежей `(день, итого)`, отсортированный по дню. Дни — строки вида `2026-03-01`.
--- starter
from itertools import groupby

def daily_totals(sales):
    pass
--- tests
data = [("2026-03-02", 100), ("2026-03-01", 50), ("2026-03-02", 25), ("2026-03-01", 5)]
assert daily_totals(data) == [("2026-03-01", 55), ("2026-03-02", 125)], "Продажи одного дня складываются, дни идут по порядку"
assert daily_totals([("2026-01-01", 7)]) == [("2026-01-01", 7)], "Одна продажа"
assert daily_totals([]) == [], "Нет продаж → пустой список"
assert data[0] == ("2026-03-02", 100), "Исходный список не должен меняться"
--- solution
from itertools import groupby

def daily_totals(sales):
    key = lambda sale: sale[0]
    result = []
    for day, group in groupby(sorted(sales, key=key), key=key):
        result.append((day, sum(amount for _, amount in group)))
    return result
--- hint
Сначала `sorted(...)` по дню, потом `groupby` с тем же ключом. В каждой группе просуммируй суммы.
```

```exercise bug
# Сжатие повторов
Функция `compress(text)` сжимает подряд идущие одинаковые символы: `aaabcc` → `a3b1c2`. Сейчас она падает с ошибкой. Найди причину.
--- starter
from itertools import groupby

def compress(text):
    return "".join(f"{ch}{len(group)}" for ch, group in groupby(text))
--- tests
assert compress("aaabcc") == "a3b1c2", "compress('aaabcc') → 'a3b1c2'"
assert compress("abc") == "a1b1c1", "Без повторов — везде единицы"
assert compress("") == "", "Пустая строка → пустая строка"
assert compress("aabaa") == "a2b1a2", "Разделённые группы считаются отдельно"
--- solution
from itertools import groupby

def compress(text):
    return "".join(f"{ch}{sum(1 for _ in group)}" for ch, group in groupby(text))
--- hint
`group` в `groupby` — это итератор, а не список, у него нет длины. Посчитай элементы другим способом.
```

```exercise
# Когда уйдём в минус
На счёте `start` рублей. `operations` — поток изменений баланса (пополнения положительные, траты отрицательные), он может быть **бесконечным**. Напиши `first_overdraft(start, operations)`: номер (с 1) первой операции, после которой баланс стал меньше нуля. Если поток закончился и этого не случилось, верни `None`.
--- starter
from itertools import accumulate

def first_overdraft(start, operations):
    pass
--- tests
from itertools import repeat, chain
assert first_overdraft(100, [-50, -30, -40, 500]) == 3, "first_overdraft(100, [-50, -30, -40, 500]) → 3"
assert first_overdraft(10, [-11]) == 1, "Минус уже после первой операции"
assert first_overdraft(10, [-10]) is None, "Ноль — это ещё не минус"
assert first_overdraft(0, []) is None, "Нет операций → None"
assert first_overdraft(100, repeat(-30)) == 4, "Должно работать с бесконечным потоком: не превращай его в список"
def stream():
    yield -5
    yield -10
    raise AssertionError("прочитано лишнее")
assert first_overdraft(7, stream()) == 2, "Читай операции только до первого минуса"
--- solution
from itertools import accumulate

def first_overdraft(start, operations):
    balances = accumulate(operations, initial=start)
    for number, balance in enumerate(balances):
        if number > 0 and balance < 0:
            return number
    return None
--- hint
`accumulate(operations, initial=start)` лениво выдаёт балансы. Пройди по ним циклом с `enumerate` и выйди через `return`, как только баланс отрицательный.
```
