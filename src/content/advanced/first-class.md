---
title: Функции как объекты
xp: 25
minutes: 11
---

В Python функция — такой же объект, как число или список. Её можно положить в переменную, в словарь, передать в другую функцию и даже вернуть из функции. Про такие языки говорят: «функции — объекты первого класса».

Это не экзотика: ты уже передавал функцию в `sorted(..., key=...)`. А на этой идее держатся замыкания и декораторы из следующих уроков.

## Имя без скобок

`greet` — это сама функция. `greet()` — это её **вызов**, то есть результат.

```python
def greet(name):
    return f"Привет, {name}!"

say = greet          # скобок нет: копируем ссылку на функцию
print(say("Аня"))
print(say)
print(greet.__name__, say.__name__)
```

Новая функция не появилась: у одного объекта стало два имени. Поэтому `say.__name__` — по-прежнему `greet`.

## Функции в списках и словарях

```python
def add(a, b):
    return a + b

def mul(a, b):
    return a * b

operations = {"+": add, "*": mul, "-": lambda a, b: a - b}

for symbol, func in operations.items():
    print(f"6 {symbol} 3 =", func(6, 3))
```

Такой словарь называют **таблицей диспетчеризации**. Он заменяет длинную цепочку `if/elif`: чтобы добавить команду, достаточно добавить одну пару.

```python
def start():
    return "Запускаю"

def stop():
    return "Останавливаю"

commands = {"start": start, "stop": stop}

for word in ["start", "dance", "stop"]:
    action = commands.get(word)
    if action:
        print(action())
    else:
        print("Не знаю команду", word)
```

## Функция как аргумент

Функцию, принимающую другую функцию, называют **функцией высшего порядка**. Она описывает «что делать с данными вообще», а конкретику получает снаружи.

```python
def apply_to_all(func, items):
    return [func(item) for item in items]

print(apply_to_all(len, ["кот", "жираф"]))
print(apply_to_all(str.upper, ["кот", "жираф"]))
print(apply_to_all(lambda x: x * 10, [1, 2, 3]))
```

Передать можно любое вызываемое: свою функцию, встроенную `len`, метод `str.upper` или `lambda`. Проверить это помогает `callable()`:

```python
print(callable(len))
print(callable("текст"))
```

## Частая ошибка: лишние скобки

```python error
def double(x):
    return x * 2

print(list(map(double(), [1, 2, 3])))
```

`double()` пытается вызвать функцию **прямо сейчас**, без аргумента. А `map` нужна сама функция: `map(double, ...)`.

```warn
Правило простое: передаёшь функцию, чтобы её вызвали потом, — пиши без скобок.
```

## Функция возвращает функцию

Функцию можно объявить внутри другой функции и вернуть наружу:

```python
def get_formatter(style):
    def loud(text):
        return text.upper() + "!"

    def quiet(text):
        return text.lower() + "..."

    if style == "loud":
        return loud
    return quiet

shout = get_formatter("loud")
print(shout("ура"))
print(get_formatter("quiet")("ТИШЕ"))
```

Запись `get_formatter("quiet")("ТИШЕ")` читается слева направо: первый вызов возвращает функцию, второй — вызывает её.

```predict
def f():
    return 1

g = f

def f():
    return 2

print(g(), f())
--- explain
`g = f` связал `g` со **старой** функцией. Второй `def f` создал новую функцию и перепривязал только имя `f`.
```

```predict
def make():
    return len

print(make()("abc"), make() is len)
--- explain
`make()` возвращает саму функцию `len`, поэтому её можно сразу вызвать: `len("abc")` даёт `3`. А `is` подтверждает, что это тот же объект.
```

```quiz
? Есть `def f(): return 5`. Что окажется в `x` после `x = f`?
- Число `5`
+ Сама функция `f`
- `None`
> Без скобок вызова не происходит. Чтобы получить `5`, нужно написать `f()` или потом вызвать `x()`.
```

```quiz
? Что выведет `print([f("-5") for f in [int, len]])`?
- `[5, 2]`
+ `[-5, 2]`
- Ошибку: функции нельзя хранить в списке
> `int("-5")` даёт число `-5`, а `len("-5")` — длину строки, то есть 2.
```

