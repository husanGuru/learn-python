---
title: "Свои исключения: raise"
xp: 25
minutes: 12
---

Раньше исключения возникали сами: Python делил на ноль или не мог превратить текст в число. Но ты тоже можешь **сообщить об ошибке**, если функции передали что-то бессмысленное. Для этого служит `raise`.

```python error
raise ValueError("Это исключение я выбросил сам")
```

После `raise` указывают тип исключения и (обычно) сообщение. Дальше всё как с любой другой ошибкой: выполнение прерывается, и исключение всплывает вверх, пока кто-нибудь не поймает его через `except`.

## Проверяем аргументы функции

Главное применение `raise`: функция сама защищается от плохих данных. Лучше сразу упасть с понятным сообщением, чем вернуть мусор.

```python
def set_age(age):
    if age < 0:
        raise ValueError("Возраст не может быть отрицательным")
    return age

print(set_age(30))

try:
    set_age(-5)
except ValueError as e:
    print("Поймали:", e)
```

Сообщение пригодится тому, кто будет читать трейсбек. Пиши его так, чтобы сразу было понятно, что не так и что ожидалось.

## Какое исключение выбрать

Не изобретай без нужды, у Python уже есть подходящие:

| Исключение | Когда использовать |
|---|---|
| `ValueError` | тип верный, но значение не подходит (отрицательный возраст, пустое имя) |
| `TypeError` | передан не тот тип (строка вместо числа) |
| `KeyError` | нет нужного ключа |
| `NotImplementedError` | «эту часть я ещё не написал» |

```python
def square_root(x):
    if not isinstance(x, (int, float)):
        raise TypeError("Нужно число")
    if x < 0:
        raise ValueError("Корень из отрицательного числа не берём")
    return x ** 0.5

for value in [16, -4, "16"]:
    try:
        print(square_root(value))
    except (ValueError, TypeError) as e:
        print(type(e).__name__, "-", e)
```

## Свой класс исключения

Иногда стандартные названия не передают смысл. Для банка «недостаточно средств» понятнее, чем общий `ValueError`. Свой тип создаётся одной строкой:

```python
class InsufficientFunds(Exception):
    pass

def withdraw(balance, amount):
    if amount > balance:
        raise InsufficientFunds("На счёте только " + str(balance))
    return balance - amount

print(withdraw(100, 30))

try:
    withdraw(100, 500)
except InsufficientFunds as e:
    print("Отказ:", e)
```

```info
Слово `class` и скобки `(Exception)` значат «создай новый вид исключения на основе `Exception`». Как устроены классы, мы разберём позже в разделе про ООП, а пока считай это готовым шаблоном: имя пишем в `CamelCase`, внутри ставим `pass`.
```

Теперь вызывающий код может ловить именно эту ситуацию и не путать её с другими ошибками:

```python
class InsufficientFunds(Exception):
    pass

def withdraw(balance, amount):
    if amount > balance:
        raise InsufficientFunds("Мало денег")
    return balance - amount

try:
    withdraw(10, 50)
except ValueError:
    print("Это не про значения")
except InsufficientFunds:
    print("Именно нехватка средств")
```

## Повторный raise

Бывает, что ошибку нужно поймать, что-то сделать (записать в лог), а потом пустить дальше: пусть решает вызывающий код. Для этого внутри `except` пишут `raise` без аргументов:

```python
def process(value):
    try:
        return 100 / value
    except ZeroDivisionError:
        print("[лог] попытка деления на ноль")
        raise

try:
    process(0)
except ZeroDivisionError:
    print("Ошибка дошла до вызывающего кода")
```

```tip
Не ловит и не гасит ошибку тот, кто не знает, что с ней делать. Залогировал и пробросил дальше: нормальный приём.
```

```python error
def check_name(name):
    if name == "":
        raise ValueError("Имя не может быть пустым")
    return name

print(check_name("Аня"))
print(check_name(""))
```

Заметь: в трейсбеке видно и твоё сообщение, и строку, откуда бросили исключение.

