---
title: "try / except / finally"
xp: 30
minutes: 14
---

В прошлом уроке мы учились читать ошибки. Теперь научимся их **ловить**. Пользователь вводит «abc» вместо числа, файла нет на диске, в списке не хватает элементов: такое случается постоянно, и программа не должна падать с красным трейсбеком. Для этого есть `try` / `except`.

```python
try:
    number = int("abc")
    print("Число:", number)
except ValueError:
    print("Это не число, попробуй ещё раз")

print("Программа продолжает работать")
```

Python выполняет блок `try`. Если внутри возникло исключение, он сразу прыгает в подходящий `except`, а остаток `try` пропускается. Если всё прошло гладко, `except` не трогают.

## Ловим конкретные исключения

После `except` указывают тип исключения. Разные ошибки можно обработать по-разному, для этого блоков `except` может быть несколько:

```python
def describe(a, b):
    try:
        return a / b
    except ZeroDivisionError:
        return "на ноль делить нельзя"
    except TypeError:
        return "нужны числа"

print(describe(10, 4))
print(describe(1, 0))
print(describe("1", 2))
```

Python проверяет блоки сверху вниз и выбирает **первый** подходящий. Если одно действие подходит для нескольких ошибок, перечисли их в скобках:

```python
for value in ["42", "abc", None]:
    try:
        print(int(value))
    except (ValueError, TypeError):
        print("не получилось превратить в число:", value)
```

## as e: смотрим на саму ошибку

Исключение — это объект. Через `as` его можно получить и показать сообщение или тип:

```python
try:
    items = [1, 2, 3]
    print(items[10])
except IndexError as e:
    print("Тип:", type(e).__name__)
    print("Сообщение:", e)
```

## else и finally

У `try` есть два необязательных продолжения:

- `else` выполняется, если исключения **не было**;
- `finally` выполняется **всегда**: при успехе, при ошибке и даже если внутри был `return`. Туда кладут уборку (закрыть файл, освободить ресурс).

```python
def parse(text):
    try:
        number = int(text)
    except ValueError:
        print("  ошибка разбора")
        return None
    else:
        print("  разобрали без проблем")
        return number
    finally:
        print("  finally: сработал в любом случае")

print(parse("7"))
print(parse("x"))
```

Зачем `else`, если можно написать код прямо в `try`? Чтобы в `try` лежало только то, что может упасть. Тогда `except` случайно не перехватит ошибку из чужого кода.

## Почему голый except плох

Можно написать `except:` без типа, и он поймает вообще всё. Звучит удобно, но это ловушка.

```warn
Голый `except:` (и широкий `except Exception:` без причины) прячет настоящие баги. Опечатка в имени переменной, `NameError`, превратится в тихое «что-то пошло не так», и ты часами будешь искать причину. Ловь только то, что умеешь обработать.
```

```python
def bad(data):
    try:
        return data["price"] * 2
    except:
        return 0

# Опечатка в ключе молча дала 0, а должна была сообщить об ошибке
print(bad({"prise": 100}))
```

Здесь ловить стоило бы только `KeyError`, и то осознанно.

## EAFP и LBYL

В Python есть два стиля обращения с рискованными действиями:

- **LBYL** (Look Before You Leap, «посмотри, прежде чем прыгнуть»): сначала проверяем условием, потом действуем;
- **EAFP** (Easier to Ask Forgiveness than Permission, «проще попросить прощения, чем разрешения»): просто делаем и ловим ошибку, если она случится.

```python
user = {"name": "Аня"}

# LBYL
if "age" in user:
    print(user["age"])
else:
    print("возраст не указан")

# EAFP
try:
    print(user["age"])
except KeyError:
    print("возраст не указан")
```

Питонисты любят EAFP: код короче, а проверка и действие не расходятся (файл мог исчезнуть между «проверил, что он есть» и «открыл»). Но если проверка дешёвая и ясная, обычный `if` тоже хорош.

## Безопасный ввод числа

Классика: спрашиваем число, пока пользователь не введёт его правильно. Здесь `input` получает значения `abc`, `-5x` и `42` по очереди:

```python input="abc|-5x|42"
while True:
    text = input("Введи число: ")
    try:
        number = int(text)
    except ValueError:
        print("Не число:", text)
    else:
        break

print("Принято:", number)
```

```tip
Цикл `while True` с `break` в `else` читается очень естественно: пробуем, при ошибке повторяем, при успехе выходим.
```

```python error
# Без try программа падает на первой же ошибке
number = int("abc")
print("Эта строка не выполнится")
```

```predict
def f():
    try:
        return "try"
    finally:
        print("finally")

print(f())
--- explain
`finally` выполняется всегда, даже если в `try` уже был `return`. Сначала печатается `finally`, а затем функция отдаёт `"try"`, и его печатает внешний `print`.
```

```predict
for x in ["1", "a", "0"]:
    try:
        r = 10 // int(x)
    except ValueError:
        print("V")
    except ZeroDivisionError:
        print("Z")
    else:
        print(r)
--- explain
`"1"` даёт `10 // 1 = 10`, ошибки нет, срабатывает `else`. `int("a")` бросает `ValueError`, печатается `V`. Для `"0"` деление `10 // 0` — это `ZeroDivisionError`, печатается `Z`.
```

```quiz
? Что выведет код?

