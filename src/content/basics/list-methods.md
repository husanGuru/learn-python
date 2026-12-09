---
title: Методы списков
xp: 30
minutes: 15
---

Список — это не просто «коробка с элементами». У него есть набор готовых действий — **методов**: добавить, вставить, удалить, отсортировать. Метод вызывается через точку: `список.метод(...)`, как `.upper()` у строк. Но есть важное отличие: строки неизменяемы, а список методы **меняют на месте**.

## Добавляем: append, extend, insert

```python
cart = ["хлеб", "молоко"]

cart.append("сыр")          # в конец — один элемент
print(cart)

cart.insert(0, "яйца")      # на позицию 0 — в начало
print(cart)

cart.extend(["чай", "кофе"])  # в конец — сразу несколько
print(cart)
```

`append` добавляет **один** элемент. `extend` принимает другой список (или любую последовательность) и добавляет его элементы по одному. А что, если передать список в `append`?

```python
a = [1, 2]
a.append([3, 4])
print(a)         # список внутри списка

b = [1, 2]
b.extend([3, 4])
print(b)         # элементы «влились»
```

```predict
a = [1, 2]
a.extend([3, 4])
a.append([5])
print(len(a), a[-1])
--- explain
После `extend` в списке четыре элемента: `[1, 2, 3, 4]`. `append([5])` кладёт список целиком как один элемент, поэтому длина становится 5, а последний элемент — это `[5]`.
```

## Удаляем и ищем: remove, pop, index, count

```python
letters = ["a", "b", "c", "b", "d"]

letters.remove("b")      # удаляет ПЕРВОЕ найденное значение
print(letters)

last = letters.pop()     # убирает и возвращает последний элемент
print(last, letters)

first = letters.pop(0)   # убирает элемент по индексу
print(first, letters)

print(letters.index("b"))  # где лежит значение
print(letters.count("b"))  # сколько раз встречается
```

Коротко: `remove(значение)` удаляет по **значению**, `pop(индекс)` — по **индексу** и ещё возвращает удалённый элемент (удобно, когда он нужен дальше).

Если значения в списке нет, `remove` и `index` падают с `ValueError`:

```python error
fruits = ["яблоко", "груша"]
fruits.remove("банан")
```

Поэтому перед удалением часто проверяют `if "банан" in fruits:`.

## Сортировка: sort и sorted

```python
nums = [5, 2, 9, 1]

nums.sort()                 # меняет сам список
print(nums)

nums.sort(reverse=True)     # по убыванию
print(nums)

words = ["слон", "Муха", "кот"]
print(sorted(words))        # возвращает НОВЫЙ список, words не тронут
print(words)
```

`sort()` меняет список и возвращает `None`. `sorted(список)` оставляет исходный список в покое и даёт новый отсортированный. Есть ещё `reverse()` — просто переворачивает порядок на месте, не сортируя.

```warn
Классическая ошибка: `nums = nums.sort()`. Метод `sort()` возвращает `None`, и вместо списка в переменной окажется «ничего». Пиши просто `nums.sort()` или `nums = sorted(nums)`.
```

```python
nums = [3, 1, 2]
nums = nums.sort()
print(nums)
```

## Ловушка: b = a — это не копия

Переменная хранит не сам список, а **ссылку** на него. Присваивание копирует ссылку, а не данные:

```python
a = [1, 2, 3]
b = a            # b указывает на ТОТ ЖЕ список
b.append(4)
print(a)         # a тоже изменился!
print(a is b)    # один и тот же объект
```

Чтобы получить независимую копию, используй `.copy()` или `list(...)`:

```python
a = [1, 2, 3]
b = a.copy()     # то же: b = list(a)
b.append(4)
print(a)
print(b)
print(a is b)
```

