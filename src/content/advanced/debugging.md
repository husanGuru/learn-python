---
title: "Отладка"
xp: 25
minutes: 15
---

Баги есть у всех. Разница между новичком и опытным разработчиком не в их количестве, а в скорости поиска. Новичок меняет код наугад, опытный **собирает факты**: что ожидалось, что получилось и в каком месте они разошлись.

## Читаем traceback снизу вверх

```python error
def get_price(item, prices):
    return prices[item]

def order_total(order, prices):
    total = 0
    for item, qty in order.items():
        total += get_price(item, prices) * qty
    return total

print(order_total({"чай": 2, "кофе": 1}, {"чай": 100}))
```

Как читать то, что выдал Python:

1. **Последняя строка** — тип и суть ошибки: `KeyError: 'кофе'`.
2. **Строка кода прямо над ней** — где именно упало (`return prices[item]`).
3. **Выше по цепочке** — как мы туда попали: `<module>` → `order_total` → `get_price`.

Место падения и место ошибки не всегда совпадают. Здесь `get_price` работает честно, а проблема в данных: в прайсе нет кофе.

## print и f"{x=}"

Самый простой инструмент — посмотреть, что на самом деле лежит в переменных. Запись `f"{x=}"` печатает и имя, и значение:

```python
price = "100"
qty = 3
total = price * qty
print(f"{price=} {qty=}")
print(f"{total=}")
```

Сразу видно: `price` в кавычках, значит это строка, а не число. `=` в f-строке показывает `repr`, поэтому пробелы и переносы тоже не спрячутся:

```python
name = "anna "
print(f"{name=}")
print(f"{name == 'anna'=}")
print(f"{type(name).__name__=}")
```

```predict
name = "anna "
print(f"{name=}", f"{name.strip()=}")
--- explain
Форма `{выражение=}` печатает само выражение и `repr` его значения. У `name` в кавычках виден хвостовой пробел, а после `strip()` его уже нет.
```

## assert: проверяем свои предположения

`assert` останавливает программу ровно там, где предположение перестало быть правдой, а не десятью функциями позже:

```python error
def apply_discount(price, percent):
    result = price - price * percent
    assert 0 <= result <= price, f"странная цена: {price=} {percent=} {result=}"
    return result

print(apply_discount(500, 10))
```

Ага: мы забыли разделить процент на 100.

```warn
`assert` — инструмент отладки и тестов. Python, запущенный с ключом `-O`, все `assert` выбрасывает. Для проверки пользовательских данных используй `if` и `raise ValueError`.
```

## Отладчик: breakpoint()

Вместо двадцати `print` можно **остановить** программу и исследовать её изнутри. Достаточно вставить `breakpoint()` — откроется отладчик `pdb`. В браузере он не работает, попробуй на своём компьютере:

```python static
def average(numbers):
    total = 0
    for n in numbers:
        breakpoint()          # программа замрёт здесь
        total += n
    return total / len(numbers)
```

Основные команды `pdb`:

| Команда | Что делает |
|---|---|
| `p x` | напечатать значение `x` |
| `n` | выполнить следующую строку |
| `s` | зайти внутрь функции |
| `c` | продолжить до следующей остановки |
| `l` | показать код вокруг |
| `w` | показать цепочку вызовов |
| `q` | выйти |

В редакторах (VS Code, PyCharm) то же самое делается мышкой: клик слева от номера строки ставит точку остановки.

```predict
funcs = [lambda: i for i in range(3)]
print([f() for f in funcs])
--- explain
Все лямбды смотрят на одну переменную `i`, а не на её значение в момент создания. К вызову цикл закончился, `i == 2`, поэтому `[2, 2, 2]`. Такой баг ловится как раз `print` и отладчиком.
```

## Деление пополам

Если данные проходят через много шагов и на выходе мусор, не проверяй все подряд. Посмотри на результат **в середине**: правильный — баг во второй половине, неправильный — в первой. Повторяй, пока не останется один шаг.

