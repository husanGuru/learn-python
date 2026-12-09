---
title: Декораторы
xp: 35
minutes: 16
---

Представь: нужно, чтобы десять функций писали в лог, когда их вызывают. Копировать `print` в каждую — скучно и легко ошибиться. **Декоратор** позволяет добавить поведение к функции, не меняя её код.

Всё нужное ты уже знаешь: функцию можно передать в другую функцию, а замыкание запомнит её.

## Обёртка вручную

```python
def loud(func):
    def wrapper():
        print("--- начало ---")
        func()
        print("--- конец ---")
    return wrapper

def hello():
    print("Привет!")

hello = loud(hello)
hello()
```

`loud` получает функцию и возвращает новую — `wrapper`, которая вызывает старую и что-то делает вокруг. Имя `hello` теперь указывает на обёртку.

## Синтаксис @

Строка `@loud` над функцией — это ровно то же самое, что `hello = loud(hello)`, только короче и заметнее:

```python
def loud(func):
    def wrapper():
        print("Внимание!")
        func()
    return wrapper

@loud
def hello():
    print("Привет!")

hello()
```

## Аргументы и результат

Обёртка выше не принимает аргументы и теряет результат. Универсальный декоратор берёт `*args, **kwargs`, передаёт их дальше и **возвращает** то, что вернула функция:

```python
def log(func):
    def wrapper(*args, **kwargs):
        print(f"{func.__name__}: args={args}, kwargs={kwargs}")
        result = func(*args, **kwargs)
        print("результат:", result)
        return result
    return wrapper

@log
def add(a, b):
    return a + b

total = add(2, b=3)
print(total * 10)
```

```warn
Самая частая ошибка — забыть `return result` в обёртке. Тогда декорированная функция всегда возвращает `None`.
```

## Декоратор с состоянием

Раз это замыкание, обёртка может что-то помнить. Например, уже посчитанные ответы — это называется **кэш**:

```python
def cache(func):
    saved = {}
    def wrapper(n):
        if n not in saved:
            print("считаю для", n)
            saved[n] = func(n)
        return saved[n]
    return wrapper

@cache
def square(n):
    return n * n

print(square(4))
print(square(4))
```

А ещё функция — объект, и на неё можно повесить свой атрибут: `wrapper.calls = 0`. Он будет виден снаружи.

## Декоратор с параметрами

Чтобы написать `@repeat(3)`, нужен ещё один уровень: функция, которая принимает настройку и **возвращает декоратор**.

```python
def repeat(times):
    def decorator(func):
        def wrapper(*args, **kwargs):
            result = None
            for _ in range(times):
                result = func(*args, **kwargs)
            return result
        return wrapper
    return decorator

@repeat(3)
def cheer(name):
    print(f"Давай, {name}!")

cheer("Аня")
```

```flow
`@repeat(3)` | Python вызывает `repeat(3)` — она возвращает сам декоратор
`decorator(func)` | декоратор получает исходную функцию и возвращает `wrapper`
`cheer = wrapper` | имя `cheer` теперь указывает на обёртку
`cheer("Аня")` | выполняется `wrapper`: он вызывает исходную функцию три раза
```

## Несколько декораторов

Они применяются снизу вверх: ближайший к функции — первым.

```python
def bold(func):
    def wrapper():
        return "<b>" + func() + "</b>"
    return wrapper

def italic(func):
    def wrapper():
        return "<i>" + func() + "</i>"
    return wrapper

@bold
@italic
def text():
    return "Python"

print(text())
print(text.__name__)
```

Заметь последнюю строку: имя функции стало `wrapper`. Это исправляет `functools.wraps` — о нём следующий урок.

```predict
def deco(func):
    print("декорирую")
    def wrapper():
        print("вызов")
        return func()
    return wrapper

@deco
def hi():
    print("hi")

print("до вызова")
hi()
--- explain
Тело `deco` выполняется один раз, сразу при объявлении `hi`, поэтому «декорирую» печатается первым. «вызов» и «hi» появятся только при вызове.
```

```predict
def twice(func):
    def wrapper(*args):
        func(*args)
        func(*args)
    return wrapper

@twice
def add(a, b):
    return a + b

print(add(1, 2))
--- explain
В `wrapper` нет `return`, поэтому результат исходной функции потерян и вызов возвращает `None`.
```

```quiz
? Чему равносильна запись `@timer` над функцией `work`?
- `timer = work(timer)`
+ `work = timer(work)`
- `work = timer(work())`
> Декоратор получает саму функцию, а его результат записывается под старым именем.
```

```quiz
? Когда выполняется код декоратора `loud` (не обёртки)?
+ Один раз, в момент объявления декорированной функции
- При каждом вызове декорированной функции
- Только при первом вызове
> `@loud` — это обычный вызов `loud(func)` сразу после `def`. А вот `wrapper` работает при каждом вызове.
```

