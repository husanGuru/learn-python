---
title: "Импорт модулей"
xp: 20
minutes: 12
---

Python умеет много, но не всё лежит «в ядре». Корень числа, случайный выбор, работа с датами: всё это живёт в **модулях**. Модуль — это просто файл с кодом на Python (функции, константы), который можно подключить к своей программе. Подключают его словом `import`.

```python
import math

print(math.sqrt(144))
print(math.pi)
print(math.ceil(4.1))
```

После `import math` в программе появляется имя `math`, а всё содержимое модуля доступно через точку: `math.sqrt`, `math.pi`. Точка читается как «внутри модуля».

## Четыре способа импорта

**1. Весь модуль** (как выше). Всегда понятно, откуда берётся имя.

**2. Конкретные имена** через `from ... import`. Тогда точка не нужна:

```python
from math import sqrt, pi

print(sqrt(81))
print(round(pi, 3))
```

**3. Псевдоним** через `as`. Для длинных имён или по традиции:

```python
import math as m
from math import factorial as fact

print(m.floor(7.9))
print(fact(5))
```

**4. Всё сразу** через `from math import *`. Так делать не стоит: в программе появляется куча чужих имён, они могут затереть твои, и непонятно, откуда что взялось.

```warn
Не называй свой файл так же, как стандартный модуль (`random.py`, `math.py`). Python подхватит твой файл вместо настоящего, и импорт сломается самым странным образом.
```

## Модули math и random

Два самых популярных помощника:

```python
import math

print(math.sqrt(2))
print(math.floor(-2.5), math.ceil(-2.5))
print(math.hypot(3, 4))
print(math.gcd(12, 18))
```

```python
import random

dice = random.randint(1, 6)
print("Кубик:", dice)

colors = ["красный", "зелёный", "синий"]
print("Цвет:", random.choice(colors))

random.shuffle(colors)
print("Перемешали:", colors)

print("Число от 0 до 1:", random.random())
```

Каждый запуск даст другой результат, на то он и random. Если нужны повторяемые «случайности» (для тестов), задают зерно: `random.seed(...)`.

```python
import random

random.seed(7)
first = []
for _ in range(3):
    first.append(random.randint(1, 100))

random.seed(7)
second = []
for _ in range(3):
    second.append(random.randint(1, 100))

print(first)
print(second)
print(first == second)
```

## Что такое модуль и пакет

- **Модуль** — один файл `.py`. Например, `math` или `random`.
- **Пакет** — папка с модулями. Внутрь пакета заходят через точку: `import os.path` или `from collections import Counter`.
- **Стандартная библиотека** — набор модулей, который идёт вместе с Python. Ничего ставить не нужно.
- **Сторонние пакеты** (`numpy`, `pandas`, `requests`) ставят отдельно командой `pip install`.

Что есть внутри модуля, можно посмотреть прямо из кода:

```python
import math

print(type(math))
names = []
for name in dir(math):
    if not name.startswith("_"):
        names.append(name)
print(names[:10])
print(math.sqrt.__doc__)
```

А собственный модуль — это любой твой файл. Если рядом лежат два файла, можно импортировать один из другого:

```python static
# файл geometry.py
def square_area(side):
    return side * side

# файл main.py (лежит рядом)
import geometry

print(geometry.square_area(5))
```

## if __name__ == "__main__"

Когда файл запускают напрямую, Python записывает в специальную переменную `__name__` значение `"__main__"`. Когда его **импортируют** как модуль, `__name__` равна имени модуля. Это позволяет отличить два сценария: «меня запустили» и «меня подключили».

```python
print("Сейчас __name__ =", __name__)
```

Зачем это нужно? Представь модуль `geometry.py` с функциями и тестовым запуском внизу. Если импортировать его в другом файле, не хочется, чтобы тестовый запуск выполнился сам:

```python static
# файл geometry.py
def square_area(side):
    return side * side

def main():
    print("Площадь:", square_area(4))

if __name__ == "__main__":
    main()
```

Запустишь `python geometry.py`: условие выполнится, будет напечатано `Площадь: 16`. Сделаешь `import geometry` из другого файла: функции подключатся, а `main()` не вызовется. Это обычная структура любой аккуратной программы.

```tip
Привыкай оформлять скрипты так: функции сверху, а точка входа в `main()` под условием `if __name__ == "__main__":`. Такой файл можно и запускать, и импортировать.
```

```python error
import mathh

print(mathh.sqrt(4))
```

`ModuleNotFoundError` значит, что Python не нашёл такого модуля: опечатка в имени или пакет не установлен.

```predict
import math

print(math.floor(-2.5), math.ceil(-2.5), int(-2.5))
--- explain
`floor` округляет вниз, к меньшему числу: `-3`. `ceil` — вверх: `-2`. А `int()` просто отбрасывает дробную часть (округляет к нулю): тоже `-2`.
```

```predict
from math import pi

print(round(pi, 2))
pi = 3
print(pi)

import math
print(round(math.pi, 2))
--- explain
`from math import pi` копирует имя в твою программу. Когда ты присвоил `pi = 3`, изменилось только это имя. Модуль `math` не тронут, и `math.pi` по-прежнему `3.14...`.
```

```quiz
? Как вызвать `sqrt`, если написано `import math`?
- `sqrt(9)`
+ `math.sqrt(9)`
- `import.sqrt(9)`
> При обычном `import math` имена модуля доступны через точку. Без точки подошёл бы вариант `from math import sqrt`.
```

```quiz
? Что делает `import random as rnd`?
- Импортирует только функцию `rnd`
+ Подключает модуль `random` под коротким именем `rnd`
- Создаёт новый модуль `rnd`
> `as` задаёт псевдоним. Дальше пишем `rnd.randint(...)`, а имя `random` в программе не появится.
```