```predict
a = [3, 1, 2]
b = a
b.sort()
c = sorted(a, reverse=True)
print(a, c)
--- explain
`b` — это тот же самый список, что и `a`, поэтому `b.sort()` отсортировал и `a`: `[1, 2, 3]`. А `sorted(..., reverse=True)` создал новый список по убыванию: `[3, 2, 1]`.
```

```tip
Хочешь изменить список, но сохранить исходный? Сначала `backup = data.copy()`, потом делай что угодно с `data`. Копия защитит от неприятных сюрпризов.
```

```quiz
? Что выведет код `x = [3, 1, 2]`, `y = x.sort()`, `print(y)`?
- `[1, 2, 3]`
- `[3, 1, 2]`
+ `None`
> `sort()` сортирует список на месте и ничего не возвращает, то есть возвращает `None`. Если нужен новый список, используй `sorted(x)`.
```

```quiz
? Чем `a.extend([7, 8])` отличается от `a.append([7, 8])`?
- Ничем
+ `extend` добавляет два элемента (7 и 8), `append` — один элемент-список `[7, 8]`
- `append` добавляет в начало, `extend` — в конец
> `extend` «разворачивает» переданную последовательность, а `append` кладёт объект целиком как один элемент.
```

```quiz
? После `a = [1, 2]`, `b = a`, `b.append(3)` чему равен `a`?
- `[1, 2]`
+ `[1, 2, 3]`
- Будет ошибка
> `b = a` не создаёт копию: обе переменные ссылаются на один список. Для копии нужен `a.copy()`.
```

```exercise
# Сортировка без потерь
В переменной `data` лежит список чисел. Создай переменную `ordered` — те же числа по возрастанию. Сам `data` менять **нельзя**: он должен остаться в исходном порядке.
--- starter
data = [5, 3, 8, 1]
ordered = []
--- tests
import re
def run(v):
    ns = {}
    exec(re.sub(r"(?m)^data\s*=.*$", f"data = {v!r}", _code), ns)
    return ns["data"], ns["ordered"]
for v in [[5, 3, 8, 1], [10, -2, 7], [4, 4, 1, 9, 0]]:
    d, o = run(v)
    assert o == sorted(v), f"Для {v} в ordered должен быть список по возрастанию: {sorted(v)}"
    assert d == v, f"Список data не должен меняться, а сейчас он {d}"
--- solution
data = [5, 3, 8, 1]
ordered = sorted(data)
--- hint
Функция `sorted()` возвращает новый отсортированный список и не трогает исходный.
```

```exercise
# Очередь в кассу
В списке `data` стоят имена людей в очереди (минимум трое). Обслужи первых двух: для каждого выведи строку `Обслужен: <имя>` и убери его из очереди. После этого в `data` должны остаться все остальные.
--- starter
data = ["Аня", "Борис", "Вера", "Глеб"]
--- tests
import re, io, contextlib
def run(v):
    ns = {}
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        exec(re.sub(r"(?m)^data\s*=.*$", f"data = {v!r}", _code), ns)
    return ns["data"], buf.getvalue().strip().split("\n")
for v in [["Аня", "Борис", "Вера", "Глеб"], ["Ли", "Ким", "Тим"], ["А", "Б", "В", "Г", "Д"]]:
    d, lines = run(list(v))
    assert d == v[2:], f"Для {v} в очереди должно остаться {v[2:]}, а осталось {d}"
    assert [l.strip() for l in lines] == [f"Обслужен: {v[0]}", f"Обслужен: {v[1]}"], f"Для {v} нужно вывести ровно две строки «Обслужен: имя» в порядке очереди"
--- solution
data = ["Аня", "Борис", "Вера", "Глеб"]
first = data.pop(0)
print("Обслужен:", first)
second = data.pop(0)
print("Обслужен:", second)
--- hint
`data.pop(0)` убирает первый элемент и возвращает его — сразу можно напечатать. Повтори это два раза.
```

