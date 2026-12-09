---
title: "collections: Counter, defaultdict, deque"
xp: 25
minutes: 13
---

Списки и словари умеют почти всё, но некоторые задачи с ними приходится решать вручную снова и снова: посчитать повторы, сгруппировать, сделать очередь. В модуле `collections` уже лежат готовые инструменты — короче и часто быстрее.

## Counter: считаем повторы

```python
from collections import Counter

votes = ["py", "js", "py", "go", "py", "js"]
c = Counter(votes)
print(c)
print(c["py"])
print(c["rust"])  # нет ключа — просто 0
print(c.most_common(2))
```

`Counter` — это словарь «элемент → сколько раз». Отсутствующий ключ даёт `0`, а `most_common(n)` возвращает `n` самых частых пар.

Считать можно что угодно перебираемое, а счётчики — складывать и вычитать:

```python
from collections import Counter

print(Counter("мама мыла раму").most_common(3))

monday = Counter(apple=3, pear=1)
tuesday = Counter(apple=1, banana=4)
print(monday + tuesday)
print(monday - tuesday)  # отрицательные и нулевые отбрасываются
```

## defaultdict: словарь без KeyError

Типичная группировка с обычным словарём требует проверки «есть ли уже ключ». `defaultdict` создаёт значение сам:

```python
from collections import defaultdict

words = ["арбуз", "банан", "апельсин", "брокколи", "вишня"]
by_letter = defaultdict(list)
for w in words:
    by_letter[w[0]].append(w)

print(dict(by_letter))
```

В скобках передаётся **функция без аргументов**, которая делает значение по умолчанию: `list` даёт `[]`, `int` даёт `0`, `set` — пустое множество.

```python
from collections import defaultdict

total = defaultdict(int)
for who, amount in [("Ali", 50), ("Vera", 20), ("Ali", 30)]:
    total[who] += amount

print(dict(total))
```

```warn
Даже простое чтение `d["нет такого"]` у `defaultdict` **создаёт** этот ключ. Чтобы только проверить, используй `in` или `d.get()`.
```

```predict
from collections import defaultdict

d = defaultdict(int)
d["x"]
print(len(d), "y" in d)
--- explain
Даже простое чтение `d["x"]` создало ключ со значением `0`, поэтому длина `1`. Ключа `"y"` никто не трогал, и в словаре его нет.
```

## deque: очередь с двумя концами

`list.pop(0)` медленный: все элементы сдвигаются на одну позицию. `deque` (читается «дек») быстро добавляет и удаляет с **обоих** концов.

```python
from collections import deque

queue = deque(["Аня", "Борис"])
queue.append("Вика")        # в конец
queue.appendleft("VIP")     # в начало
print(queue)
print(queue.popleft())      # забрать первого
print(queue.pop())          # забрать последнего
print(list(queue))
```

С параметром `maxlen` дек хранит только последние N элементов — удобно для истории:

```python
from collections import deque

history = deque(maxlen=3)
for page in ["главная", "каталог", "товар", "корзина", "оплата"]:
    history.append(page)

print(list(history))
```

```predict
from collections import deque

dq = deque([1, 2, 3], maxlen=3)
dq.appendleft(0)
print(list(dq))
--- explain
Дек уже полон, поэтому при добавлении слева вытесняется элемент с **противоположного** конца. Тройка уходит, остаётся `[0, 1, 2]`.
```

## namedtuple: кортеж с именами

```python
from collections import namedtuple

Point = namedtuple("Point", ["x", "y"])
p = Point(3, 4)
print(p)
print(p.x, p[1])
x, y = p
print(x + y)
```

Это обычный неизменяемый кортеж, но к полям можно обращаться по имени. Если нужны значения по умолчанию и методы, чаще берут `dataclass`.

```tip
Прежде чем писать цикл с `if key not in d`, вспомни: считаешь — `Counter`, группируешь — `defaultdict`, нужна очередь — `deque`.
```

```quiz
? Что вернёт `Counter("aab")["z"]`?
+ `0`
- `None`
- `KeyError`
> Отсутствующие элементы встречались ноль раз.
```

```quiz
? Что нужно передать в `defaultdict`, чтобы значения были пустыми списками?
- `[]`
+ `list`
- `list()`
> Нужна сама функция: `defaultdict` будет вызывать `list()` для каждого нового ключа.
```

```quiz
? Что останется в `deque([1, 2, 3, 4], maxlen=2)`?
- `1, 2`
+ `3, 4`
- Будет ошибка
> При переполнении выбрасываются элементы с противоположного конца, то есть самые старые.
```

```exercise
# Самые частые слова
Напиши `top_words(text, n)`: возвращает список из `n` самых частых слов в виде пар `(слово, количество)`. Регистр не важен, слова разделены пробелами. Используй `Counter`.
--- starter
from collections import Counter

def top_words(text, n):
    pass
--- tests
assert top_words("кот пёс кот Кот пёс ёж", 2) == [("кот", 3), ("пёс", 2)], "Регистр не важен"
assert top_words("a b a", 1) == [("a", 2)], "Только одно самое частое"
assert top_words("", 3) == [], "Пустой текст → пустой список"
assert top_words("x", 5) == [("x", 1)], "n больше числа слов — не ошибка"
assert "Counter(" in _code, "Используй Counter"
--- solution
from collections import Counter

def top_words(text, n):
    return Counter(text.lower().split()).most_common(n)
--- hint
Приведи текст к нижнему регистру, разбей `split()` и вызови `most_common(n)`.
```

