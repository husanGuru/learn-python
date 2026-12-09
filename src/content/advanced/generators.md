---
title: Генераторы и yield
xp: 30
minutes: 14
---

В прошлом уроке итераторы получались из готовых коллекций. А если нужен свой — например, бесконечный счётчик или читатель огромного лога? Проще всего написать **генератор**: функцию со словом `yield`.

## yield вместо return

`return` отдаёт результат и завершает функцию. `yield` отдаёт значение и **ставит функцию на паузу**: все переменные сохраняются, и в следующий раз она продолжит с того же места.

```python
def three():
    yield 1
    yield 2
    yield 3

for number in three():
    print(number)
```

Вызов такой функции ничего не выполняет, а возвращает объект-генератор. Это итератор, поэтому с ним работает `next()`:

```python
def steps():
    print("начало")
    yield "первый"
    print("продолжаю")
    yield "второй"
    print("конец")

gen = steps()
print("генератор создан")
print(next(gen))
print("— пауза —")
print(next(gen))
```

Следующий `next()` напечатал бы «конец» и бросил `StopIteration`.

## yield в цикле

Чаще всего `yield` стоит внутри цикла:

```python
def countdown(n):
    while n > 0:
        yield n
        n -= 1

print(list(countdown(5)))
print(sum(countdown(100)))
```

## Бесконечные последовательности

Генератор считает значения по одному, поэтому может быть бесконечным. Главное — вовремя остановиться снаружи:

```python
def powers_of_two():
    value = 1
    while True:
        yield value
        value *= 2

for p in powers_of_two():
    if p > 100:
        break
    print(p, end=" ")
```

```warn
`list(powers_of_two())` никогда не закончится: список попытается собрать бесконечность. Бесконечный генератор обходи только с `break` или бери нужное количество через `next()`.
```

## Выражение-генератор

Короткая форма — как генератор списка, но в круглых скобках. Список в памяти не создаётся:

```python
squares = (n * n for n in range(1_000_000))
print(next(squares))
print(next(squares))
print(next(squares))
```

## Конвейеры

Генераторы удобно соединять: каждый берёт элементы у предыдущего и передаёт дальше. Данные текут по одному, как по ленте:

```python
def only_errors(lines):
    for line in lines:
        if line.startswith("ERROR"):
            yield line

def messages(lines):
    for line in lines:
        yield line.split(":", 1)[1].strip()

log = ["INFO: старт", "ERROR: нет сети", "INFO: повтор", "ERROR: таймаут"]

for msg in messages(only_errors(log)):
    print(msg)
```

## yield from

Чтобы отдать все элементы другой коллекции или генератора, есть `yield from`:

```python
def playlist():
    yield "заставка"
    yield from ["песня 1", "песня 2"]
    yield "финал"

print(list(playlist()))
```

```tip
Генератор, как и любой итератор, одноразовый. Чтобы пройти ещё раз, вызови функцию заново: `countdown(5)` каждый раз создаёт новый генератор.
```

```predict
def make():
    for i in range(2):
        print("делаю", i)
        yield i

for v in make():
    print("беру", v)
--- explain
Генератор и цикл работают по очереди: генератор делает один шаг до `yield`, цикл обрабатывает значение, затем генератор продолжает. Поэтому строки чередуются.
```

```predict
x = 5
g = (i * x for i in range(3))
x = 10
print(list(g))
--- explain
Выражение-генератор ленивое: `x` читается в момент получения значений, а не при создании. К тому времени `x` уже `10`, поэтому получилось `[0, 10, 20]`.
```

```quiz
? Что произойдёт при вызове функции, в теле которой есть `yield`?
- Выполнится весь код функции
- Выполнится код до первого `yield`
+ Вернётся объект-генератор, а код тела пока не выполнится
> Тело начинает выполняться только при первом `next()` (или на первом шаге `for`).
```

```quiz
? Что напечатает `g = (x for x in [1, 2, 3]); next(g); print(sum(g))`?
- `6`
+ `5`
- `1`
> Первый элемент уже забрали через `next`, поэтому `sum` получил только 2 и 3.
```

