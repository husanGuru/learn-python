---
title: "async / await и asyncio"
xp: 35
minutes: 20
---

Сервер обслуживает тысячу клиентов, и почти всё время каждый запрос чего-то ждёт: базу, другой сервис, сеть. Тысяча потоков — дорого. `asyncio` решает это иначе: **один поток**, который переключается между задачами в тех местах, где они сами сказали «я жду».

## Как это выглядит

```python static
import asyncio

async def download(name, seconds):
    print(f"{name}: начал")
    await asyncio.sleep(seconds)   # ждём, не блокируя остальных
    print(f"{name}: готово")
    return name

async def main():
    results = await asyncio.gather(
        download("A", 2),
        download("B", 1),
    )
    print(results)                 # ['A', 'B'] — порядок как в gather

asyncio.run(main())                # всё займёт около 2 секунд, а не 3
```

- `async def` объявляет **корутину** — функцию, которую можно приостанавливать.
- `await` означает «подожди результат, а пока пусть работают другие».
- `asyncio.run` запускает **цикл событий** (event loop), который переключает задачи.
- `asyncio.gather` выполняет несколько корутин конкурентно.

```flow
Цикл событий | берёт из очереди готовую задачу
Задача | выполняется до ближайшего `await`
await | задача отдаёт управление и сообщает, чего ждёт
Цикл событий | сразу берёт следующую готовую задачу
Пробуждение | когда ожидание кончилось, задача снова встаёт в очередь
```

```info
В браузере уже крутится свой цикл событий, поэтому `asyncio.run` здесь не запустить. Код с `asyncio` попробуй на компьютере. А здесь мы напишем крошечный цикл событий сами — и заодно увидим, что никакой магии нет.
```

## Корутина не запускается сама

Вызов `async def`-функции не выполняет тело, а только создаёт объект-корутину:

```python
async def hello():
    print("Привет изнутри")
    return 42

coro = hello()
print(type(coro).__name__)
coro.close()   # закрываем, раз не собираемся запускать
```

Чтобы корутина заработала, её нужно «подтолкнуть» методом `send(None)` — почти как `next()` у генератора. Когда она заканчивается, возникает `StopIteration`, а результат лежит в `.value`:

```python
async def hello():
    print("Привет изнутри")
    return 42

coro = hello()
try:
    coro.send(None)
except StopIteration as e:
    print("Результат:", e.value)
```

```predict
async def hello():
    print("внутри")
    return 1

c = hello()
print("создали")
try:
    c.send(None)
except StopIteration as e:
    print(e.value)
--- explain
Вызов `hello()` только создаёт корутину, поэтому «создали» печатается первым. Тело выполняется на `send(None)`, а результат `return` приходит в `StopIteration.value`.
```

## await вызывает другую корутину

```python
def run(coro):
    while True:
        try:
            coro.send(None)
        except StopIteration as e:
            return e.value

async def get_price():
    return 100

async def total(count):
    price = await get_price()
    return price * count

print(run(total(3)))
```

```warn
Забытый `await` — самая частая ошибка. `price = get_price()` положит в переменную не число, а корутину, и умножить её на 3 не получится.
```

```python error
async def get_price():
    return 100

async def total(count):
    price = get_price()      # забыли await
    return price * count

total(3).send(None)
```

## Где происходит пауза

Приостановить корутину может особый объект с методом `__await__`. Его `yield` отдаёт управление тому, кто вызвал `send`:

```python
class Pause:
    def __await__(self):
        yield

async def work():
    print("часть 1")
    await Pause()
    print("часть 2")

coro = work()
coro.send(None)
print("-- мы снова снаружи --")
try:
    coro.send(None)
except StopIteration:
    print("корутина закончилась")
```

Настоящий `await asyncio.sleep(1)` делает то же самое, только ещё говорит циклу, когда его разбудить.

```predict
class Pause:
    def __await__(self):
        yield

async def job(name):
    print(name, "старт")
    await Pause()
    print(name, "финиш")

a, b = job("A"), job("B")
a.send(None)
b.send(None)
print("---")
--- explain
Каждая корутина дошла до `await Pause()` и вернула управление наружу, до «финиш» дело не дошло. Остальное напечатали бы следующие `send`, но мы их не делали.
```

## Свой gather

Теперь соберём цикл событий: толкаем все незаконченные корутины по кругу.