```exercise
# Группировка по классам
Напиши `group_by_class(students)`: на вход список пар `(имя, класс)`, на выходе обычный `dict` «класс → список имён», отсортированный по алфавиту внутри каждого класса.
--- starter
from collections import defaultdict

def group_by_class(students):
    pass
--- tests
r = group_by_class([("Вера", "5А"), ("Али", "5Б"), ("Боря", "5А")])
assert r == {"5А": ["Боря", "Вера"], "5Б": ["Али"]}, "Имена сгруппированы и отсортированы"
assert type(r) is dict, "Верни обычный dict"
assert group_by_class([]) == {}, "Пустой список → пустой словарь"
assert group_by_class([("Я", "1"), ("А", "1")]) == {"1": ["А", "Я"]}, "Сортировка по алфавиту"
--- solution
from collections import defaultdict

def group_by_class(students):
    groups = defaultdict(list)
    for name, cls in students:
        groups[cls].append(name)
    return {cls: sorted(names) for cls, names in groups.items()}
--- hint
Собери имена в `defaultdict(list)`, затем построй обычный словарь с `sorted(...)`.
```

```exercise
# Хватит ли букв
Напиши `can_build(word, letters)`: `True`, если слово `word` можно составить из букв строки `letters`, используя каждую букву не больше раз, чем она есть.
--- starter
from collections import Counter

def can_build(word, letters):
    pass
--- tests
assert can_build("кот", "токарь") is True, "Все буквы есть"
assert can_build("мама", "ма") is False, "Букв не хватает по количеству"
assert can_build("мама", "аамм") is True, "Порядок букв не важен"
assert can_build("", "abc") is True, "Пустое слово можно составить всегда"
assert can_build("a", "") is False, "Из ничего слово не составить"
--- solution
from collections import Counter

def can_build(word, letters):
    return not (Counter(word) - Counter(letters))
--- hint
Вычти из счётчика слова счётчик букв. Если ничего не осталось — букв хватило.
```

```exercise
# Очередь в поликлинике
Напиши `serve(events)`. События — строки трёх видов: `"come Имя"` (встаёт в конец очереди), `"urgent Имя"` (встаёт в начало), `"next"` (врач принимает первого; если очередь пуста, ничего не происходит). Верни кортеж из двух списков: кого приняли по порядку и кто остался в очереди.
--- starter
from collections import deque

def serve(events):
    queue = deque()
    served = []
    return served, list(queue)
--- tests
assert serve(["come Аня", "come Боб", "next"]) == (["Аня"], ["Боб"]), "Первой принимают Аню"
assert serve(["come Аня", "urgent Яна", "next", "next"]) == (["Яна", "Аня"], []), "Срочные идут вперёд"
assert serve(["next", "come Ли"]) == ([], ["Ли"]), "next на пустой очереди ничего не делает"
assert serve([]) == ([], []), "Нет событий → два пустых списка"
assert serve(["come A", "come B", "urgent C", "urgent D"]) == ([], ["D", "C", "A", "B"]), "Последний срочный — самый первый"
--- solution
from collections import deque

def serve(events):
    queue = deque()
    served = []
    for event in events:
        if event == "next":
            if queue:
                served.append(queue.popleft())
            continue
        kind, name = event.split(maxsplit=1)
        if kind == "urgent":
            queue.appendleft(name)
        else:
            queue.append(name)
    return served, list(queue)
--- hint
`event.split()` отделит команду от имени. Для начала очереди есть `appendleft`, а забрать первого — `popleft`.
```

```exercise bug
# Найди баг: счётчик и окно
`count_letters(text)` должна вернуть словарь «буква → сколько раз она встретилась». `last_n(items, n)` — последние `n` элементов в исходном порядке (если элементов меньше, все). Сейчас обе функции работают неправильно.
--- starter
from collections import defaultdict, deque

def count_letters(text):
    counts = defaultdict(list)
    for ch in text:
        counts[ch] += 1
    return dict(counts)

def last_n(items, n):
    window = deque(maxlen=n)
    for x in items:
        window.appendleft(x)
    return list(window)
--- tests
assert count_letters("aab") == {"a": 2, "b": 1}, "count_letters('aab') → {'a': 2, 'b': 1}"
assert count_letters("") == {}, "Пустая строка → пустой словарь"
assert last_n([1, 2, 3, 4, 5], 3) == [3, 4, 5], "Последние три в исходном порядке"
assert last_n([1, 2], 5) == [1, 2], "Элементов меньше n — вернуть все"
assert last_n([], 2) == [], "Пустой список → пустой список"
--- solution
from collections import defaultdict, deque

def count_letters(text):
    counts = defaultdict(int)
    for ch in text:
        counts[ch] += 1
    return dict(counts)

def last_n(items, n):
    window = deque(maxlen=n)
    for x in items:
        window.append(x)
    return list(window)
--- hint
Для подсчёта фабрика должна давать число, а не список. А добавлять в окно нужно в тот конец, откуда мы читаем «последние».
```
