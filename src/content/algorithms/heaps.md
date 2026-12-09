---
title: Кучи и heapq
xp: 30
minutes: 15
---

В поликлинике по записи принимают по очереди, а в скорой — сначала самого тяжёлого. Это **приоритетная очередь**: достаём не того, кто пришёл раньше, а того, кто важнее. Можно каждый раз искать минимум в списке (O(n)) или пересортировывать его, но есть способ лучше — **куча**.

## Что такое куча

**Минимальная куча** (min-heap) — двоичное дерево, где каждый родитель не больше своих потомков. Значит, в корне всегда минимум. Дерево заполняется по уровням слева направо, поэтому его удобно хранить в обычном списке: у элемента с индексом `i` потомки лежат в `2*i + 1` и `2*i + 2`.

В Python всё готово в модуле `heapq`:

```python
import heapq

heap = []
for x in [5, 1, 8, 3, 2]:
    heapq.heappush(heap, x)

print(heap)       # не отсортирован!
print(heap[0])    # но минимум всегда первый
```

```warn
Куча — это не отсортированный список. Гарантировано только, что `heap[0]` — минимум и что родитель не больше потомков. И не меняй такой список через `append` или `sort` где-то посередине работы — пользуйся функциями `heapq`.
```

## Достаём по одному

`heappop` забирает минимум и восстанавливает порядок. `heappush` и `heappop` стоят **O(log n)**: элемент движется только вдоль высоты дерева.

```python
import heapq

heap = [5, 1, 8, 3, 2]
heapq.heapify(heap)        # превращаем список в кучу за O(n)

while heap:
    print(heapq.heappop(heap), end=" ")
```

Получилась сортировка! Она так и называется — **пирамидальная** (heapsort), O(n log n).

```predict
import heapq

heap = [9, 4, 7, 1]
heapq.heapify(heap)
print(heap)
heapq.heappop(heap)
print(heap)
--- explain
`heapify` ставит минимум `1` в корень, и список получается `[1, 4, 7, 9]` (тут он случайно оказался отсортированным, но так бывает не всегда). `heappop` забирает корень, на его место ставит последний элемент `9` и «просеивает» вниз: `9` меняется местами с меньшим потомком `4`. Получается `[4, 9, 7]`.
```

```quiz
? Что гарантированно лежит в `heap[0]` у кучи из `heapq`?
- Последний добавленный элемент
+ Минимальный элемент
- Максимальный элемент
> `heapq` строит минимальную кучу.
```

## Максимум вместо минимума

Простой и распространённый приём — класть числа со знаком минус:

```python
import heapq

scores = [40, 95, 70]
heap = [-s for s in scores]
heapq.heapify(heap)
print(-heapq.heappop(heap))
print(-heapq.heappop(heap))
```

## Приоритетная очередь

Кладём в кучу кортежи `(приоритет, данные)`: кортежи сравниваются поэлементно, поэтому первым выйдет наименьший приоритет.

```python
import heapq

tasks = []
heapq.heappush(tasks, (3, "почистить почту"))
heapq.heappush(tasks, (1, "починить прод"))
heapq.heappush(tasks, (2, "код-ревью"))

while tasks:
    priority, name = heapq.heappop(tasks)
    print(priority, name)
```

```predict
import heapq

queue = [(2, "b"), (1, "z"), (2, "a")]
heapq.heapify(queue)
print([heapq.heappop(queue) for _ in range(3)])
--- explain
Кортежи сравниваются по частям: сначала приоритет, при равенстве — вторая часть. Поэтому `(1, "z")` первый, а из двух кортежей с приоритетом `2` раньше выходит тот, чья строка меньше: `"a"` перед `"b"`.
```

Если приоритеты совпадут, Python начнёт сравнивать вторые элементы. Словари сравнивать нельзя, и программа упадёт:

```python error
import heapq

queue = []
heapq.heappush(queue, (1, {"task": "a"}))
heapq.heappush(queue, (1, {"task": "b"}))
```

Решение — вставить посередине порядковый номер. Заодно равные приоритеты будут выходить в порядке поступления:

```python
import heapq
from itertools import count

order = count()
queue = []
for task in [{"task": "a"}, {"task": "b"}]:
    heapq.heappush(queue, (1, next(order), task))

print(heapq.heappop(queue)[2])
```

## Top-k

«Десять самых популярных товаров из миллиона» — не нужно сортировать всё. Держим минимальную кучу из `k` лучших: если она переросла `k`, выбрасываем наименьший. Это O(n log k) и всего O(k) памяти — данные могут идти бесконечным потоком.

```python
import heapq

def top_k(stream, k):
    heap = []
    for x in stream:
        heapq.heappush(heap, x)
        if len(heap) > k:
            heapq.heappop(heap)
    return sorted(heap, reverse=True)

print(top_k([5, 1, 9, 3, 7, 8], 3))
```

```tip
Для разовых задач есть готовые `heapq.nlargest(k, data, key=...)` и `heapq.nsmallest`. А если `k == 1`, просто бери `max` или `min`.
```

```quiz
? Нужно найти 3 самых больших числа в потоке, держа в памяти только 3 элемента. Какую кучу использовать?
+ Минимальную: самый слабый из лучших всегда сверху, и его легко выкинуть
- Максимальную: сверху самый большой
- Куча тут не поможет
> Решать нужно, кого выгнать из тройки, — а это наименьший из них.
```