```python
class Pause:
    def __await__(self):
        yield

async def download(name, parts):
    for i in range(1, parts + 1):
        print(f"{name}: часть {i}")
        await Pause()
    return name

def gather(*coros):
    results = [None] * len(coros)
    pending = dict(enumerate(coros))
    while pending:
        for i, coro in list(pending.items()):
            try:
                coro.send(None)
            except StopIteration as e:
                results[i] = e.value
                del pending[i]
    return results

print(gather(download("A", 3), download("B", 1)))
```

Части разных загрузок перемешались, а результаты вернулись в исходном порядке — как у `asyncio.gather`.

```tip
Корутина переключается только на `await`. Если внутри неё вызвать `time.sleep(5)` или долгие вычисления, замрёт **весь** цикл событий. Используй асинхронные аналоги: `asyncio.sleep`, асинхронные HTTP-клиенты и драйверы баз.
```

```quiz
? Что вернёт вызов `fetch()`, если `fetch` объявлена через `async def` и вызвана без `await`?
- Результат функции
- `None`
+ Объект-корутину, тело ещё не выполнено
> Тело начнёт выполняться только когда корутину запустит `await` или цикл событий.
```

```quiz
? Три корутины ждут по 2 секунды и запущены через `asyncio.gather`. Сколько примерно пройдёт времени?
- 6 секунд
+ 2 секунды
- Мгновенно
> Ожидания идут одновременно в одном потоке.
```

```exercise
# Первые корутины
Напиши корутину `double(x)`, которая возвращает `x * 2`, и корутину `sum_doubles(numbers)`, которая через `await double(...)` складывает удвоенные числа списка.
--- starter
async def double(x):
    pass

async def sum_doubles(numbers):
    pass
--- tests
import inspect
def drive(coro):
    try:
        coro.send(None)
    except StopIteration as e:
        return e.value
assert inspect.iscoroutinefunction(double), "double объявлена через async def"
assert inspect.iscoroutinefunction(sum_doubles), "sum_doubles объявлена через async def"
assert drive(double(21)) == 42, "double(21) → 42"
assert drive(sum_doubles([1, 2, 3])) == 12, "sum_doubles([1, 2, 3]) → 12"
assert drive(sum_doubles([])) == 0, "Пустой список → 0"
assert drive(sum_doubles([-5, 5, 10])) == 20, "sum_doubles([-5, 5, 10]) → 20"
assert "await double(" in _code, "Используй await double(...)"
--- solution
async def double(x):
    return x * 2

async def sum_doubles(numbers):
    total = 0
    for n in numbers:
        total += await double(n)
    return total
--- hint
Заведи `total = 0` и в обычном цикле прибавляй `await double(n)`.
```

```exercise
# Свой запускатор
Напиши обычную (не async) функцию `run(coro)`: она толкает корутину через `send(None)` до конца и возвращает кортеж `(результат, количество_пауз)`. Пауза — это каждый вызов `send`, после которого корутина ещё не закончилась.
--- starter
def run(coro):
    pass
--- tests
class Pause:
    def __await__(self):
        yield
async def job(pauses, value):
    for _ in range(pauses):
        await Pause()
    return value
assert run(job(0, "ок")) == ("ок", 0), "Без пауз → (результат, 0)"
assert run(job(3, 10)) == (10, 3), "Три паузы"
assert run(job(1, None)) == (None, 1), "Результат None тоже возвращается"
assert run(job(500, [1])) == ([1], 500), "Много пауз"
--- solution
def run(coro):
    pauses = 0
    while True:
        try:
            coro.send(None)
        except StopIteration as e:
            return e.value, pauses
        pauses += 1
--- hint
Бесконечный цикл `while True`: вызов `send` внутри `try`, выход через `except StopIteration as e`. Если исключения не было — это пауза.
```