```predict
def check(x):
    if x < 0:
        raise ValueError("минус")
    return x

for v in [3, -1, 5]:
    try:
        print(check(v))
    except ValueError:
        print("ошибка")
--- explain
Для `-1` функция бросает исключение, и `print(check(v))` не успевает ничего напечатать: управление сразу уходит в `except`, а цикл идёт дальше. Получается `3`, `ошибка`, `5`.
```

```predict
def f():
    try:
        raise KeyError("k")
    except KeyError:
        print("лог")
        raise

try:
    f()
except KeyError:
    print("поймали снаружи")
print("дальше")
--- explain
Внутри `f` ошибка поймана, печатается `лог`, а голый `raise` выбрасывает то же исключение заново. Его ловит внешний `except`: `поймали снаружи`. После этого программа спокойно идёт дальше.
```

```quiz
? Что делает `raise ValueError("плохо")`?
- Печатает «плохо» и идёт дальше
+ Создаёт исключение и прерывает выполнение, пока его не поймают
- Возвращает из функции строку «плохо»
> `raise` не печатает и не возвращает, он порождает исключение. Без `except` оно остановит программу.
```

```quiz
? Что делает голый `raise` внутри блока `except`?
- Создаёт новое пустое исключение
- Гасит ошибку, чтобы программа продолжила работу
+ Пробрасывает пойманное исключение дальше
> Это повторный выброс той же самой ошибки. Удобно, когда нужно только залогировать и отдать решение вызывающему коду.
```

```quiz
? Для чего обычно создают свой класс исключения, например `InsufficientFunds`?
+ Чтобы название ошибки отражало суть и её можно было ловить отдельно
- Чтобы исключение работало быстрее
- Без своего класса `raise` не работает
> Свои типы делают код выразительнее и позволяют ловить именно нужную ситуацию.
```

```exercise
# Проверка возраста
Напиши функцию `check_age(age)`. Если `age` меньше 0 или больше 150, она должна бросить `ValueError` с любым сообщением. Иначе возвращает `age`.
--- starter
def check_age(age):
    return age
--- tests
assert check_age(30) == 30, "check_age(30) → 30"
assert check_age(0) == 0, "Нуль допустим"
assert check_age(150) == 150, "150 допустимо"
try:
    check_age(-1)
    raised = False
except ValueError:
    raised = True
assert raised, "check_age(-1) бросает ValueError"
try:
    check_age(151)
    raised = False
except ValueError:
    raised = True
assert raised, "check_age(151) бросает ValueError"
--- solution
def check_age(age):
    if age < 0 or age > 150:
        raise ValueError("Недопустимый возраст")
    return age
--- hint
Проверь `if age < 0 or age > 150:` и внутри напиши `raise ValueError("...")`.
```

```exercise bug
# Проверка процента
Функция `parse_percent(text)` превращает строку в целое число от 0 до 100. Если число вне этого диапазона, функция должна **бросить** `ValueError`. Сейчас она не бросает ошибку ни при каких значениях. Найди и исправь две ошибки.
--- starter
def parse_percent(text):
    value = int(text)
    if value < 0 and value > 100:
        return ValueError("Процент должен быть от 0 до 100")
    return value
--- tests
def raises(arg):
    try:
        parse_percent(arg)
    except ValueError:
        return True
    return False
assert parse_percent("45") == 45, "parse_percent('45') → 45"
assert parse_percent("0") == 0, "Граница 0 допустима"
assert parse_percent("100") == 100, "Граница 100 допустима"
assert raises("-1"), "parse_percent('-1') должна бросить ValueError"
assert raises("101"), "parse_percent('101') должна бросить ValueError"
assert raises("500"), "parse_percent('500') должна бросить ValueError"
--- solution
def parse_percent(text):
    value = int(text)
    if value < 0 or value > 100:
        raise ValueError("Процент должен быть от 0 до 100")
    return value
--- hint
Число не может быть одновременно меньше 0 и больше 100: нужно `or`. А `return` лишь отдаёт объект ошибки как обычное значение, исключение создаёт `raise`.
```

