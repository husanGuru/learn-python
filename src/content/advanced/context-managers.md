---
title: "Контекстные менеджеры: with"
xp: 30
minutes: 14
---

Открыл файл — закрой. Захватил блокировку — освободи. Поменял настройку на время — верни обратно. Такие пары «сделать и потом отменить» встречаются постоянно, и самое неприятное — забыть вторую половину, особенно если посередине случилась ошибка. Конструкция `with` решает это раз и навсегда.

Ты уже встречал её при работе с файлами:

```python
with open("note.txt", "w", encoding="utf-8") as f:
    f.write("Привет")

print("Файл закрыт?", f.closed)
```

Файл закрылся сам, как только блок закончился. Без `with` пришлось бы писать `try / finally`:

```python
f = open("note.txt", "w", encoding="utf-8")
try:
    f.write("Привет")
finally:
    f.close()

print(f.closed)
```

## Свой контекстный менеджер

Объект подходит для `with`, если у него есть два магических метода:

- `__enter__` выполняется на входе в блок. То, что он вернул, попадает в переменную после `as`;
- `__exit__` выполняется на выходе — всегда, даже если внутри блока произошла ошибка.

```python
class Door:
    def __enter__(self):
        print("Открываем дверь")
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        print("Закрываем дверь")

with Door():
    print("Мы внутри")
```

```flow
with | вызывает `__enter__`, его результат уходит в `as`
Тело блока | выполняется как обычный код
__exit__ | вызывается всегда: после успеха или ошибки (получает тип, значение и traceback)
Дальше | `True` из `__exit__` гасит ошибку, иначе она летит дальше
```

## Что получает `__exit__`

Три аргумента описывают ошибку: её тип, сам объект исключения и traceback. Если блок завершился спокойно, все три равны `None`.

```python
class Watcher:
    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        if exc_type is None:
            print("Всё прошло хорошо")
        else:
            print("Была ошибка:", exc_type.__name__, exc_value)
        return False

with Watcher():
    print(10 / 2)

try:
    with Watcher():
        print(10 / 0)
except ZeroDivisionError:
    print("Ошибка долетела наружу")
```

```warn
Если `__exit__` вернёт `True`, исключение будет **проглочено** и программа пойдёт дальше как ни в чём не бывало. Делай так только осознанно: по умолчанию (`None` или `False`) ошибка летит дальше — и это обычно то, что нужно.
```

```predict
class Quiet:
    def __enter__(self):
        print("вход")

    def __exit__(self, exc_type, exc_value, tb):
        print("выход")
        return True

with Quiet():
    print(1 / 0)
    print("после")
print("дальше")
--- explain
Ошибка в блоке прерывает его: строка «после» не выполнится. Но `__exit__` вернул `True`, и исключение подавлено, поэтому программа идёт дальше.
```

## contextlib.contextmanager

Писать целый класс ради пары действий не всегда хочется. Декоратор `contextmanager` превращает генератор в контекстный менеджер: всё до `yield` — это вход, всё после — выход.

```python
from contextlib import contextmanager

@contextmanager
def section(title):
    print(f"--- {title} ---")
    try:
        yield title.upper()
    finally:
        print(f"--- конец: {title} ---")

with section("отчёт") as name:
    print("Работаем в разделе", name)
```

Значение после `yield` попадает в `as`. А `try / finally` обязателен: если в блоке `with` случится ошибка, она «всплывёт» прямо в месте `yield`, и без `finally` код выхода не выполнится.

```predict
from contextlib import contextmanager

@contextmanager
def tag():
    print("open")
    yield
    print("close")

try:
    with tag():
        raise ValueError
except ValueError:
    print("поймали")
--- explain
Ошибка всплывает в точке `yield`. Раз `finally` нет, строка `print("close")` не выполнится. Поэтому в таких менеджерах нужен `try / finally`.
```

## contextlib.suppress

Иногда ошибку нужно просто пропустить. Вместо `try / except: pass` есть готовый менеджер:

```python
from contextlib import suppress

config = {"theme": "dark"}

with suppress(KeyError):
    del config["language"]  # ключа нет, ну и ладно

print(config)
```

```tip
`suppress` прерывает блок на первой же ошибке: строки после неё не выполнятся. Поэтому держи внутри только то, что действительно может упасть.
```

Несколько менеджеров можно перечислить в одном `with` — выйдут они в обратном порядке:

```python
from contextlib import contextmanager

@contextmanager
def step(name):
    print("вход", name)
    yield
    print("выход", name)

with step("A"), step("B"):
    print("внутри")
```

```quiz
? Когда вызывается `__exit__`?
- Только если в блоке не было ошибок
- Только если в блоке была ошибка
+ Всегда при выходе из блока
> В этом и смысл `with`: уборка происходит при любом исходе, включая `return` и исключение.
```

```quiz
? Что попадёт в `x` в `with Manager() as x:`?
- Сам класс `Manager`
+ То, что вернул `__enter__`
- То, что вернул `__exit__`
> `as` получает результат `__enter__`. Часто это `self`, но не обязательно.
```

```quiz
? Что произойдёт с исключением, если `__exit__` вернул `True`?
+ Оно будет подавлено
- Оно возникнет дважды
- Программа остановится
> Истинное значение из `__exit__` говорит: «ошибка обработана».
```