```exercise
# Запрос с повторами
Сеть иногда подводит. Напиши корутину `fetch_with_retry(request, attempts)`. `request` — асинхронная функция без аргументов. Вызывай `await request()` не более `attempts` раз (`attempts` не меньше 1): верни первый успешный результат. После неудачи с `ConnectionError`, если попытки ещё остались, сделай `await Pause()`. Если все попытки провалились, исключение должно выйти наружу. Другие ошибки не перехватывай.
--- starter
class Pause:
    def __await__(self):
        yield

async def fetch_with_retry(request, attempts):
    return await request()
--- tests
def drive(coro):
    pauses = 0
    while True:
        try:
            coro.send(None)
        except StopIteration as e:
            return e.value, pauses
        pauses += 1
def flaky(fails, error=ConnectionError):
    calls = []
    async def request():
        calls.append(1)
        if len(calls) <= fails:
            raise error("сбой")
        return "данные"
    return request, calls
def outcome(fails, attempts, error=ConnectionError):
    request, calls = flaky(fails, error)
    try:
        result, pauses = drive(fetch_with_retry(request, attempts))
    except Exception as e:
        return type(e).__name__, len(calls), None
    return result, len(calls), pauses
assert outcome(0, 3) == ("данные", 1, 0), "Успех с первого раза: один вызов, без пауз"
assert outcome(2, 3) == ("данные", 3, 2), "Два сбоя, третья попытка удачна, две паузы"
assert outcome(5, 3)[:2] == ("ConnectionError", 3), "Все 3 попытки неудачны → ConnectionError"
assert outcome(1, 1)[:2] == ("ConnectionError", 1), "При attempts=1 повторов нет"
assert outcome(1, 5, ValueError)[:2] == ("ValueError", 1), "ValueError не повторяем"
--- solution
class Pause:
    def __await__(self):
        yield

async def fetch_with_retry(request, attempts):
    for attempt in range(1, attempts + 1):
        try:
            return await request()
        except ConnectionError:
            if attempt == attempts:
                raise
            await Pause()
--- hint
Цикл по номерам попыток, внутри `try` с `return await request()`. В `except ConnectionError` на последней попытке напиши просто `raise`.
```

```exercise
# Дашборд за один проход
Приложение грузит несколько виджетов сразу. Напиши обычную функцию `gather(coros)`: она принимает **список** корутин, толкает незаконченные по кругу (по одному `send` за круг каждой, в порядке списка) и возвращает список результатов в порядке исходных корутин.
--- starter
def gather(coros):
    results = []
    for coro in coros:
        while True:
            try:
                coro.send(None)
            except StopIteration as e:
                results.append(e.value)
                break
    return results
--- tests
class Pause:
    def __await__(self):
        yield
async def widget(name, parts, log):
    for i in range(parts):
        log.append(f"{name}{i}")
        await Pause()
    return name.upper()
log = []
got = gather([widget("a", 3, log), widget("b", 1, log), widget("c", 2, log)])
assert got == ["A", "B", "C"], "Результаты в порядке корутин, а не окончания"
assert log == ["a0", "b0", "c0", "a1", "c1", "a2"], "Корутины чередуются, а не выполняются по очереди"
assert gather([]) == [], "Пустой список → []"
assert gather([widget("z", 0, [])]) == ["Z"], "Корутина без пауз"
--- solution
def gather(coros):
    results = [None] * len(coros)
    pending = list(enumerate(coros))
    while pending:
        still_running = []
        for i, coro in pending:
            try:
                coro.send(None)
                still_running.append((i, coro))
            except StopIteration as e:
                results[i] = e.value
        pending = still_running
    return results
--- hint
Заранее создай список результатов нужной длины и запоминай номер каждой корутины (`enumerate`). Крути `while`, пока есть незаконченные, делая каждой ровно один `send` за круг.
```

```exercise bug
# Найди баг: забытый await
Корутина `double(x)` удваивает число. Корутина `total(numbers)` должна вернуть сумму удвоенных чисел списка. Сейчас она падает с `TypeError`, а после исправления одной ошибки возвращает сумму только для первого числа. Найди обе.
--- starter
async def double(x):
    return x * 2

async def total(numbers):
    s = 0
    for n in numbers:
        s += double(n)
        return s
--- tests
def drive(coro):
    try:
        coro.send(None)
    except StopIteration as e:
        return e.value
assert drive(total([1, 2, 3])) == 12, "total([1, 2, 3]) → 12"
assert drive(total([5])) == 10, "Один элемент"
assert drive(total([])) == 0, "Пустой список → 0"
assert drive(total([-1, 1])) == 0, "Сумма с отрицательным"
--- solution
async def double(x):
    return x * 2

async def total(numbers):
    s = 0
    for n in numbers:
        s += await double(n)
    return s
--- hint
Корутину нужно дождаться словом `await`. А `return` должен стоять после цикла, а не внутри него.
```
