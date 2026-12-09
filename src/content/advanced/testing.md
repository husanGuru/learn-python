---
title: "Тестирование: pytest"
xp: 30
minutes: 18
---

Ты написал функцию, запустил пару раз, всё работает. Через месяц поправил одну строчку — и незаметно сломал то, что работало. **Автотесты** — это код, который проверяет другой код. Запустил одной командой и за секунду узнал, всё ли на месте.

## assert — основа теста

`assert условие, сообщение` ничего не делает, если условие истинно, и бросает `AssertionError`, если ложно:

```python
def slugify(title):
    return title.strip().lower().replace(" ", "-")

assert slugify("Hello World") == "hello-world"
assert slugify("  Python ") == "python", "пробелы по краям должны исчезать"
print("Все проверки прошли")
```

Теперь добавим проверку, которую функция не выдерживает: два пробела подряд.

```python error
def slugify(title):
    return title.strip().lower().replace(" ", "-")

assert slugify("a  b") == "a-b", f"получили {slugify('a  b')!r}"
```

Тест нашёл настоящий баг: получилось `a--b`. Исправляется через `"-".join(title.lower().split())`.

## pytest: файлы и имена test_*

Самый популярный инструмент для тестов в Python — **pytest**. Он ставится командой `pip install pytest` и сам находит тесты по именам:

- файлы `test_*.py` (или `*_test.py`);
- функции `test_*` внутри них;
- классы `Test*` (без `__init__`) с методами `test_*`.

```python static
# файл test_slug.py
from slug import slugify

def test_lowercase():
    assert slugify("Python") == "python"

def test_spaces_become_dashes():
    assert slugify("hello big world") == "hello-big-world"
```

Запуск из терминала — просто `pytest`. Для упавшего теста он покажет, чему были равны обе стороны сравнения, поэтому обычного `assert` достаточно.

```flow
Поиск | pytest находит файлы `test_*.py` и функции `test_*`
Подготовка | создаёт фикстуры, которые запросил тест
Запуск | вызывает тест, `assert` проверяет условие
Итог | `.` пройден, `F` упал, `E` ошибка. Остальные тесты идут дальше
Отчёт | сводка со сравнением значений для упавших тестов
```

В браузере команды pytest нет, но его суть легко повторить: найти функции `test_*`, вызвать каждую и посчитать, кто упал.

```python
def total(prices):
    return sum(prices)

def test_total():
    assert total([1, 2, 3]) == 6

def test_empty():
    assert total([]) == 0

def test_broken_on_purpose():
    assert total([10]) == 11, "ожидали 11"

for name, func in list(globals().items()):
    if name.startswith("test_"):
        try:
            func()
            print("OK  ", name)
        except AssertionError as e:
            print("FAIL", name, "-", e)
```

Упавший тест не останавливает остальные: ты сразу видишь всю картину.

## Структура теста: подготовил, сделал, проверил

Хороший тест читается в три шага (по-английски Arrange, Act, Assert):

```python
class Cart:
    def __init__(self):
        self.items = {}

    def add(self, name, qty=1):
        self.items[name] = self.items.get(name, 0) + qty

def test_add_same_item_twice():
    cart = Cart()                      # подготовили
    cart.add("чай")                    # сделали
    cart.add("чай", 2)
    assert cart.items == {"чай": 3}    # проверили

test_add_same_item_twice()
print("прошёл")
```

## Фикстуры

Если многим тестам нужна одинаковая подготовка, её выносят в **фикстуру** — функцию с декоратором `@pytest.fixture`. Тест просто объявляет параметр с тем же именем, и pytest сам передаёт туда результат:

```python static
import pytest

@pytest.fixture
def cart():
    c = Cart()
    c.add("чай")
    return c

def test_add_coffee(cart):
    cart.add("кофе")
    assert len(cart.items) == 2

def test_starts_with_tea(cart):
    assert cart.items == {"чай": 1}
```