```exercise
# Журнал входа и выхода
Напиши класс `Recorder`, который принимает в конструкторе список `log`. При входе в `with` он добавляет в список строку `"start"` и возвращает сам себя, при выходе добавляет `"end"`. Ошибки подавлять не нужно.
--- starter
class Recorder:
    def __init__(self, log):
        self.log = log
--- tests
log = []
with Recorder(log) as r:
    log.append("work")
assert log == ["start", "work", "end"], "Порядок: start, работа, end"
assert isinstance(r, Recorder), "__enter__ возвращает сам объект"
log2 = []
caught = False
try:
    with Recorder(log2):
        raise ValueError("boom")
except ValueError:
    caught = True
assert log2 == ["start", "end"], "end записывается и при ошибке"
assert caught, "Ошибка не должна проглатываться"
--- solution
class Recorder:
    def __init__(self, log):
        self.log = log

    def __enter__(self):
        self.log.append("start")
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        self.log.append("end")
        return False
--- hint
Нужны методы `__enter__(self)` и `__exit__(self, exc_type, exc_value, traceback)`.
```

```exercise
# Сумма без мусора
Напиши функцию `safe_sum(items)`: она переводит каждый элемент в `int` и складывает. Элементы, которые перевести нельзя (`"abc"`, `None`), пропускаются. Используй `contextlib.suppress`.
--- starter
from contextlib import suppress

def safe_sum(items):
    total = 0
    return total
--- tests
assert safe_sum(["1", "2", "3"]) == 6, "Обычные строки складываются"
assert safe_sum(["10", "abc", 5]) == 15, "'abc' пропускается"
assert safe_sum([None, "4", "", "-1"]) == 3, "None и пустая строка пропускаются"
assert safe_sum([]) == 0, "Пустой список → 0"
assert safe_sum(["x", "y"]) == 0, "Если всё мусор → 0"
assert "suppress(" in _code, "Используй suppress"
--- solution
from contextlib import suppress

def safe_sum(items):
    total = 0
    for item in items:
        with suppress(ValueError, TypeError):
            total += int(item)
    return total
--- hint
`with suppress(ValueError, TypeError):` должен стоять **внутри** цикла, иначе первая же ошибка прервёт всю обработку.
```

```exercise
# Временная настройка
С помощью `@contextmanager` напиши `temporary(settings, key, value)`: на время блока `with` в словаре `settings` по ключу `key` лежит `value`. После блока всё возвращается как было: старое значение восстанавливается, а если ключа не было — он удаляется. Это должно работать и при ошибке внутри блока.
--- starter
from contextlib import contextmanager

@contextmanager
def temporary(settings, key, value):
    yield
--- tests
s = {"lang": "ru"}
with temporary(s, "lang", "en"):
    assert s["lang"] == "en", "Внутри блока действует новое значение"
assert s == {"lang": "ru"}, "Старое значение вернулось"
with temporary(s, "debug", True):
    assert s["debug"] is True, "Новый ключ появляется внутри блока"
assert s == {"lang": "ru"}, "Новый ключ удаляется после блока"
try:
    with temporary(s, "lang", "uz"):
        raise RuntimeError("сбой")
except RuntimeError:
    pass
assert s == {"lang": "ru"}, "Восстановление происходит и после ошибки"
n = {"x": None}
with temporary(n, "x", 1):
    pass
assert n == {"x": None}, "Старое значение None тоже восстанавливается"
--- solution
from contextlib import contextmanager

@contextmanager
def temporary(settings, key, value):
    existed = key in settings
    old = settings.get(key)
    settings[key] = value
    try:
        yield
    finally:
        if existed:
            settings[key] = old
        else:
            del settings[key]
--- hint
До `yield` запомни, был ли ключ (`key in settings`) и что в нём лежало. Восстановление пиши в `finally`.
```

```exercise
# Банковская транзакция
Напиши класс `Transaction(accounts)`, где `accounts` — словарь «имя → баланс». `__enter__` запоминает копию балансов и возвращает сам словарь `accounts`. Если внутри блока произошла ошибка, `__exit__` откатывает все изменения (тот же самый словарь!), а ошибка летит дальше. Без ошибки изменения остаются.
--- starter
class Transaction:
    def __init__(self, accounts):
        self.accounts = accounts

    def __enter__(self):
        return self.accounts

    def __exit__(self, exc_type, exc_value, traceback):
        pass
--- tests
bank = {"ali": 100, "vera": 50}
with Transaction(bank) as acc:
    acc["ali"] -= 30
    acc["vera"] += 30
assert bank == {"ali": 70, "vera": 80}, "Успешный перевод сохраняется"
failed = False
try:
    with Transaction(bank) as acc:
        acc["ali"] -= 500
        acc["new"] = 1
        raise ValueError("недостаточно средств")
except ValueError:
    failed = True
assert failed, "Ошибка не должна проглатываться"
assert bank == {"ali": 70, "vera": 80}, "После ошибки балансы откатились, лишние ключи исчезли"
--- solution
class Transaction:
    def __init__(self, accounts):
        self.accounts = accounts

    def __enter__(self):
        self.backup = dict(self.accounts)
        return self.accounts

    def __exit__(self, exc_type, exc_value, traceback):
        if exc_type is not None:
            self.accounts.clear()
            self.accounts.update(self.backup)
        return False
--- hint
Копия: `dict(self.accounts)`. Для отката не присваивай новый словарь, а измени старый: `clear()` и `update()`.
```

```order
# Менеджер на генераторе
Собери контекстный менеджер `job` и блок `with`, чтобы выход выполнялся даже при ошибке.
--- lines
from contextlib import contextmanager
@contextmanager
def job(name):
    print("старт", name)
    try:
        yield
    finally:
        print("стоп", name)
with job("A"):
    print("работаем")
--- explain
Сначала импорт и декоратор, затем тело генератора: вход, `try`, `yield`, `finally` с выходом. Использование через `with` идёт после определения.
```