```exercise
# Строгое среднее
Напиши функцию `average(numbers)`, которая возвращает среднее арифметическое списка. Для пустого списка она должна бросить `ValueError` (а не `ZeroDivisionError`). Если в списке есть не числа, пусть бросается `TypeError`.
--- starter
def average(numbers):
    pass
--- tests
assert average([2, 4, 6]) == 4, "average([2, 4, 6]) → 4"
assert average([5]) == 5, "Один элемент"
try:
    average([])
    raised = False
except ValueError:
    raised = True
assert raised, "average([]) бросает ValueError"
try:
    average([1, "2", 3])
    raised = False
except TypeError:
    raised = True
assert raised, "average([1, '2', 3]) бросает TypeError"
--- solution
def average(numbers):
    if len(numbers) == 0:
        raise ValueError("Список пуст")
    for n in numbers:
        if not isinstance(n, (int, float)):
            raise TypeError("В списке должны быть только числа")
    return sum(numbers) / len(numbers)
--- hint
Сначала проверь пустоту и бросай `ValueError`. Потом циклом проверь каждый элемент через `isinstance(n, (int, float))` и бросай `TypeError`. В конце верни `sum(...) / len(...)`.
```

```exercise
# Банковский счёт
Создай свой класс исключения `InsufficientFunds` (на основе `Exception`). Затем напиши функцию `withdraw(balance, amount)`. Если `amount` больше `balance`, она бросает `InsufficientFunds`. Если `amount` не положительное, бросает `ValueError`. Иначе возвращает новый остаток.
--- starter
# class InsufficientFunds ...

def withdraw(balance, amount):
    pass
--- tests
assert issubclass(InsufficientFunds, Exception), "InsufficientFunds наследуется от Exception"
assert withdraw(100, 30) == 70, "withdraw(100, 30) → 70"
assert withdraw(50, 50) == 0, "Снять весь остаток можно"
try:
    withdraw(100, 500)
    raised = False
except InsufficientFunds:
    raised = True
assert raised, "withdraw(100, 500) бросает InsufficientFunds"
try:
    withdraw(100, 0)
    raised = False
except ValueError:
    raised = True
assert raised, "withdraw(100, 0) бросает ValueError"
try:
    withdraw(100, -5)
    raised = False
except ValueError:
    raised = True
assert raised, "withdraw(100, -5) бросает ValueError"
--- solution
class InsufficientFunds(Exception):
    pass

def withdraw(balance, amount):
    if amount <= 0:
        raise ValueError("Сумма должна быть положительной")
    if amount > balance:
        raise InsufficientFunds("Недостаточно средств")
    return balance - amount
--- hint
Класс: `class InsufficientFunds(Exception):` и на следующей строке с отступом `pass`. В функции сначала проверь `amount <= 0`, потом `amount > balance`.
```

```exercise
# Логирование и проброс
Напиши функцию `logged_div(a, b, log)`. Она возвращает `a / b`. Если `b` равно нулю, она добавляет в список `log` строку `"деление на ноль"` и **пробрасывает** исходное `ZeroDivisionError` дальше (повторный `raise`), а не гасит его.
--- starter
def logged_div(a, b, log):
    pass
--- tests
log = []
assert logged_div(10, 4, log) == 2.5, "logged_div(10, 4, log) → 2.5"
assert log == [], "При успехе лог пуст"
log = []
try:
    logged_div(1, 0, log)
    raised = False
except ZeroDivisionError:
    raised = True
assert raised, "Ошибка ZeroDivisionError должна дойти до вызывающего кода"
assert log == ["деление на ноль"], "В лог записано «деление на ноль»"
--- solution
def logged_div(a, b, log):
    try:
        return a / b
    except ZeroDivisionError:
        log.append("деление на ноль")
        raise
--- hint
В `try` верни `a / b`. В `except ZeroDivisionError` добавь запись в `log` и напиши просто `raise` на следующей строке.
```
