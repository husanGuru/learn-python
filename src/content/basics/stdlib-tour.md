---
title: "Тур по стандартной библиотеке"
xp: 25
minutes: 14
---

У Python есть девиз: **«батарейки в комплекте»** (batteries included). Вместе с языком ставится огромная стандартная библиотека: математика, даты, случайные числа, работа с текстом, файлами, сетью. Прежде чем писать что-то с нуля, проверь, нет ли уже готового модуля. Сегодня пробежимся по самым полезным.

## math: математика

```python
import math

print(math.sqrt(49))
print(math.pi, math.e)
print(math.floor(3.9), math.ceil(3.1))
print(math.factorial(6))
print(math.log10(1000))
print(math.isclose(0.1 + 0.2, 0.3))
```

Последняя строка важна: числа с точкой хранятся приблизительно, поэтому `0.1 + 0.2 == 0.3` даёт `False`. Для сравнения дробных чисел используй `math.isclose`.

## random: случайность

```python
import random

random.seed(42)
print(random.randint(1, 10))
print(random.choice(["камень", "ножницы", "бумага"]))
print(random.sample(range(1, 50), 5))
print(round(random.uniform(0, 1), 3))
```

`random.seed(42)` фиксирует начальное состояние генератора: с одним и тем же зерном ты всегда получишь одну и ту же последовательность. Пригодится для отладки и тестов. А `random.sample(коллекция, k)` выбирает `k` разных элементов без повторов (как лотерея).

## datetime: даты и время

```python
from datetime import date, datetime, timedelta

birthday = date(2000, 5, 17)
print(birthday)
print(birthday.year, birthday.month, birthday.day)

new_year = date(2027, 1, 1)
deadline = date(2026, 12, 25)
print("Дней между датами:", (new_year - deadline).days)
print("Через 10 дней после 25 декабря:", deadline + timedelta(days=10))

moment = datetime(2026, 12, 8, 14, 30)
print(moment.strftime("%d.%m.%Y %H:%M"))
print(date.today())
```

Разность двух дат — это `timedelta`, у неё есть `.days`. А `strftime` превращает дату в строку по шаблону (`%d` день, `%m` месяц, `%Y` год, `%H:%M` часы и минуты).

## collections.Counter: считаем всё подряд

```python
from collections import Counter

text = "мама мыла раму мама"
counts = Counter(text.split())
print(counts)
print(counts["мама"])
print(counts.most_common(1))

print(Counter("абракадабра").most_common(2))
```

`Counter` — словарь, который сам считает повторы. Метод `most_common(n)` возвращает `n` самых частых элементов в виде пар `(элемент, сколько раз)`. Ровно то, что иначе пришлось бы писать циклом со словарём.

## string: готовые наборы символов

```python
import string

print(string.ascii_lowercase)
print(string.ascii_uppercase)
print(string.digits)
print(string.punctuation)
```

Удобно для генерации паролей и проверки символов. Вместе с `random` получается простой генератор пароля:

```python
import random
import string

random.seed(1)
alphabet = string.ascii_letters + string.digits
password = ""
for _ in range(10):
    password += random.choice(alphabet)
print(password)
print(len(password))
```

## statistics: статистика без боли

```python
import statistics

marks = [4, 5, 3, 5, 4, 5, 2]
print("Среднее:", statistics.mean(marks))
print("Медиана:", statistics.median(marks))
print("Мода:", statistics.mode(marks))
print("Разброс:", round(statistics.stdev(marks), 2))
```

Медиана — серединное значение в отсортированном списке, она не боится выбросов. Мода — самое частое значение. Всё считается одной функцией, без ручных циклов.

## time: время и замеры

```python
import time

start = time.time()
total = 0
for i in range(1_000_000):
    total += i * i
elapsed = time.time() - start

print("Сумма:", total)
print("Заняло секунд:", round(elapsed, 3) >= 0)

time.sleep(0.1)
print("Подождали 0.1 с")
```

`time.time()` возвращает секунды как число с точкой, и разность двух замеров показывает, сколько работал код. `time.sleep(n)` приостанавливает программу на `n` секунд.