`try: print(1 / 0)` / `except ZeroDivisionError: print("A")` / `finally: print("B")`
- Только `A`
- Только `B`
+ `A`, потом `B`
> Исключение поймано блоком `except` (печатает `A`), а `finally` выполняется в любом случае (печатает `B`).
```

```quiz
? Когда выполняется блок `else` у `try`?
- Когда в `try` произошла ошибка
+ Когда в `try` ошибки не было
- Всегда, после `finally`
> `else` запускается только при успешном завершении `try`. Ошибка отправляет выполнение в `except`, и `else` пропускается.
```

```quiz
? Чем плох голый `except:`?
- Он не работает в функциях
- Он ловит только `ValueError`
+ Он ловит всё подряд, включая настоящие баги, и прячет их
> Ловить нужно конкретные исключения, которые ты готов обработать. Остальные пусть падают громко.
```

```exercise
# Безопасное int
Напиши функцию `to_int(text)`: она превращает строку в целое число. Если строка не является числом, верни `None`.
--- starter
def to_int(text):
    pass
--- tests
assert to_int("42") == 42, "to_int('42') → 42"
assert to_int("-7") == -7, "to_int('-7') → -7"
assert to_int("abc") is None, "to_int('abc') → None"
assert to_int("") is None, "Пустая строка → None"
assert to_int("3.5") is None, "'3.5' не целое число → None"
assert "try" in _code and "except" in _code, "Используй try/except"
--- solution
def to_int(text):
    try:
        return int(text)
    except ValueError:
        return None
--- hint
Внутри `try` сделай `return int(text)`, а в `except ValueError` верни `None`.
```

```order
# Сумма с пропуском мусора
Расставь строки так, чтобы программа сложила числа из списка строк, пропустив то, что числом не является, и напечатала сначала пропущенное, а затем сумму.
--- lines
data = ["5", "x", "7"]
total = 0
for item in data:
    try:
        total += int(item)
    except ValueError:
        print("пропуск", item)
print(total)
--- explain
Внутри цикла опасное действие лежит в `try`, а `except` обрабатывает конкретную ошибку. Итог печатается после цикла.
```

```exercise
# Деление без паники
Напиши функцию `safe_div(a, b)`. Она возвращает `a / b`. Если `b` равно нулю, верни строку `"деление на ноль"`. Если передан не число (например, строка), верни строку `"нужны числа"`.
--- starter
def safe_div(a, b):
    pass
--- tests
assert safe_div(10, 4) == 2.5, "safe_div(10, 4) → 2.5"
assert safe_div(1, 0) == "деление на ноль", "safe_div(1, 0) → 'деление на ноль'"
assert safe_div("1", 2) == "нужны числа", "safe_div('1', 2) → 'нужны числа'"
assert safe_div(2, "x") == "нужны числа", "safe_div(2, 'x') → 'нужны числа'"
assert safe_div(0, 5) == 0, "safe_div(0, 5) → 0"
assert "except:" not in _code.replace(" ", ""), "Голый except использовать нельзя"
--- solution
def safe_div(a, b):
    try:
        return a / b
    except ZeroDivisionError:
        return "деление на ноль"
    except TypeError:
        return "нужны числа"
--- hint
Два блока `except`: один для `ZeroDivisionError`, другой для `TypeError`.
```

```exercise
# Первое корректное число
Пользователь пытается ввести число несколько раз. Напиши функцию `first_valid(attempts)`: она получает список строк-попыток и возвращает первое из них, которое можно превратить в целое число (уже как `int`). Если подходящих нет, верни `None`.
--- starter
def first_valid(attempts):
    pass
--- tests
assert first_valid(["abc", "x1", "15", "20"]) == 15, "Первая корректная попытка — '15'"
assert first_valid(["8"]) == 8, "Одна корректная попытка"
assert first_valid(["", "no", "?"]) is None, "Нет корректных → None"
assert first_valid([]) is None, "Пустой список → None"
assert isinstance(first_valid(["5"]), int), "Результат должен быть int, а не строкой"
--- solution
def first_valid(attempts):
    for text in attempts:
        try:
            return int(text)
        except ValueError:
            continue
    return None
--- hint
Пройди циклом по попыткам. В `try` делай `return int(text)`, а в `except ValueError` просто переходи к следующей. После цикла верни `None`.
```

```exercise
# Надёжный запуск задачи
Напиши функцию `run_task(func, log)`. Она добавляет в список `log` строку `"старт"`, затем вызывает `func()` и возвращает её результат. Если `func` бросила исключение, добавь в `log` строку `"ошибка"` и верни `None`. В любом случае (и при успехе, и при ошибке) последней в `log` должна оказаться строка `"конец"`. Используй `finally`.
--- starter
def run_task(func, log):
    pass
--- tests
log = []
assert run_task(lambda: 5, log) == 5, "Успешная задача возвращает результат"
assert log == ["старт", "конец"], "Успех: старт, конец"
log2 = []
assert run_task(lambda: 1 / 0, log2) is None, "При ошибке возвращается None"
assert log2 == ["старт", "ошибка", "конец"], "Ошибка: старт, ошибка, конец"
log3 = []
assert run_task(lambda: int("x"), log3) is None, "Подойдёт любое исключение"
assert log3[-1] == "конец", "Последней всегда идёт 'конец'"
assert "finally" in _code, "Используй блок finally"
--- solution
def run_task(func, log):
    log.append("старт")
    try:
        return func()
    except Exception:
        log.append("ошибка")
        return None
    finally:
        log.append("конец")
--- hint
Добавь "старт" до `try`. В `try` верни `func()`, в `except Exception` добавь "ошибка" и верни `None`, а "конец" добавь в `finally`.
```
