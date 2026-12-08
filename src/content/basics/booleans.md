---
title: Логический тип и сравнения
xp: 20
minutes: 12
---

Программа, которая только считает по прямой, — это калькулятор. Чтобы она **принимала решения**, нужно уметь отвечать на вопросы вида «пользователю уже есть 18?», «пароль совпал?», «товар в наличии?». Ответ на такой вопрос всегда один из двух: **да** или **нет**. Для этого в Python есть особый тип `bool` с двумя значениями: `True` (истина) и `False` (ложь).

```python
is_student = True
has_ticket = False

print(is_student)
print(type(has_ticket))
```

Обрати внимание: `True` и `False` пишутся с заглавной буквы и без кавычек. `"True"` в кавычках — это уже обычная строка.

## Операторы сравнения

Чаще всего булевы значения получаются в результате сравнения:

| Оператор | Смысл |
|---|---|
| `==` | равно |
| `!=` | не равно |
| `<` | меньше |
| `>` | больше |
| `<=` | меньше или равно |
| `>=` | больше или равно |

```python
age = 20

print(age == 20)
print(age != 20)
print(age > 18)
print(age <= 18)
```

Сравнивать можно не только числа. Строки сравниваются на равенство и по алфавиту:

```python
print("python" == "Python")
print("apple" < "banana")
print(10 == 10.0)
```

Заметь: регистр важен, поэтому `"python"` и `"Python"` — разные строки. А вот `10 == 10.0` даёт `True`: числа равны, хотя типы разные.

```warn
Один знак `=` — это **присваивание** (`x = 5` кладёт число в переменную). Два знака `==` — это **сравнение** (`x == 5` спрашивает, равно ли оно пяти). Путать их — самая частая ошибка новичков.
```

## Логические операторы: and, or, not

Простые условия можно комбинировать:

- `and` — «и»: истинно, только если истинны **оба** условия;
- `or` — «или»: истинно, если истинно **хотя бы одно**;
- `not` — «не»: переворачивает значение.

```python
age = 25
has_pass = True

print(age >= 18 and has_pass)
print(age < 18 or has_pass)
print(not has_pass)
```

Порядок такой: сначала `not`, потом `and`, потом `or`. Если сомневаешься, ставь скобки: `(a or b) and c` читается однозначно.

## Цепочки сравнений

В Python можно писать сравнения так, как в математике:

```python
x = 7

print(1 < x < 10)
print(1 < x and x < 10)
print(0 <= x <= 5)
```

Первые две строки означают одно и то же, но цепочка короче и читается легче.

## Истинность любых значений

Условие не обязано быть настоящим `True`/`False`. Python умеет трактовать **любое** значение как истинное или ложное. К «ложным» (falsy) относятся: `0`, `0.0`, пустая строка `""` и `None`. Всё остальное — «истинное» (truthy). Проверить можно функцией `bool()`:

```python
print(bool(0))
print(bool(42))
print(bool(""))
print(bool("текст"))
print(bool(" "))
```

Пробел — это уже не пустая строка, поэтому `bool(" ")` даёт `True`.

## Оператор in для строк

Чтобы узнать, встречается ли один текст внутри другого, используют `in`:

```python
email = "husan@example.com"

print("@" in email)
print("example" in email)
print("gmail" in email)
print("gmail" not in email)
```

```tip
Хочешь быстро проверить условие — просто напечатай его: `print(5 > 3 and 2 > 4)`. Консоль покажет `True` или `False`, и сразу станет понятно, как Python прочитал твою запись.
```

```quiz
? Чему равно `not (3 > 5) or False`?
- `False`
+ `True`
- Будет ошибка
> `3 > 5` — это `False`, `not False` — это `True`. А `True or False` даёт `True`.
```

```quiz
? Что выведет `print(bool("0"))`?
- `False`, потому что внутри ноль
+ `True`
- `0`
> `"0"` в кавычках — это непустая строка, а непустые строки всегда истинны. Ложным было бы число `0` без кавычек.
```

```quiz
? Какая запись проверяет, что `x` находится между 10 и 20 включительно?
- `10 < x < 20`
- `x >= 10 or x <= 20`
+ `10 <= x <= 20`
> Цепочка `10 <= x <= 20` включает обе границы. В варианте с `<` границы исключены, а `or` пропустит вообще любое число.
```

```exercise
# Совершеннолетний?
В переменной `age` лежит возраст. Создай переменную `is_adult`, в которую запиши результат сравнения: `True`, если возраст не меньше 18, иначе `False`. Не пиши `True`/`False` вручную — используй сравнение.
--- starter
age = 20
is_adult = None
--- tests
assert isinstance(is_adult, bool), "is_adult должна быть True или False"
for a, expected in [(17, False), (18, True), (40, True), (5, False)]:
    ns = {}
    exec(__import__("re").sub(r"(?m)^age\s*=.*$", f"age = {a}", _code), ns)
    assert ns["is_adult"] == expected, f"При age = {a} is_adult должна быть {expected}"
--- solution
age = 20
is_adult = age >= 18
--- hint
Вопрос «не меньше 18» записывается оператором `>=`.
```

```exercise
# Подходит ли пароль
Есть строка `password`. Создай переменную `is_ok`, которая равна `True`, если пароль длиннее 7 символов **и** не равен слову `"password"`. Иначе `False`. Длину строки возвращает `len(password)`.
--- starter
password = "secret123"
is_ok = None
--- tests
def check(p):
    ns = {}
    exec(__import__("re").sub(r"(?m)^password\s*=.*$", lambda m: f"password = {p!r}", _code), ns)
    return ns["is_ok"]
assert check("secret123") is True, "Пароль «secret123» подходит"
assert check("abc") is False, "Короткий пароль не подходит"
assert check("password") is False, "Пароль «password» запрещён"
assert check("12345678") is True, "Пароль из 8 символов подходит"
assert check("1234567") is False, "7 символов — ещё мало, нужно больше 7"
--- solution
password = "secret123"
is_ok = len(password) > 7 and password != "password"
--- hint
Соедини два условия через `and`: `len(password) > 7` и `password != "password"`.
```

```exercise
# Билет в кино
Переменные `age` (возраст) и `has_ticket` (есть ли билет) уже заданы. Создай переменную `can_enter`: человек проходит, если у него есть билет **и** ему от 12 до 65 лет включительно (используй цепочку сравнений). Затем выведи `can_enter` через `print()`.
--- starter
age = 30
has_ticket = True
can_enter = None
--- tests
def run(a, t):
    ns = {}
    code = __import__("re").sub(r"(?m)^has_ticket\s*=.*$", f"has_ticket = {t}", __import__("re").sub(r"(?m)^age\s*=.*$", f"age = {a}", _code))
    exec(code, ns)
    return ns["can_enter"]
assert run(30, True) is True, "30 лет с билетом — проходит"
assert run(30, False) is False, "Без билета не пускают"
assert run(11, True) is False, "11 лет — слишком мал"
assert run(12, True) is True, "12 лет — граница входит"
assert run(65, True) is True, "65 лет — граница входит"
assert run(66, True) is False, "66 лет — слишком много"
assert _output.strip() in ("True", "False"), "Результат выведен через print()"
assert "<=" in _code, "Использована цепочка сравнений с <="
--- solution
age = 30
has_ticket = True
can_enter = has_ticket and 12 <= age <= 65
print(can_enter)
--- hint
`has_ticket and 12 <= age <= 65` — цепочка внутри обычного `and`.
```