```exercise bug
# Лучший и худший
В списке `scores` лежат баллы. Программа должна напечатать две строки: `Лучший: 95` и `Худший: 60`, а сам список `scores` остаться в исходном порядке. Сейчас она падает с ошибкой, а даже если бы не падала, портит исходный список. Найди причину.
--- starter
scores = [70, 95, 60, 88]
ordered = scores.sort()
print("Лучший:", ordered[-1])
print("Худший:", ordered[0])
--- tests
import re, io, contextlib
def run(v):
    ns = {}
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        exec(re.sub(r"(?m)^scores\s*=.*$", f"scores = {v!r}", _code), ns)
    return ns["scores"], [l.strip() for l in buf.getvalue().strip().split("\n")]
for v in [[70, 95, 60, 88], [5, 1, 9], [3, 3, 7, 2]]:
    s, lines = run(list(v))
    assert lines == [f"Лучший: {max(v)}", f"Худший: {min(v)}"], f"Для {v} нужно вывести «Лучший: {max(v)}» и «Худший: {min(v)}»"
    assert s == v, f"Исходный список scores не должен меняться, а сейчас он {s}"
--- solution
scores = [70, 95, 60, 88]
ordered = sorted(scores)
print("Лучший:", ordered[-1])
print("Худший:", ordered[0])
--- hint
`sort()` меняет список на месте и возвращает `None`. Нужен `sorted(scores)`: он вернёт новый список и не тронет исходный.
```

```exercise
# Копия и сортировка по убыванию
В списке `scores` лежат баллы. Сделай независимую копию `backup` (в исходном порядке), а сам `scores` отсортируй по убыванию — на месте, методом списка.
--- starter
scores = [70, 95, 60, 88]
--- tests
import re
def run(v):
    ns = {}
    exec(re.sub(r"(?m)^scores\s*=.*$", f"scores = {v!r}", _code), ns)
    return ns.get("scores"), ns.get("backup")
for v in [[70, 95, 60, 88], [1, 3, 2], [50, 50, 20, 99, 10]]:
    s, b = run(list(v))
    assert b is not None, "Нужна переменная backup"
    assert b == v, f"backup должен хранить исходный порядок {v}, а там {b}"
    assert s == sorted(v, reverse=True), f"scores должен быть по убыванию: {sorted(v, reverse=True)}"
    assert s is not b, "backup должен быть копией, а не тем же списком"
--- solution
scores = [70, 95, 60, 88]
backup = scores.copy()
scores.sort(reverse=True)
--- hint
Сначала `backup = scores.copy()`, и только потом `scores.sort(reverse=True)`.
```

```exercise
# Выкинуть худшую оценку
В списке `data` лежат оценки. Удали из него **все** вхождения минимальной оценки (она может повторяться) и выведи, сколько штук удалено — просто число. Подсказка: пригодятся `min()`, `count()` и `remove()`.
--- starter
data = [4, 5, 2, 5, 2, 3]
--- tests
import re, io, contextlib
def run(v):
    ns = {}
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        exec(re.sub(r"(?m)^data\s*=.*$", f"data = {v!r}", _code), ns)
    return ns["data"], buf.getvalue().strip()
for v in [[4, 5, 2, 5, 2, 3], [1, 2, 3], [7, 7, 7, 8], [5, 1, 5, 1, 1, 9]]:
    m = min(v)
    d, out = run(list(v))
    assert d == [x for x in v if x != m], f"Для {v} должно остаться {[x for x in v if x != m]}, а осталось {d}"
    assert out == str(v.count(m)), f"Для {v} нужно вывести {v.count(m)} — сколько удалено"
--- solution
data = [4, 5, 2, 5, 2, 3]
worst = min(data)
removed = data.count(worst)
for _ in range(removed):
    data.remove(worst)
print(removed)
--- hint
Запомни `worst = min(data)` и `removed = data.count(worst)` до удаления. Потом `removed` раз вызови `data.remove(worst)` в цикле `for`.
```