```python
steps = [
    ("убрать пробелы", str.strip),
    ("нижний регистр", str.lower),
    ("убрать точки", lambda s: s.replace(".", "")),
    ("разбить имя", lambda s: s.split()[0]),
]

value = "  Анна.Мария Петрова "
for name, step in steps:
    value = step(value)
    print(f"после «{name}»: {value!r}")
```

Из 1000 шагов так находят виновный примерно за 10 проверок. Тот же приём работает с историей кода: «вчера работало, сегодня нет» — проверяем изменение из середины.

## Порядок действий

1. **Воспроизведи** баг на маленьком примере.
2. **Прочитай** ошибку целиком.
3. Выскажи **гипотезу** и проверь её `print`-ом или отладчиком.
4. Исправь **причину**, а не симптом.
5. Добавь **тест**, чтобы баг не вернулся.

```flow
Воспроизвести | найти минимальный пример, где баг виден всегда
Гипотеза | предположить, где данные расходятся с ожиданием
Проверка | `print`, `assert` или `breakpoint()`
Причина | исправить корень проблемы, а не симптом
Тест | закрепить исправление, чтобы баг не вернулся
```

```tip
Метод «резиновой уточки»: объясни вслух, строчка за строчкой, что делает твой код — хоть игрушке на столе. Часто ошибка находится на середине объяснения.
```

```quiz
? С какой строки лучше начинать читать traceback?
- С самой первой
+ С самой последней
- С середины
> Последняя строка называет тип ошибки и её причину, а выше — путь до этого места.
```

```quiz
? Что напечатает `x = "5"; print(f"{x=}")`?
- `x=5`
+ `x='5'`
- `5`
> Форма `{x=}` выводит имя и `repr` значения, поэтому кавычки у строки видны.
```

```quiz
? В цепочке из 64 шагов где-то один портит данные. Сколько проверок хватит методу деления пополам?
- 64
- 32
+ 6
> Каждая проверка отсекает половину: 64 → 32 → 16 → 8 → 4 → 2 → 1.
```

```exercise
# Почини среднее
Функция `average(numbers)` должна возвращать среднее арифметическое, а для пустого списка — `0`. Сейчас в ней две ошибки. Найди их (помогут `print(f"{total=}")` внутри цикла) и исправь.
--- starter
def average(numbers):
    total = 0
    for i in range(1, len(numbers)):
        total += numbers[i]
    return total / len(numbers)
--- tests
assert average([2, 4, 6]) == 4, "average([2, 4, 6]) → 4"
assert average([10]) == 10, "Один элемент: average([10]) → 10"
assert average([-5, 5]) == 0, "average([-5, 5]) → 0"
assert average([1, 2]) == 1.5, "average([1, 2]) → 1.5"
assert average([]) == 0, "Пустой список → 0"
--- solution
def average(numbers):
    if not numbers:
        return 0
    return sum(numbers) / len(numbers)
--- hint
С какого индекса начинается список? И что будет при делении на `len([])`?
```

```exercise
# Корзина с памятью
`add_item(item, cart)` должна возвращать корзину с добавленным товаром. Если корзину не передали, создаётся **новая**. Пользователи жалуются: в новых корзинах появляются чужие товары. А ещё переданный список не должен изменяться.
--- starter
def add_item(item, cart=[]):
    cart.append(item)
    return cart
--- tests
a = add_item("чай")
b = add_item("кофе")
assert a == ["чай"], "Первая новая корзина содержит только чай"
assert b == ["кофе"], "Вторая новая корзина не помнит первую"
mine = ["сахар"]
result = add_item("мёд", mine)
assert result == ["сахар", "мёд"], "Товар добавляется к переданной корзине"
assert mine == ["сахар"], "Исходный список не изменён"
assert add_item("x", []) == ["x"], "Пустая переданная корзина тоже работает"
--- solution
def add_item(item, cart=None):
    if cart is None:
        cart = []
    return cart + [item]
--- hint
Значение по умолчанию создаётся один раз. Используй `None`, а чтобы не менять чужой список, верни новый: `cart + [item]`.
```