```quiz
? Когда выполнится `main()` в конструкции `if __name__ == "__main__": main()`?
- Всегда, при любом использовании файла
+ Только когда файл запущен напрямую, а не импортирован
- Только когда файл импортирован
> При запуске напрямую `__name__` равна `"__main__"`. При импорте это имя модуля, и условие ложно.
```

```exercise
# Расстояние между точками
Напиши функцию `distance(x1, y1, x2, y2)`: расстояние между двумя точками на плоскости. Используй модуль `math` (подойдёт `math.sqrt` или `math.hypot`).
--- starter
def distance(x1, y1, x2, y2):
    pass
--- tests
assert distance(0, 0, 3, 4) == 5, "distance(0, 0, 3, 4) → 5"
assert distance(1, 1, 1, 1) == 0, "Одинаковые точки: расстояние 0"
assert distance(-1, -1, 2, 3) == 5, "distance(-1, -1, 2, 3) → 5"
assert round(distance(0, 0, 1, 1), 4) == 1.4142, "distance(0, 0, 1, 1) ≈ 1.4142"
assert "import" in _code and "math" in _code, "Подключи модуль math"
--- solution
import math

def distance(x1, y1, x2, y2):
    return math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2)
--- hint
Не забудь `import math` в начале. Формула: корень из суммы квадратов разностей координат.
```

```exercise bug
# Забытый импорт
Две функции должны работать с модулем `math`: `hyp(a, b)` — длина гипотенузы, `circle_len(r)` — длина окружности. Сейчас обе падают с `NameError`. Найди и исправь две ошибки, не меняя формулы.
--- starter
from math import sqrt

def hyp(a, b):
    return math.sqrt(a ** 2 + b ** 2)

def circle_len(r):
    return 2 * pi * r
--- tests
assert hyp(3, 4) == 5, "hyp(3, 4) → 5"
assert hyp(0, 2) == 2, "hyp(0, 2) → 2"
assert round(hyp(1, 1), 4) == 1.4142, "hyp(1, 1) ≈ 1.4142"
assert round(circle_len(1), 4) == 6.2832, "circle_len(1) ≈ 6.2832"
assert circle_len(0) == 0, "circle_len(0) → 0"
--- solution
import math

def hyp(a, b):
    return math.sqrt(a ** 2 + b ** 2)

def circle_len(r):
    return 2 * math.pi * r
--- hint
После `from math import sqrt` имени `math` в программе нет, и `pi` тоже. Проще всего написать `import math` и обращаться к `math.pi`.
```

```exercise
# Бросаем кубики
Напиши функцию `roll(n)`, которая «бросает» `n` шестигранных кубиков и возвращает список из `n` целых чисел от 1 до 6. Используй модуль `random`.
--- starter
def roll(n):
    return []
--- tests
import random
random.seed(1)
result = roll(10)
assert isinstance(result, list), "Результат — список"
assert len(result) == 10, "В списке 10 бросков"
assert all(isinstance(x, int) for x in result), "Все значения — целые числа"
assert all(1 <= x <= 6 for x in result), "Каждое значение от 1 до 6"
assert roll(0) == [], "roll(0) → пустой список"
many = roll(300)
assert set(many) == {1, 2, 3, 4, 5, 6}, "За 300 бросков выпадают все грани"
assert "random" in _code, "Используй модуль random"
--- solution
import random

def roll(n):
    result = []
    for _ in range(n):
        result.append(random.randint(1, 6))
    return result
--- hint
`random.randint(1, 6)` даёт одно число. Собери `n` таких чисел циклом `for` и `append()`.
```

```exercise
# Выбор победителя
Напиши функцию `pick_winner(names)`, которая возвращает случайное имя из списка. Импортируй только нужную функцию через `from random import ...`. Список при этом менять нельзя.
--- starter
def pick_winner(names):
    pass
--- tests
names = ["Аня", "Борис", "Вера"]
copy = list(names)
seen = set()
for _ in range(200):
    seen.add(pick_winner(names))
assert seen <= set(names), "Победитель всегда из списка"
assert seen == set(names), "За много попыток выпадают все участники"
assert names == copy, "Исходный список не изменился"
assert pick_winner(["Один"]) == "Один", "Из одного имени выбирается оно же"
assert "from random import" in _code, "Используй форму from random import ..."
--- solution
from random import choice

def pick_winner(names):
    return choice(names)
--- hint
`from random import choice`, а затем `return choice(names)`.
```

```exercise
# Модуль с точкой входа
Оформи мини-модуль. Напиши функцию `circle_area(r)`: площадь круга радиуса `r` через `math.pi`, округлённая `round(..., 2)`. Затем функцию `main()`, которая печатает `Площадь: <число>` для радиуса 3. И запусти `main()` только под защитой `if __name__ == "__main__":`.
--- starter
import math

def circle_area(r):
    pass
--- tests
assert circle_area(1) == 3.14, "circle_area(1) → 3.14"
assert circle_area(3) == 28.27, "circle_area(3) → 28.27"
assert circle_area(0) == 0, "circle_area(0) → 0"
assert callable(main), "Есть функция main()"
assert '__name__ == "__main__"' in _code or "__name__ == '__main__'" in _code, "Есть проверка if __name__ == \"__main__\""
import io, contextlib
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    main()
assert "28.27" in buf.getvalue(), "main() печатает площадь круга радиуса 3"
--- solution
import math

def circle_area(r):
    return round(math.pi * r ** 2, 2)

def main():
    print("Площадь:", circle_area(3))

if __name__ == "__main__":
    main()
--- hint
`math.pi * r ** 2`, затем `round(..., 2)`. В `main()` вызови `print("Площадь:", circle_area(3))`. Внизу файла напиши условие с `__name__`.
```