Каждый тест получает **свежую** корзину, поэтому тесты не влияют друг на друга. Если после теста нужно прибраться, вместо `return` пишут `yield`: всё после него выполнится по окончании теста.

```predict
cart = []

def test_one():
    cart.append("a")
    assert len(cart) == 1

def test_two():
    cart.append("b")
    assert len(cart) == 1

for test in (test_one, test_two):
    try:
        test()
        print("OK")
    except AssertionError:
        print("FAIL")
--- explain
Список `cart` общий, поэтому второй тест застал в нём уже два элемента. Именно такую зависимость тестов друг от друга убирают фикстуры: каждому тесту выдаётся свежий объект.
```

## parametrize: один тест, много данных

Вместо пяти почти одинаковых функций — одна функция и таблица случаев:

```python static
import pytest

@pytest.mark.parametrize("year, expected", [
    (2024, True),
    (2023, False),
    (1900, False),
    (2000, True),
])
def test_is_leap(year, expected):
    assert is_leap(year) == expected
```

pytest запустит четыре отдельных теста. Та же идея на чистом Python:

```python
def is_leap(year):
    return year % 4 == 0 and (year % 100 != 0 or year % 400 == 0)

cases = [(2024, True), (2023, False), (1900, False), (2000, True)]
for year, expected in cases:
    status = "OK" if is_leap(year) == expected else "FAIL"
    print(status, year)
```

## Проверяем ошибки: pytest.raises

Правильная функция должна не только считать, но и ругаться на плохие данные:

```python static
import pytest

def test_negative_amount():
    with pytest.raises(ValueError):
        withdraw(100, -5)
```

Тест пройдёт, только если внутри `with` вылетит `ValueError`. Если исключения не было — тест упадёт. Без pytest это пишется так:

```python
def withdraw(balance, amount):
    if amount <= 0:
        raise ValueError("сумма должна быть положительной")
    return balance - amount

try:
    withdraw(100, -5)
except ValueError as e:
    print("OK, поймали:", e)
else:
    raise AssertionError("ожидали ValueError")
```

## Что тестировать

- **Обычный случай** — то, ради чего функция написана.
- **Границы** — пустой список, ноль, один элемент, ровно порог (`>=` или `>`?).
- **Ошибочный ввод** — должно быть понятное исключение.
- **Каждый найденный баг** — сначала тест, который его воспроизводит, потом исправление.

```tip
Проверяй поведение, а не устройство функции. Если после переписывания «внутренностей» тесты не пришлось менять — это хорошие тесты.
```

```warn
Числа с плавающей точкой не сравнивают через `==`: `0.1 + 0.2 == 0.3` даёт `False`. В pytest пиши `assert x == pytest.approx(0.3)`, без него — `math.isclose(x, 0.3)`.
```

```predict
print(0.1 + 0.2 == 0.3)
print(abs(0.1 + 0.2 - 0.3) < 1e-9)
--- explain
Дроби хранятся приближённо: `0.1 + 0.2` равно `0.30000000000000004`, поэтому точное сравнение даёт `False`. Сравнение с допуском (как делают `approx` и `isclose`) даёт `True`.
```

```quiz
? Какую функцию pytest запустит как тест из файла `test_math.py`?
- `def check_sum():`
+ `def test_sum():`
- `def sum_test_case():`
> pytest ищет функции, имя которых начинается с `test`.
```

```quiz
? Что произойдёт с тестом, если внутри `with pytest.raises(KeyError):` никакого исключения не возникло?
+ Тест упадёт
- Тест пройдёт
- Тест будет пропущен
> `pytest.raises` требует, чтобы исключение действительно случилось.
```

```quiz
? Зачем нужна фикстура?
- Чтобы тесты выполнялись параллельно
+ Чтобы не повторять подготовку и давать каждому тесту свежие данные
- Чтобы скрывать упавшие проверки
> Фикстура готовит объекты, а pytest передаёт их тесту по имени параметра.
```