```tip
Не знаешь, что есть в модуле? В Python это можно выяснить прямо из кода: `dir(module)` покажет имена, `help(module.function)` расскажет, что делает функция. А полный каталог лежит в документации на docs.python.org.
```

```fact
В стандартной библиотеке больше трёхсот модулей: `json`, `csv`, `sqlite3`, `urllib`, `zipfile`, `logging`, `argparse`, `unittest` и многие другие. С ними ты познакомишься по мере надобности.
```

```predict
from collections import Counter

c = Counter("ааб")
print(c["а"], c["б"], c["в"])
print(c.most_common(1))
--- explain
`Counter` — это словарь со счётчиками. Для буквы, которой нет, он не падает с `KeyError`, а возвращает `0`. `most_common(1)` даёт список из одной пары: самая частая буква и её счёт.
```

```predict
from datetime import date, timedelta

d = date(2028, 2, 28)
print(d + timedelta(days=2))
print((date(2026, 3, 1) - date(2026, 2, 1)).days)
--- explain
2028 год високосный: после 28 февраля идёт 29-е, а потом 1 марта, поэтому `2028-03-01`. А между 1 февраля и 1 марта 2026 года (не високосный) ровно 28 дней.
```

```quiz
? Как получить повторяемые «случайные» числа?
- `random.repeat()`
+ `random.seed(число)` перед генерацией
- Так нельзя: random всегда непредсказуем
> С одним и тем же зерном генератор выдаёт одну и ту же последовательность. Это нужно для отладки и тестов.
```

```quiz
? Что вернёт `Counter("hello").most_common(1)`?
- `["l"]`
- `"l"`
+ `[("l", 2)]`
> Это список пар (элемент, число повторов). Буква `l` встречается дважды, чаще остальных.
```

```quiz
? Что такое `date(2026, 12, 25) - date(2026, 12, 1)`?
- Число `24`
+ Объект `timedelta`, у которого `.days` равно `24`
- Ошибка: даты нельзя вычитать
> Разность дат даёт `timedelta`. Количество дней берут через `.days`.
```

```exercise
# Статистика оценок
Напиши функцию `summary(marks)`, которая принимает список оценок и возвращает словарь с ключами `"mean"` (среднее, округлённое `round(..., 2)`), `"median"` и `"mode"`. Используй модуль `statistics`.
--- starter
def summary(marks):
    return {}
--- tests
r = summary([4, 5, 3, 5, 4, 5, 2])
assert r["mean"] == 4.0, "Среднее [4, 5, 3, 5, 4, 5, 2] равно 4.0"
assert r["median"] == 4, "Медиана равна 4"
assert r["mode"] == 5, "Мода равна 5"
r2 = summary([1, 2, 2, 10])
assert r2["mean"] == 3.75, "Среднее [1, 2, 2, 10] равно 3.75"
assert r2["median"] == 2, "Медиана [1, 2, 2, 10] равна 2.0"
assert r2["mode"] == 2, "Мода [1, 2, 2, 10] равна 2"
assert "statistics" in _code, "Используй модуль statistics"
--- solution
import statistics

def summary(marks):
    return {
        "mean": round(statistics.mean(marks), 2),
        "median": statistics.median(marks),
        "mode": statistics.mode(marks),
    }
--- hint
`statistics.mean`, `statistics.median` и `statistics.mode`. Не забудь округлить только среднее.
```

```exercise bug
# Самое частое слово
Функция `most_common_word(text)` должна вернуть **слово** (строку), которое встречается в тексте чаще всего, без учёта регистра: `Мама` и `мама` считаются одним словом. Для пустого текста вернуть `""`. Сейчас результат неправильный. Найди и исправь две ошибки.
--- starter
from collections import Counter

def most_common_word(text):
    if not text.strip():
        return ""
    words = text.split()
    counts = Counter(words)
    return counts.most_common(1)[0]
--- tests
assert most_common_word("Мама мыла раму мама") == "мама", "«Мама» и «мама» — одно слово, оно самое частое"
assert most_common_word("a b b") == "b", "most_common_word('a b b') → 'b'"
assert most_common_word("Один") == "один", "Одно слово возвращается в нижнем регистре"
assert most_common_word("") == "", "Пустой текст — пустая строка"
assert isinstance(most_common_word("x y x"), str), "Результат — строка, а не пара"
--- solution
from collections import Counter

def most_common_word(text):
    if not text.strip():
        return ""
    words = text.lower().split()
    counts = Counter(words)
    return counts.most_common(1)[0][0]
--- hint
Приведи текст к нижнему регистру до разбиения на слова. А `most_common(1)` возвращает список пар `(слово, число)`: чтобы достать само слово, нужен ещё один индекс.
```