```order
# Top-k из потока
Собери функцию `top_k`: она держит в минимальной куче не больше `k` лучших чисел и возвращает их по убыванию.
--- lines
import heapq
def top_k(stream, k):
    heap = []
    for x in stream:
        heapq.heappush(heap, x)
        if len(heap) > k:
            heapq.heappop(heap)
    return sorted(heap, reverse=True)
print(top_k([4, 8, 1, 9, 3], 2))
--- explain
Куча создаётся до цикла. В цикле сначала кладём новое число, а потом, если стало больше `k`, выбрасываем наименьшее. Сортируем и возвращаем после цикла. Результат: `[9, 8]`.
```

```exercise
# K самых маленьких
Напиши функцию `k_smallest(numbers, k)`: список из `k` наименьших чисел по возрастанию. Если `k` больше длины списка, верни все. Исходный список не меняй.
--- starter
def k_smallest(numbers, k):
    pass
--- tests
data = [7, 2, 9, 4, 1]
assert k_smallest(data, 3) == [1, 2, 4], "Три наименьших по возрастанию"
assert data == [7, 2, 9, 4, 1], "Исходный список не должен меняться"
assert k_smallest(data, 0) == [], "k = 0 → пустой список"
assert k_smallest([3, 1], 10) == [1, 3], "k больше длины → все элементы"
assert k_smallest([], 2) == [], "Пустой список → пустой список"
assert k_smallest([5, -1, 5, -1], 3) == [-1, -1, 5], "Повторы сохраняются"
--- solution
import heapq

def k_smallest(numbers, k):
    heap = list(numbers)
    heapq.heapify(heap)
    return [heapq.heappop(heap) for _ in range(min(k, len(heap)))]
--- hint
Сделай копию списка, преврати её в кучу через `heapify` и достань `min(k, len(heap))` элементов. Подойдёт и `heapq.nsmallest`.
```

```exercise
# Соединяем верёвки
Есть верёвки разной длины. Соединение двух стоит столько, сколько их общая длина, и получается новая верёвка. Напиши `min_cost(ropes)` — минимальную стоимость соединить все в одну. Для пустого списка или одной верёвки — 0.
--- starter
def min_cost(ropes):
    pass
--- tests
assert min_cost([4, 3, 2, 6]) == 29, "Для [4, 3, 2, 6] ответ 29"
assert min_cost([1, 2]) == 3, "Две верёвки — одно соединение"
assert min_cost([5]) == 0, "Одна верёвка — соединять нечего"
assert min_cost([]) == 0, "Пустой список → 0"
assert min_cost([1, 2, 3, 4, 5]) == 33, "Для [1..5] ответ 33"
assert min_cost([10, 10, 10, 10]) == 80, "Четыре по 10 → 80"
--- solution
import heapq

def min_cost(ropes):
    heap = list(ropes)
    heapq.heapify(heap)
    total = 0
    while len(heap) > 1:
        joined = heapq.heappop(heap) + heapq.heappop(heap)
        total += joined
        heapq.heappush(heap, joined)
    return total
--- hint
Всегда выгоднее соединять две самые короткие. Достань их из кучи, прибавь сумму к ответу и положи новую верёвку обратно.
```

```exercise
# Очередь техподдержки
Напиши класс `SupportQueue`. `add(client, urgency)` добавляет обращение: чем **больше** `urgency`, тем раньше его обслужат; при равной срочности — кто раньше пришёл. `serve()` возвращает имя следующего клиента или `None`, если очередь пуста. `len(queue)` — сколько человек ждёт.
--- starter
class SupportQueue:
    def __init__(self):
        self.heap = []

    def add(self, client, urgency):
        pass

    def serve(self):
        pass

    def __len__(self):
        return 0
--- tests
q = SupportQueue()
assert q.serve() is None, "Пустая очередь → None"
q.add("Яна", 1)
q.add("Борис", 5)
q.add("Вера", 3)
q.add("Анна", 5)
assert len(q) == 4, "В очереди четверо"
assert q.serve() == "Борис", "Самый срочный и пришедший раньше"
assert q.serve() == "Анна", "Та же срочность — следующий по времени прихода"
q.add("Глеб", 10)
assert q.serve() == "Глеб", "Новое срочное обращение обгоняет всех"
assert [q.serve(), q.serve()] == ["Вера", "Яна"], "Дальше по убыванию срочности"
assert len(q) == 0 and q.serve() is None, "Очередь опустела"
q.add("Я", 2)
q.add("А", 2)
assert q.serve() == "Я", "При равной срочности важен порядок прихода, а не алфавит"
--- solution
import heapq

class SupportQueue:
    def __init__(self):
        self.heap = []
        self.number = 0

    def add(self, client, urgency):
        self.number += 1
        heapq.heappush(self.heap, (-urgency, self.number, client))

    def serve(self):
        if not self.heap:
            return None
        return heapq.heappop(self.heap)[2]

    def __len__(self):
        return len(self.heap)
--- hint
Клади в кучу тройку `(-urgency, номер_по_порядку, client)`. Минус превращает минимальную кучу в максимальную по срочности.
```