```exercise
# Свой pytest.raises
Напиши функцию `raises(exc_type, func, *args)`. Она вызывает `func(*args)` и возвращает `True`, если вылетело исключение типа `exc_type`, и `False`, если функция отработала спокойно. Исключения других типов перехватывать не нужно — пусть летят дальше.
--- starter
def raises(exc_type, func, *args):
    pass
--- tests
assert raises(ValueError, int, "abc") is True, "int('abc') бросает ValueError → True"
assert raises(ValueError, int, "42") is False, "int('42') не падает → False"
assert raises(ZeroDivisionError, divmod, 1, 0) is True, "Несколько аргументов передаются в функцию"
assert raises(KeyError, {}.__getitem__, "x") is True, "KeyError тоже ловится"
try:
    raises(KeyError, int, "abc")
    other = "проглочено"
except ValueError:
    other = "пролетело"
assert other == "пролетело", "Чужое исключение не перехватывается"
--- solution
def raises(exc_type, func, *args):
    try:
        func(*args)
    except exc_type:
        return True
    return False
--- hint
`try: func(*args)`, затем `except exc_type:` — переменную с типом исключения можно указывать прямо в `except`.
```

```exercise
# parametrize своими руками
Напиши функцию `failed_cases(func, cases)`. `cases` — список пар `(аргументы_кортежем, ожидаемый_результат)`. Верни список аргументов (кортежей) тех случаев, где `func` вернула не то, что ожидали, **или** упала с исключением.
--- starter
def failed_cases(func, cases):
    return []
--- tests
add_cases = [((1, 2), 3), ((0, 0), 0), ((-1, 1), 0)]
assert failed_cases(lambda a, b: a + b, add_cases) == [], "Правильная функция — нет провалов"
assert failed_cases(lambda a, b: a - b, add_cases) == [(1, 2), (-1, 1)], "Возвращаются аргументы провалившихся случаев"
assert failed_cases(lambda a, b: a / b, [((4, 2), 2), ((1, 0), 0)]) == [(1, 0)], "Исключение — тоже провал, проверка идёт дальше"
assert failed_cases(len, []) == [], "Нет случаев — нет провалов"
assert failed_cases(len, [(("abc",), 3), (("",), 1)]) == [("",)], "Работает с функцией одного аргумента"
--- solution
def failed_cases(func, cases):
    failed = []
    for args, expected in cases:
        try:
            ok = func(*args) == expected
        except Exception:
            ok = False
        if not ok:
            failed.append(args)
    return failed
--- hint
Пройди по `for args, expected in cases`, вызови `func(*args)` внутри `try` и при несовпадении или исключении добавь `args` в список.
```

```exercise
# Мини-раннер тестов
Напиши функцию `run_tests(tests)`. Она получает список тестовых функций без аргументов и возвращает словарь с тремя списками имён: `"passed"` (отработали), `"failed"` (упали с `AssertionError`) и `"errors"` (упали с любым другим исключением). Имя функции лежит в `func.__name__`.
--- starter
def run_tests(tests):
    return {"passed": [], "failed": [], "errors": []}
--- tests
def test_ok():
    assert 1 + 1 == 2
def test_bad():
    assert 1 + 1 == 3
def test_crash():
    [][0]
def test_ok2():
    pass
result = run_tests([test_ok, test_bad, test_crash, test_ok2])
assert result["passed"] == ["test_ok", "test_ok2"], "Успешные тесты в passed, по порядку"
assert result["failed"] == ["test_bad"], "AssertionError — это failed"
assert result["errors"] == ["test_crash"], "Другие исключения — это errors"
assert run_tests([]) == {"passed": [], "failed": [], "errors": []}, "Без тестов — три пустых списка"
--- solution
def run_tests(tests):
    result = {"passed": [], "failed": [], "errors": []}
    for func in tests:
        try:
            func()
        except AssertionError:
            result["failed"].append(func.__name__)
        except Exception:
            result["errors"].append(func.__name__)
        else:
            result["passed"].append(func.__name__)
    return result
--- hint
Два блока `except`: сначала `AssertionError`, потом `Exception`. Успех удобно записывать в ветке `else`.
```

