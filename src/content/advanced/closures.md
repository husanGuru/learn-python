---
title: Замыкания
xp: 30
minutes: 13
---

В прошлом уроке функция возвращала другую функцию. Теперь самое интересное: вложенная функция **помнит переменные** той функции, внутри которой её создали, — даже когда внешняя уже закончила работу. Это и есть **замыкание**.

## Фабрика функций

```python
def make_multiplier(factor):
    def multiply(x):
        return x * factor
    return multiply

double = make_multiplier(2)
triple = make_multiplier(3)

print(double(10))
print(triple(10))
```

`make_multiplier(2)` уже отработала, но `double` всё ещё знает, что `factor` равен 2. У каждого вызова фабрики — своя копия окружения, поэтому `double` и `triple` друг другу не мешают.

Зачем это нужно? Чтобы один раз настроить поведение, а потом пользоваться готовой функцией:

```python
def make_formatter(currency, digits):
    def fmt(amount):
        return f"{amount:.{digits}f} {currency}"
    return fmt

rub = make_formatter("руб.", 0)
usd = make_formatter("$", 2)

print(list(map(rub, [99.9, 1500])))
print(usd(7.5))
```

## Замыкание с памятью: nonlocal

Читать внешнюю переменную можно свободно. А вот присваивание внутри функции создаёт **локальную** переменную — это ты помнишь из урока про области видимости:

```python error
def make_counter():
    count = 0
    def tick():
        count += 1
        return count
    return tick

make_counter()()
```

Python считает `count` локальной для `tick`, а у локальной ещё нет значения. Ключевое слово `nonlocal` говорит: «это переменная из внешней функции».

```python
def make_counter():
    count = 0
    def tick():
        nonlocal count
        count += 1
        return count
    return tick

a = make_counter()
b = make_counter()
print(a(), a(), a())
print(b())
```

Получилась функция с собственным состоянием. Снаружи до `count` не добраться, поэтому случайно испортить счётчик нельзя.

```info
`global` ссылается на переменную модуля, а `nonlocal` — на переменную ближайшей внешней функции.
```

## Изменяемые объекты

Если переменную не переприсваивают, а только меняют объект (`append`, `d[key] = ...`), `nonlocal` не нужен:

```python
def make_history():
    items = []
    def add(item):
        items.append(item)
        return list(items)
    return add

history = make_history()
history("открыл сайт")
print(history("купил кофе"))
```

## Ловушка: позднее связывание

Замыкание запоминает не значение, а **саму переменную**. Значение берётся в момент вызова:

```python
funcs = []
for i in range(3):
    funcs.append(lambda: i)

print([f() for f in funcs])
```

Все три функции смотрят на одну `i`, а после цикла она равна 2. Исправить можно фабрикой или значением по умолчанию, которое вычисляется сразу:

```python
funcs = [lambda i=i: i for i in range(3)]
print([f() for f in funcs])
```

```predict
x = "глобальный"

def outer():
    x = "внешний"
    def inner():
        return x
    return inner

f = outer()
x = "изменён"
print(f())
--- explain
`inner` замкнул переменную `x` из `outer`, а не глобальную. Глобальная `x` ему не важна, поэтому ответ — `внешний`.
```

```predict
def make():
    msg = "привет"
    def say():
        return msg
    msg = "пока"
    return say

print(make()())
--- explain
Замыкание хранит **переменную**, а не её значение на момент создания функции. К моменту вызова `msg` уже `"пока"`.
```

```quiz
? Что выведет код: `def f(): x = 10; return lambda y: x + y`, затем `print(f()(5))`?
- `5`
+ `15`
- Ошибку: переменной `x` больше не существует
> Возвращённая `lambda` замкнула `x`, поэтому переменная живёт, пока жива сама функция.
```

```quiz
? Когда во вложенной функции нужен `nonlocal`?
- Всегда, когда читаешь внешнюю переменную
+ Когда присваиваешь новое значение внешней переменной
- Когда вызываешь `append` у внешнего списка
> Чтение и изменение объекта работают без него. `nonlocal` нужен только для `=`, `+=` и подобных.
```