```exercise
# Дважды
Напиши `apply_twice(func, value)`: применить функцию к значению, а затем ещё раз — к результату.
--- starter
def apply_twice(func, value):
    pass
--- tests
assert apply_twice(lambda x: x * 2, 5) == 20, "Удвоить 5 дважды → 20"
assert apply_twice(lambda s: s + "!", "Ой") == "Ой!!", "Работает и со строками"
assert apply_twice(lambda x: x + [0], []) == [0, 0], "Работает и со списками"
assert apply_twice(abs, -3) == 3, "Можно передать встроенную функцию"
--- solution
def apply_twice(func, value):
    return func(func(value))
--- hint
Результат одного вызова можно сразу передать во второй.
```

```exercise
# Калькулятор без if
Напиши `calculate(a, symbol, b)` для операций `+`, `-`, `*`, `/`. Используй словарь функций. Для неизвестного знака и для деления на ноль верни `None`.
--- starter
def calculate(a, symbol, b):
    pass
--- tests
assert calculate(2, "+", 3) == 5, "2 + 3 → 5"
assert calculate(2, "-", 3) == -1, "2 - 3 → -1"
assert calculate(4, "*", 5) == 20, "4 * 5 → 20"
assert calculate(7, "/", 2) == 3.5, "7 / 2 → 3.5"
assert calculate(1, "/", 0) is None, "Деление на ноль → None"
assert calculate(1, "^", 2) is None, "Неизвестный знак → None"
assert calculate(0, "+", 0) == 0, "Результат 0 — это 0, а не None"
--- solution
def calculate(a, symbol, b):
    operations = {
        "+": lambda x, y: x + y,
        "-": lambda x, y: x - y,
        "*": lambda x, y: x * y,
        "/": lambda x, y: x / y,
    }
    if symbol not in operations or (symbol == "/" and b == 0):
        return None
    return operations[symbol](a, b)
--- hint
Ключ словаря — знак, значение — `lambda x, y: ...`. Сначала отсей плохие случаи, потом вызови нужную функцию.
```

```exercise bug
# Композиция функций
`compose(f, g)` должна вернуть новую функцию `h`, где `h(x) = f(g(x))` (то есть сначала применяется `g`). Сейчас порядок перепутан, и функция даже не возвращается как надо. Найди ошибки.
--- starter
def compose(f, g):
    def h(x):
        return g(f(x))
    return h()
--- tests
inc = lambda x: x + 1
dbl = lambda x: x * 2
h = compose(inc, dbl)
assert callable(h), "compose возвращает функцию, а не результат"
assert h(5) == 11, "compose(inc, dbl)(5) → inc(dbl(5)) = 11"
assert compose(dbl, inc)(5) == 12, "compose(dbl, inc)(5) → dbl(inc(5)) = 12"
assert compose(str.upper, str.strip)("  ок ") == "ОК", "Работает и со строковыми методами"
--- solution
def compose(f, g):
    def h(x):
        return f(g(x))
    return h
--- hint
Две правки: внутри `h` сначала должна вызываться `g`, а `return h()` вызывает функцию сразу — верни её саму.
```

```exercise
# Конвейер обработки
Данные часто проходят цепочку шагов: убрать пробелы, привести к нижнему регистру и так далее. Напиши `pipeline(value, steps)`: `steps` — список функций, которые применяются по очереди, каждая к результату предыдущей.
--- starter
def pipeline(value, steps):
    return value
--- tests
assert pipeline("  ПрИвЕт  ", [str.strip, str.lower]) == "привет", "Сначала strip, потом lower"
assert pipeline(3, [lambda x: x + 1, lambda x: x * 10]) == 40, "Порядок важен: (3 + 1) * 10"
assert pipeline(3, [lambda x: x * 10, lambda x: x + 1]) == 31, "Порядок важен: 3 * 10 + 1"
assert pipeline("как есть", []) == "как есть", "Без шагов значение не меняется"
assert pipeline("a b c", [str.split, len]) == 3, "Тип значения может меняться по пути"
--- solution
def pipeline(value, steps):
    for step in steps:
        value = step(value)
    return value
--- hint
Пройди циклом по `steps` и каждый раз заменяй `value` результатом вызова.
```