```exercise
# Поймай баги тестом
Правила доставки: заказ **от 1000** (включительно) доставляется бесплатно, то есть стоимость `0`; меньше 1000 — доставка стоит `200`; отрицательная сумма — `ValueError`.

Напиши тест `check_delivery(func)`, который проверяет чужую реализацию: на правильной он отрабатывает молча, а на любой с ошибкой — падает (с `AssertionError` или с другим неожиданным исключением, как в pytest). Мы подсунем ему несколько сломанных вариантов.
--- starter
def check_delivery(func):
    assert func(5000) == 0
--- tests
def good(total):
    if total < 0:
        raise ValueError("отрицательная сумма")
    return 0 if total >= 1000 else 200
def bug_border(total):
    if total < 0:
        raise ValueError
    return 0 if total > 1000 else 200
def bug_no_error(total):
    return 0 if total >= 1000 else 200
def bug_always_free(total):
    if total < 0:
        raise ValueError
    return 0
def bug_threshold(total):
    if total < 0:
        raise ValueError
    return 0 if total >= 999 else 200
def bug_zero(total):
    if total <= 0:
        raise ValueError
    return 0 if total >= 1000 else 200
def caught(func):
    try:
        check_delivery(func)
    except Exception:
        return True
    return False
check_delivery(good)
assert not caught(good), "Правильная реализация проходит тест"
assert caught(bug_border), "Найден баг на границе: ровно 1000"
assert caught(bug_threshold), "Найден баг с порогом: 999 — ещё платно"
assert caught(bug_always_free), "Найден баг: маленький заказ тоже платный"
assert caught(bug_no_error), "Найден баг: отрицательная сумма должна вызывать ValueError"
assert caught(bug_zero), "Найден баг: сумма 0 допустима и стоит 200"
--- solution
def check_delivery(func):
    assert func(5000) == 0
    assert func(1000) == 0
    assert func(999) == 200
    assert func(0) == 200
    try:
        func(-1)
    except ValueError:
        pass
    else:
        raise AssertionError("ожидали ValueError")
--- hint
Проверь границы: 1000, 999 и 0. Для отрицательной суммы используй `try / except ValueError / else: raise AssertionError`.
```

```exercise bug
# Найди баг: медиана
`median(nums)` возвращает медиану списка чисел: для нечётной длины среднее по порядку значение, для чётной — среднее двух средних. Пустой список — `ValueError`. Входной список менять нельзя. Сейчас функция ошибается и на неотсортированных данных, и на чётной длине.
--- starter
def median(nums):
    mid = len(nums) // 2
    if len(nums) % 2 == 1:
        return nums[mid]
    return (nums[mid] + nums[mid + 1]) / 2
--- tests
assert median([1, 3, 2]) == 2, "median([1, 3, 2]) → 2: сначала нужна сортировка"
assert median([1, 2, 3, 4]) == 2.5, "median([1, 2, 3, 4]) → 2.5"
assert median([5]) == 5, "Один элемент"
assert median([4, 1]) == 2.5, "Два элемента в неверном порядке"
src = [9, 1, 5]
median(src)
assert src == [9, 1, 5], "Исходный список не изменился"
try:
    median([])
    raised = False
except ValueError:
    raised = True
assert raised, "Пустой список → ValueError"
--- solution
def median(nums):
    if not nums:
        raise ValueError("пустой список")
    ordered = sorted(nums)
    mid = len(ordered) // 2
    if len(ordered) % 2 == 1:
        return ordered[mid]
    return (ordered[mid - 1] + ordered[mid]) / 2
--- hint
Используй `sorted` (он не меняет оригинал). Для чётной длины нужны элементы с индексами `mid - 1` и `mid`. Пустой список проверь первым.
```
