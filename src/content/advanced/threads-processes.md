---
title: "Потоки, процессы и GIL"
xp: 30
minutes: 18
---

Программа скачивает 100 картинок по секунде каждая. По очереди — 100 секунд, хотя почти всё это время компьютер просто **ждёт** сеть. Конкурентность — это умение вести несколько дел в один период времени. В Python для этого есть потоки, процессы и `asyncio` (о нём следующий урок).

```info
Браузерная версия Python не умеет запускать настоящие потоки и процессы. Поэтому примеры с `threading` и `multiprocessing` здесь только для чтения (попробуй их у себя на компьютере), а запускаемые примеры моделируют те же идеи на генераторах.
```

## Два вида задач

- **I/O-bound** — упираются в ожидание: сеть, диск, база данных.
- **CPU-bound** — упираются в процессор: вычисления, сжатие, обработка картинок на чистом Python.

От вида задачи зависит выбор инструмента.

## Потоки

**Поток** — отдельная линия выполнения внутри одной программы. Все потоки видят одни и те же переменные.

```python static
from concurrent.futures import ThreadPoolExecutor
import time

def download(name):
    time.sleep(1)  # имитация ожидания сети
    return f"{name}: готово"

with ThreadPoolExecutor(max_workers=5) as pool:
    for result in pool.map(download, ["a", "b", "c", "d", "e"]):
        print(result)
# Всё займёт около 1 секунды, а не 5
```

Как это выглядит изнутри: задачи по очереди делают кусочек работы и уступают место другим. Смоделируем это генераторами, где `yield` означает «теперь можно переключиться»:

```python
from collections import deque

def task(name, steps):
    for i in range(1, steps + 1):
        print(f"{name}: шаг {i}")
        yield

queue = deque([task("A", 3), task("B", 2)])
while queue:
    current = queue.popleft()
    try:
        next(current)
        queue.append(current)
    except StopIteration:
        pass
```

Разница в том, что настоящие потоки переключает **операционная система**, и ты не выбираешь, в какой момент это случится.

## GIL

В обычной сборке CPython есть **GIL** (Global Interpreter Lock) — замок, из-за которого Python-код в каждый момент выполняет только один поток.

- Ожидая сеть или диск, поток отпускает GIL — поэтому для I/O-bound задач потоки отлично ускоряют работу.
- Для CPU-bound задач на чистом Python потоки почти ничего не дают: они стоят в очереди за GIL.

```flow
Задача | хочет выполнить Python-код
GIL | выдаётся только одному потоку за раз
Поток | работает, пока не начнёт ждать сеть или диск
Ожидание | поток отпускает GIL
Следующий поток | забирает GIL и продолжает
```

```fact
Начиная с Python 3.13 есть специальная «free-threaded» сборка без GIL. По умолчанию же GIL пока на месте.
```

## Процессы

**Процесс** — отдельная копия интерпретатора со своей памятью и своим GIL. Несколько процессов действительно считают параллельно на разных ядрах.

```python static
from concurrent.futures import ProcessPoolExecutor

def heavy(n):
    return sum(i * i for i in range(n))

if __name__ == "__main__":
    with ProcessPoolExecutor() as pool:
        print(list(pool.map(heavy, [10_000_000] * 4)))
```

Плата за это: процессы дольше запускаются, а данные между ними приходится копировать.

| | Потоки | Процессы |
|---|---|---|
| Память | общая | у каждого своя |
| Запуск | быстрый | медленнее |
| CPU-задачи | мешает GIL | ускоряют |
| Ожидание сети | подходят | подходят, но дорого |

## Гонка данных

Общая память опасна. Пополнение счёта — это три действия: прочитать, прибавить, записать. Если между ними вклинится другой поток, чьё-то изменение пропадёт. Воспроизведём это:

```python
account = {"balance": 0}

def deposit(amount):
    current = account["balance"]            # прочитали
    yield                                   # тут нас прервали
    account["balance"] = current + amount   # записали

first, second = deposit(100), deposit(50)
next(first)
next(second)        # второй прочитал тот же старый баланс
next(first, None)
next(second, None)

print(account["balance"])  # 50, а должно быть 150
```