```exercise
# Фабрика приветствий
Напиши `make_greeter(greeting)`, которая возвращает функцию от имени. Например, `make_greeter("Привет")("Аня")` даёт `Привет, Аня!`.
--- starter
def make_greeter(greeting):
    pass
--- tests
hi = make_greeter("Привет")
bye = make_greeter("Пока")
assert callable(hi), "make_greeter возвращает функцию"
assert hi("Аня") == "Привет, Аня!", "hi('Аня') → 'Привет, Аня!'"
assert bye("Боря") == "Пока, Боря!", "bye('Боря') → 'Пока, Боря!'"
assert hi("Вика") == "Привет, Вика!", "Первая функция помнит своё приветствие"
--- solution
def make_greeter(greeting):
    def greet(name):
        return f"{greeting}, {name}!"
    return greet
--- hint
Объяви внутри функцию `greet(name)` и верни её без скобок.
```

```exercise
# Копилка
Напиши `make_piggy_bank()`. Она возвращает функцию `deposit(amount)`, которая добавляет сумму в копилку и возвращает, сколько там теперь. У каждой копилки свой баланс, начинается с нуля.
--- starter
def make_piggy_bank():
    total = 0
    def deposit(amount):
        pass
    return deposit
--- tests
a = make_piggy_bank()
b = make_piggy_bank()
assert a(100) == 100, "Первый взнос: 100"
assert a(50) == 150, "Копилка помнит прошлые взносы"
assert b(5) == 5, "Новая копилка начинается с нуля"
assert a(0) == 150, "Взнос 0 просто показывает баланс"
assert "global" not in _code, "Обойдись без global"
--- solution
def make_piggy_bank():
    total = 0
    def deposit(amount):
        nonlocal total
        total += amount
        return total
    return deposit
--- hint
Внутри `deposit` объяви `nonlocal total`, прежде чем менять баланс.
```

```exercise bug
# Сумматоры
`make_adders(n)` должна вернуть список из `n` функций: i-я функция прибавляет к числу `i` (то есть `adders[0](10) == 10`, `adders[2](10) == 12`). Сейчас все функции прибавляют одно и то же число. Исправь ошибку.
--- starter
def make_adders(n):
    return [lambda x: x + i for i in range(n)]
--- tests
adders = make_adders(3)
assert [f(10) for f in adders] == [10, 11, 12], "make_adders(3): прибавляют 0, 1, 2"
assert make_adders(1)[0](5) == 5, "Единственная функция прибавляет 0"
assert make_adders(0) == [], "n = 0 → пустой список"
assert [f(0) for f in make_adders(5)] == [0, 1, 2, 3, 4], "Каждая функция помнит своё число"
--- solution
def make_adders(n):
    return [lambda x, i=i: x + i for i in range(n)]
--- hint
Все лямбды смотрят на одну переменную `i`. Зафиксируй текущее значение, например через аргумент по умолчанию.
```

```exercise
# Ограничитель попыток
Для формы входа нужна защита от подбора пароля. Напиши `make_login(password, max_attempts)`: она возвращает функцию `try_password(guess)`. Та возвращает `"ok"` при верном пароле, `"wrong"` при неверном и `"blocked"`, если уже было `max_attempts` неверных попыток (после этого даже верный пароль не принимается). Успешный вход счётчик не меняет.
--- starter
def make_login(password, max_attempts):
    def try_password(guess):
        pass
    return try_password
--- tests
login = make_login("qwerty", 2)
assert login("qwerty") == "ok", "Верный пароль → ok"
assert login("123") == "wrong", "Первая ошибка → wrong"
assert login("qwerty") == "ok", "После одной ошибки вход ещё доступен"
assert login("456") == "wrong", "Вторая ошибка → wrong"
assert login("qwerty") == "blocked", "После двух ошибок — blocked даже с верным паролем"
assert login("789") == "blocked", "Блокировка не снимается"
other = make_login("abc", 1)
assert other("abc") == "ok", "У другого пользователя свой счётчик"
assert make_login("x", 0)("x") == "blocked", "Если разрешено 0 ошибок, вход сразу закрыт"
--- solution
def make_login(password, max_attempts):
    errors = 0
    def try_password(guess):
        nonlocal errors
        if errors >= max_attempts:
            return "blocked"
        if guess == password:
            return "ok"
        errors += 1
        return "wrong"
    return try_password
--- hint
Заведи счётчик ошибок во внешней функции. Сначала проверяй блокировку, потом пароль.
```