```exercise
# Громкий результат
Напиши декоратор `shout`: функция возвращает строку, а декорированная версия должна вернуть её заглавными буквами с `!` в конце. Аргументы передаются в функцию как есть.
--- starter
def shout(func):
    return func
--- tests
@shout
def greet(name, word="привет"):
    return f"{word}, {name}"
assert greet("Аня") == "ПРИВЕТ, АНЯ!", "greet('Аня') → 'ПРИВЕТ, АНЯ!'"
assert greet("Боря", word="пока") == "ПОКА, БОРЯ!", "Именованные аргументы тоже передаются"
@shout
def empty():
    return ""
assert empty() == "!", "Для пустой строки остаётся только '!'"
--- solution
def shout(func):
    def wrapper(*args, **kwargs):
        return func(*args, **kwargs).upper() + "!"
    return wrapper
--- hint
Внутри объяви `wrapper(*args, **kwargs)`, вызови `func` и преобразуй результат.
```

```exercise
# Счётчик вызовов
Напиши декоратор `count_calls`. У декорированной функции должен быть атрибут `calls` — сколько раз её вызвали. Сама функция работает как раньше.
--- starter
def count_calls(func):
    def wrapper(*args, **kwargs):
        pass
    return wrapper
--- tests
@count_calls
def add(a, b):
    return a + b
@count_calls
def ping():
    return "pong"
assert add.calls == 0, "До первого вызова calls равен 0"
assert add(2, 3) == 5, "Результат функции возвращается"
assert add(a=1, b=1) == 2, "Работают именованные аргументы"
assert add.calls == 2, "После двух вызовов calls равен 2"
assert ping.calls == 0, "У каждой функции свой счётчик"
assert ping() == "pong" and ping.calls == 1, "ping считается отдельно"
--- solution
def count_calls(func):
    def wrapper(*args, **kwargs):
        wrapper.calls += 1
        return func(*args, **kwargs)
    wrapper.calls = 0
    return wrapper
--- hint
После объявления `wrapper` задай `wrapper.calls = 0`, а внутри него увеличивай `wrapper.calls`.
```

```exercise bug
# Кэш результатов
Декоратор `cache` должен запоминать результат для каждого набора позиционных аргументов и не вызывать функцию повторно. Сейчас кэш не работает, а результат получается странным. Найди две ошибки.
--- starter
def cache(func):
    def wrapper(*args):
        saved = {}
        if args not in saved:
            saved[args] = func(*args)
        return saved
    return wrapper
--- tests
calls = []
@cache
def slow(a, b):
    calls.append((a, b))
    return a + b
assert slow(1, 2) == 3, "slow(1, 2) → 3, а не словарь"
assert slow(1, 2) == 3 and len(calls) == 1, "Повторный вызов берёт результат из кэша"
assert slow(2, 1) == 3 and len(calls) == 2, "Другие аргументы — новый расчёт"
@cache
def zero():
    return 0
assert zero() == 0 and zero() == 0, "Результат 0 тоже возвращается верно"
--- solution
def cache(func):
    saved = {}
    def wrapper(*args):
        if args not in saved:
            saved[args] = func(*args)
        return saved[args]
    return wrapper
--- hint
Словарь `saved` создаётся заново при каждом вызове `wrapper` — вынеси его наружу. И верни не весь словарь, а значение для `args`.
```

```exercise
# Повторные попытки
Запрос к серверу иногда падает, и его стоит повторить. Напиши декоратор с параметром `retry(attempts)`: функция вызывается снова, пока выбрасывает `ConnectionError`, но не больше `attempts` раз всего. Если удалось — верни результат. Если все попытки провалились — пробрось последнюю ошибку. Другие исключения не перехватывай и не повторяй. Считай, что `attempts` не меньше 1.
--- starter
def retry(attempts):
    def decorator(func):
        return func
    return decorator
--- tests
log = []
def flaky(fail_times, error=ConnectionError):
    log.clear()
    def request(value):
        log.append(value)
        if len(log) <= fail_times:
            raise error(f"сбой {len(log)}")
        return value * 2
    return request
assert retry(3)(flaky(0))(5) == 10 and len(log) == 1, "Удачный вызов не повторяется"
assert retry(3)(flaky(2))(5) == 10 and len(log) == 3, "Две ошибки, третья попытка успешна"
try:
    retry(3)(flaky(10))(1)
    message = None
except ConnectionError as e:
    message = str(e)
assert message == "сбой 3" and len(log) == 3, "После трёх неудач пробрасывается последняя ошибка"
try:
    retry(5)(flaky(1, ValueError))(1)
    raised = False
except ValueError:
    raised = True
assert raised and len(log) == 1, "ValueError не повторяется"
--- solution
def retry(attempts):
    def decorator(func):
        def wrapper(*args, **kwargs):
            for attempt in range(1, attempts + 1):
                try:
                    return func(*args, **kwargs)
                except ConnectionError:
                    if attempt == attempts:
                        raise
        return wrapper
    return decorator
--- hint
В `wrapper` сделай цикл по номерам попыток с `try/except ConnectionError`. `return` внутри `try` прервёт цикл при успехе, а на последней попытке напиши `raise`.
```