Это **race condition** (гонка). В настоящих потоках она проявляется не каждый раз, и поэтому её так трудно ловить.

```predict
account = {"b": 0}

def dep(x):
    cur = account["b"]
    yield
    account["b"] = cur + x

a, b = dep(10), dep(5)
next(a)
next(b)
next(b, None)
next(a, None)
print(account["b"])
--- explain
Обе задачи прочитали `0`. Вторая записала `5`, а потом первая затёрла это своим `0 + 10`. Победил тот, кто записал последним, поэтому `10`, а не `15`.
```

## Блокировка

Лекарство — **lock** (замок): пока один поток держит его, остальные ждут.

```python static
import threading

balance = 0
lock = threading.Lock()

def deposit(amount):
    global balance
    with lock:              # одновременно сюда войдёт только один
        balance += amount
```

А вот та же идея в нашей модели:

```python
account = {"balance": 0}
lock = {"busy": False}

def deposit(amount):
    while lock["busy"]:
        yield                    # ждём, пока освободится
    lock["busy"] = True
    current = account["balance"]
    yield
    account["balance"] = current + amount
    lock["busy"] = False

tasks = [deposit(100), deposit(50)]
while tasks:
    for t in list(tasks):
        try:
            next(t)
        except StopIteration:
            tasks.remove(t)

print(account["balance"])
```

```warn
Если два потока взяли по одному замку и каждый ждёт чужой, они замрут навсегда. Это **deadlock**. Берите замки всегда в одном порядке и держите их как можно меньше времени.
```

```quiz
? Нужно посчитать тяжёлую математику на чистом Python на 8 ядрах. Что выбрать?
- Потоки
+ Процессы
- Один поток с `time.sleep`
> Из-за GIL потоки не выполняют Python-код параллельно. У каждого процесса свой GIL.
```

```quiz
? Почему потоки всё же ускоряют скачивание файлов?
- GIL не действует на функции со словом download
+ Пока поток ждёт сеть, он отпускает GIL и работают другие
- Потоки увеличивают скорость интернета
> Ожидания идут одновременно, поэтому общее время близко к самому долгому из них.
```

```exercise
# Планировщик по кругу
Напиши функцию `round_robin(tasks)`. На вход — список генераторов. Бери у них по одному значению по очереди (первый, второй, ..., снова первый), пока все не закончатся. Верни список значений в порядке получения.
--- starter
def round_robin(tasks):
    result = []
    for t in tasks:
        result.extend(t)
    return result
--- tests
def gen(items):
    yield from items
assert round_robin([gen("ab"), gen("xy")]) == ["a", "x", "b", "y"], "Значения чередуются"
assert round_robin([gen([1, 2, 3]), gen([10]), gen([20, 21])]) == [1, 10, 20, 2, 21, 3], "Закончившиеся задачи пропускаются"
assert round_robin([gen([]), gen([5])]) == [5], "Пустой генератор не мешает"
assert round_robin([]) == [], "Нет задач → []"
assert round_robin([gen([None, 0]), gen([False])]) == [None, False, 0], "None и 0 — тоже значения"
--- solution
from collections import deque

def round_robin(tasks):
    queue = deque(tasks)
    result = []
    while queue:
        current = queue.popleft()
        try:
            result.append(next(current))
        except StopIteration:
            continue
        queue.append(current)
    return result
--- hint
Положи генераторы в `deque`. Достань первый, вызови `next`; если получилось значение, верни генератор в конец очереди, а при `StopIteration` выброси.
```