```exercise
# Топ слов
Напиши функцию `top_words(text, n)`: она приводит текст к нижнему регистру, делит на слова по пробелам и возвращает список из `n` самых частых слов в виде пар `(слово, сколько раз)`. Используй `Counter`.
--- starter
def top_words(text, n):
    pass
--- tests
text = "Мама мыла раму мама мыла окно Мама"
assert top_words(text, 1) == [("мама", 3)], "Самое частое слово — «мама», 3 раза"
assert top_words(text, 2) == [("мама", 3), ("мыла", 2)], "Топ-2: мама и мыла"
assert top_words("", 3) == [], "Пустой текст → пустой список"
assert len(top_words("a b c d", 2)) == 2, "Возвращается ровно n пар"
assert "Counter" in _code, "Используй collections.Counter"
--- solution
from collections import Counter

def top_words(text, n):
    words = text.lower().split()
    return Counter(words).most_common(n)
--- hint
`Counter(words).most_common(n)` сразу выдаёт нужный список пар. Слова получи через `text.lower().split()`.
```

```exercise
# Дней до дедлайна
Напиши функцию `days_between(start, end)`: обе даты приходят строками формата `"2026-12-25"`, результат — число дней от `start` до `end` (может быть отрицательным). Подсказка: `date.fromisoformat(строка)` создаёт дату из такой строки.
--- starter
from datetime import date

def days_between(start, end):
    pass
--- tests
assert days_between("2026-12-01", "2026-12-25") == 24, "С 1 по 25 декабря — 24 дня"
assert days_between("2026-12-31", "2027-01-01") == 1, "Через границу года — 1 день"
assert days_between("2026-05-10", "2026-05-10") == 0, "Одна и та же дата — 0 дней"
assert days_between("2026-03-01", "2026-02-01") == -28, "Назад по времени — отрицательное число"
assert days_between("2028-02-28", "2028-03-01") == 2, "Високосный год учтён"
assert isinstance(days_between("2026-01-01", "2026-01-02"), int), "Результат — целое число"
--- solution
from datetime import date

def days_between(start, end):
    return (date.fromisoformat(end) - date.fromisoformat(start)).days
--- hint
Преврати обе строки в даты через `date.fromisoformat`, вычти одну из другой и возьми `.days`.
```

```exercise
# Генератор паролей
Напиши функцию `make_password(length)`: возвращает строку из `length` случайных символов, выбранных из латинских букв (обоих регистров) и цифр. Используй модули `random` и `string`. Знаки препинания не нужны. Для `length` меньше 1 бросай `ValueError`.
--- starter
def make_password(length):
    pass
--- tests
import string as _s
allowed = set(_s.ascii_letters + _s.digits)
for size in [1, 8, 20]:
    p = make_password(size)
    assert isinstance(p, str), "Пароль — строка"
    assert len(p) == size, "Длина пароля равна " + str(size)
    assert set(p) <= allowed, "Только буквы и цифры"
assert make_password(12) != make_password(12), "Два пароля подряд различаются"
chars = ""
for _ in range(20):
    chars += make_password(30)
assert len(set(chars)) > 30, "Символы выбираются случайно, а не повторяются"
try:
    make_password(0)
    raised = False
except ValueError:
    raised = True
assert raised, "make_password(0) бросает ValueError"
assert "string" in _code and "random" in _code, "Используй модули string и random"
--- solution
import random
import string

def make_password(length):
    if length < 1:
        raise ValueError("Длина должна быть положительной")
    alphabet = string.ascii_letters + string.digits
    password = ""
    for _ in range(length):
        password += random.choice(alphabet)
    return password
--- hint
Алфавит — `string.ascii_letters + string.digits`. Символы набери через `random.choice` в цикле, прибавляя каждый к строке `password`. Проверку длины сделай в самом начале.
```