```exercise
# Чётные числа
Напиши генератор `evens(limit)`, который по очереди выдаёт чётные числа от 0 до `limit` включительно.
--- starter
def evens(limit):
    return []
--- tests
g = evens(6)
assert type(g).__name__ == "generator", "evens должна быть генератором (используй yield)"
assert list(g) == [0, 2, 4, 6], "evens(6) → 0, 2, 4, 6"
assert list(evens(7)) == [0, 2, 4, 6], "evens(7) → 0, 2, 4, 6"
assert list(evens(0)) == [0], "evens(0) → только 0"
assert list(evens(-1)) == [], "Отрицательный предел — ничего"
assert next(evens(10 ** 15)) == 0, "Огромный предел не должен тормозить"
--- solution
def evens(limit):
    n = 0
    while n <= limit:
        yield n
        n += 2
--- hint
Цикл `while n <= limit`, внутри `yield n` и увеличение на 2.
```

```exercise
# Бесконечные номера билетов
Напиши бесконечный генератор `tickets(prefix, start=1)`, который выдаёт строки вида `A-1`, `A-2`, `A-3` и так далее, где `A` — это `prefix`, а нумерация начинается со `start`.
--- starter
def tickets(prefix, start=1):
    yield prefix
--- tests
t = tickets("A")
assert [next(t), next(t), next(t)] == ["A-1", "A-2", "A-3"], "Первые три билета: A-1, A-2, A-3"
v = tickets("VIP", 100)
assert next(v) == "VIP-100", "Нумерация начинается со start"
assert next(v) == "VIP-101", "Следующий номер на единицу больше"
assert next(t) == "A-4", "Два генератора не мешают друг другу"
for i, ticket in enumerate(tickets("Z")):
    if i == 999:
        break
assert ticket == "Z-1000", "Генератор не должен заканчиваться"
--- solution
def tickets(prefix, start=1):
    number = start
    while True:
        yield f"{prefix}-{number}"
        number += 1
--- hint
Нужен `while True`, внутри — `yield` f-строки и увеличение номера.
```

```exercise bug
# Первые n элементов
Генератор `take(items, n)` должен выдать первые `n` элементов любого итерируемого объекта (даже бесконечного) и остановиться. Сейчас он отдаёт на один элемент больше. Найди ошибку.
--- starter
def take(items, n):
    count = 0
    for item in items:
        yield item
        count += 1
        if count >= n + 1:
            break
--- tests
def endless():
    k = 0
    while True:
        k += 1
        yield k
assert list(take(endless(), 3)) == [1, 2, 3], "take(endless(), 3) → [1, 2, 3]"
assert list(take([5, 6, 7, 8], 2)) == [5, 6], "Берутся ровно два элемента"
assert list(take([1], 5)) == [1], "Элементов меньше n — отдаём сколько есть"
assert list(take([1, 2], 0)) == [], "n = 0 — ничего не отдаём"
--- solution
def take(items, n):
    count = 0
    for item in items:
        if count >= n:
            break
        yield item
        count += 1
--- hint
Проверка счётчика стоит после `yield`, а должна быть до него. Подумай, что происходит при `n = 0`.
```

```exercise
# Пачки для рассылки
Сервис рассылки принимает письма пачками. Напиши генератор `batches(items, size)`, который выдаёт списки по `size` элементов. Последняя пачка может быть меньше. `items` может быть любым итерируемым объектом (даже одноразовым итератором), поэтому без срезов и `len`. Пустых пачек быть не должно.
--- starter
def batches(items, size):
    yield items
--- tests
assert list(batches([1, 2, 3, 4, 5], 2)) == [[1, 2], [3, 4], [5]], "Пачки по 2, последняя неполная"
assert list(batches([1, 2, 3, 4], 2)) == [[1, 2], [3, 4]], "Без пустой пачки в конце"
assert list(batches([], 3)) == [], "Нет писем — нет пачек"
assert list(batches(iter("абвг"), 3)) == [["а", "б", "в"], ["г"]], "Работает с итератором"
def endless():
    n = 0
    while True:
        n += 1
        assert n < 100, "Не читай все данные сразу: выдавай пачку, как только она набралась"
        yield n
assert next(batches(endless(), 3)) == [1, 2, 3], "Первая пачка из бесконечного потока"
--- solution
def batches(items, size):
    batch = []
    for item in items:
        batch.append(item)
        if len(batch) == size:
            yield batch
            batch = []
    if batch:
        yield batch
--- hint
Копи элементы в список. Набралось `size` — сделай `yield` и начни **новый** список. После цикла не забудь остаток.
```