```exercise
# Сколько займёт загрузка
Пул из `workers` потоков берёт файлы строго по порядку: освободившийся поток сразу берёт следующий. `durations` — сколько секунд качается каждый файл. Напиши функцию `total_time(durations, workers)`, которая возвращает, через сколько секунд всё будет скачано.
--- starter
def total_time(durations, workers):
    return sum(durations)
--- tests
assert total_time([1, 1, 1, 1], 4) == 1, "4 файла, 4 потока — 1 секунда"
assert total_time([1, 1, 1, 1], 2) == 2, "4 файла, 2 потока — 2 секунды"
assert total_time([3, 1, 1, 1], 2) == 3, "Пока один качает долгий файл, второй успевает три коротких"
assert total_time([2, 4, 3], 1) == 9, "Один поток — всё по очереди"
assert total_time([1, 2, 5], 2) == 6, "Файлы берутся строго по порядку"
assert total_time([7], 10) == 7, "Лишние потоки не ускоряют один файл"
assert total_time([], 3) == 0, "Нет файлов → 0"
--- solution
def total_time(durations, workers):
    busy_until = [0] * workers
    for d in durations:
        i = busy_until.index(min(busy_until))
        busy_until[i] += d
    return max(busy_until)
--- hint
Заведи список «когда освободится» для каждого потока. Очередной файл отдавай тому, у кого это число наименьшее. Ответ — наибольшее число в списке.
```

```exercise
# Чиним банк
Функция `deposit(account, amount, lock)` — генератор, который теряет деньги из-за гонки. Защити её замком: пока `lock.locked` равно `True`, жди через `yield`; потом вызови `lock.acquire()`, выполни операцию и вызови `lock.release()`. `yield` между чтением и записью оставь — он изображает переключение потоков.
--- starter
class Lock:
    def __init__(self):
        self.locked = False

    def acquire(self):
        self.locked = True

    def release(self):
        self.locked = False

def deposit(account, amount, lock):
    current = account["balance"]
    yield
    account["balance"] = current + amount
--- tests
class CountingLock(Lock):
    count = 0
    def acquire(self):
        assert not self.locked, "нельзя захватывать занятый замок"
        self.count += 1
        super().acquire()
def run(amounts, start=0):
    account, lock = {"balance": start}, CountingLock()
    tasks = [deposit(account, a, lock) for a in amounts]
    for _ in range(1000):
        for t in list(tasks):
            try:
                next(t)
            except StopIteration:
                tasks.remove(t)
        if not tasks:
            break
    assert not tasks, "задачи зависли: замок не освобождён"
    return account["balance"], lock.count, lock.locked
assert run([100, 50])[0] == 150, "Два пополнения не теряются"
assert run([10] * 20, start=5)[0] == 205, "Двадцать пополнений тоже"
assert run([1, 2, 3])[1] == 3, "Каждое пополнение захватывает замок один раз"
assert run([1, 2, 3])[2] is False, "В конце замок свободен"
busy_account, busy_lock = {"balance": 7}, Lock()
busy_lock.acquire()
waiting = deposit(busy_account, 3, busy_lock)
next(waiting)
next(waiting)
assert busy_account["balance"] == 7, "Пока замок занят, баланс не меняется"
--- solution
class Lock:
    def __init__(self):
        self.locked = False

    def acquire(self):
        self.locked = True

    def release(self):
        self.locked = False

def deposit(account, amount, lock):
    while lock.locked:
        yield
    lock.acquire()
    current = account["balance"]
    yield
    account["balance"] = current + amount
    lock.release()
--- hint
Сначала цикл `while lock.locked: yield`, сразу после него `lock.acquire()`. `release()` — после записи баланса.
```

```order
# Две задачи по очереди
Расставь строки так, чтобы задачи `A` и `B` чередовались: сначала оба первых шага, потом оба вторых.
--- lines
def task(name):
    print(name, "шаг 1")
    yield
    print(name, "шаг 2")
a = task("A")
b = task("B")
next(a)
next(b)
next(a, None)
next(b, None)
--- explain
Генераторы нужно сначала объявить, потом создать, а затем подтолкнуть: первые два `next` выполняют код до `yield`, вторые два дорабатывают остаток (`next(..., None)` гасит `StopIteration`).
```