```exercise
# Разбор traceback
Напиши функцию `diagnose(tb)`, которая получает текст traceback и возвращает кортеж `(тип_ошибки, номер_строки)`. Тип — это то, что стоит в последней непустой строке до двоеточия (двоеточия может и не быть). Номер строки берётся из **последней** строки вида `File "app.py", line 12, in main`.
--- starter
def diagnose(tb):
    return ("", 0)
--- tests
tb1 = '''Traceback (most recent call last):
  File "app.py", line 20, in <module>
    main()
  File "app.py", line 7, in main
    print(d["x"])
KeyError: 'x'
'''
assert diagnose(tb1) == ("KeyError", 7), "KeyError в строке 7 — самой глубокой"
tb2 = '''Traceback (most recent call last):
  File "shop.py", line 3, in <module>
    total = 1 / 0
ZeroDivisionError: division by zero'''
assert diagnose(tb2) == ("ZeroDivisionError", 3), "Один уровень вызова"
tb3 = '''Traceback (most recent call last):
  File "a.py", line 101, in <module>
    run()
  File "b.py", line 55, in run
    stop()
  File "c.py", line 9, in stop
    raise KeyboardInterrupt
KeyboardInterrupt

'''
assert diagnose(tb3) == ("KeyboardInterrupt", 9), "Ошибка без сообщения и пустые строки в конце"
--- solution
def diagnose(tb):
    lines = [line.strip() for line in tb.splitlines() if line.strip()]
    error = lines[-1].split(":")[0]
    number = 0
    for line in lines:
        if line.startswith('File "'):
            number = int(line.split(", line ")[1].split(",")[0])
    return error, number
--- hint
Убери пустые строки, возьми последнюю и раздели по `:`. Пройди по всем строкам, начинающимся с `File`, запоминая номер: останется последний.
```

```exercise
# Найди сломанную версию
Выпущены версии с номерами от `1` до `n`. В какой-то из них появился баг, и все следующие тоже сломаны. Функция `is_broken(v)` говорит, сломана ли версия, но она **медленная**, поэтому вызывать её можно не больше 25 раз.

Напиши `first_broken(n, is_broken)`, которая возвращает номер первой сломанной версии или `None`, если все исправны. Действуй делением пополам.
--- starter
def first_broken(n, is_broken):
    for v in range(1, n + 1):
        if is_broken(v):
            return v
    return None
--- tests
def check(n, bad):
    calls = []
    def is_broken(v):
        assert 1 <= v <= n
        calls.append(v)
        return bad is not None and v >= bad
    return first_broken(n, is_broken), len(calls)
assert check(10, 7)[0] == 7, "Из 10 версий первая сломанная — 7"
assert check(10, 1)[0] == 1, "Сломана с самой первой"
assert check(10, 10)[0] == 10, "Сломана только последняя"
assert check(1, None)[0] is None, "Одна исправная версия → None"
assert check(1000, None)[0] is None, "Все исправны → None"
result, calls = check(1_000_000, 765_432)
assert result == 765_432, "Миллион версий: найдена верная"
assert calls <= 25, "Не больше 25 вызовов is_broken"
--- solution
def first_broken(n, is_broken):
    low, high = 1, n
    found = None
    while low <= high:
        middle = (low + high) // 2
        if is_broken(middle):
            found = middle
            high = middle - 1
        else:
            low = middle + 1
    return found
--- hint
Держи границы `low` и `high`. Если средняя версия сломана — запомни её и ищи левее, иначе правее.
```

```order
# Проверка и вывод
Расставь строки: функция проверяет вход через `assert`, печатает промежуточное значение и возвращает среднее.
--- lines
def average(numbers):
    assert numbers, "список не должен быть пустым"
    total = sum(numbers)
    print(f"{total=}")
    return total / len(numbers)
print(average([2, 4]))
--- explain
Предположение проверяется первой строкой тела, до всяких вычислений. Отладочный `print` стоит после вычисления `total`, а сам вызов функции идёт после её определения.
```
