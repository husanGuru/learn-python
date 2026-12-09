---
title: break, continue и else у циклов
xp: 25
minutes: 12
---

Цикл обычно идёт от начала до конца. Но бывает, что нужно выйти раньше («нашли — хватит») или пропустить неподходящий шаг. Для этого есть два оператора: `break` и `continue`.

## break — выйти из цикла

`break` немедленно завершает цикл, остальные итерации не выполняются. Классическая задача — найти первый подходящий элемент:

```python
for n in range(1, 100):
    if n % 7 == 0 and n % 5 == 0:
        print("Первое число, кратное 5 и 7:", n)
        break

print("Поиск окончен")
```

Без `break` цикл прошёл бы все 99 чисел и напечатал бы ещё и 70. А так остановился на первом найденном: 35.

## continue — перейти к следующему шагу

`continue` не завершает цикл, а пропускает остаток текущей итерации и сразу переходит к следующей:

```python
for n in range(1, 11):
    if n % 3 == 0:
        continue
    print(n)
```

Числа, кратные трём, не напечатались: для них `print()` был пропущен.

```tip
`continue` помогает избежать глубокой вложенности. Вместо `if подходит: ...много кода...` пишут `if не подходит: continue`, а дальше обычный код без лишних отступов.
```

```predict
for n in range(1, 6):
    if n == 3:
        continue
    if n == 5:
        break
    print(n)
--- explain
При `n = 3` срабатывает `continue`: печать пропущена, цикл идёт дальше. При `n = 5` срабатывает `break`: цикл завершается, не напечатав `5`. Вывод: `1`, `2`, `4`.
```

## while True + break

Иногда заранее неизвестно, когда закончить: пока пользователь не введёт правильный ответ. Тогда делают «вечный» цикл `while True` и выходят из него через `break`:

```python input="abc|123|secret"
while True:
    password = input("Пароль: ")
    if password == "secret":
        print("Добро пожаловать!")
        break
    print("Неверный пароль, попробуй ещё")
```

Здесь на вход подано три ответа: два неверных и один правильный. Цикл вечный лишь по форме, а на деле выход есть.

```warn
Если в `while True` нет достижимого `break` (или `return`), цикл будет работать бесконечно и зависнет. Всегда проверяй, что выход возможен.
```

Вот как выглядит такая ошибка. Этот код **не запускаем**, он только для примера:

```python static
count = 0
while True:
    count += 1
    print(count)
# break нет — программа никогда не остановится
```

## else у цикла: «не нашли»

У `for` и `while` может быть блок `else`. Он выполняется, только если цикл дошёл до конца **без** `break`. Это удобный способ сказать «ничего не нашли»:

```python
for n in range(2, 7):
    if n * n > 50:
        print("Нашли:", n)
        break
else:
    print("Нет числа, квадрат которого больше 50")
```

Среди 2–6 такого числа нет, `break` не сработал, поэтому выполнился `else`. Замени `range(2, 7)` на `range(2, 10)`: теперь `break` срабатывает на 8, а `else` пропускается.

Проверка на простоту: делитель нашёлся — число составное (`break`), не нашёлся — простое (`else`):

```python
n = 29

for d in range(2, n):
    if n % d == 0:
        print(n, "составное, делится на", d)
        break
else:
    print(n, "простое")
```

```predict
for i in range(3):
    if i == 1:
        break
    print(i)
else:
    print("else")
print("конец")
--- explain
На `i = 0` печатается `0`. На `i = 1` срабатывает `break`, и цикл прерывается. Раз выход случился через `break`, блок `else` пропускается. Остаётся только `print("конец")`.
```

```fact
Название `else` у циклов многих путает — Гвидо ван Россум признавал, что `nobreak` подошло бы лучше. Но запомнить просто: `else` относится к циклу, а не к `if` внутри, и означает «цикл закончился сам, без `break`».
```

```quiz
? Что выведет код: `for i in range(5)`, внутри `if i == 2: continue`, затем `print(i)`?
- `0 1 2 3 4`
- `0 1`
+ `0 1 3 4`
> `continue` пропускает только текущую итерацию. При `i == 2` печать пропущена, цикл идёт дальше до 4.
```

```quiz
? Когда выполняется блок `else` у цикла `for`?
- Когда цикл не сделал ни одной итерации
- Когда внутри цикла сработал `break`
+ Когда цикл завершился сам, без `break`
> `else` у цикла означает «`break` не случился». Если цикл остановили через `break`, блок `else` пропускается.
```

```quiz
? Чем `break` отличается от `continue`?
+ `break` завершает весь цикл, `continue` — только текущую итерацию
- `break` пропускает итерацию, `continue` завершает цикл
- Ничем, это синонимы
> `break` — «хватит, выходим из цикла», `continue` — «этот шаг пропускаем, идём дальше».
```

```exercise
# Наименьший делитель
В переменной `n` лежит целое число, не меньшее 2. Найди его наименьший делитель, больший 1, и запиши в переменную `divisor`. Например, для 15 это 3, а для простого 13 — оно само.
--- starter
n = 15
divisor = 0
--- tests
import re
def run(v):
    ns = {}
    exec(re.sub(r"(?m)^n\s*=.*$", f"n = {v}", _code), ns)
    return ns["divisor"]
for v, e in [(15, 3), (13, 13), (49, 7), (2, 2), (100, 2), (91, 7)]:
    assert run(v) == e, f"Для n = {v} наименьший делитель {e}"
--- solution
n = 15
divisor = n
for d in range(2, n + 1):
    if n % d == 0:
        divisor = d
        break
--- hint
Перебирай `d` от 2 вверх. Как только `n % d == 0` — запомни `d` и сделай `break`. Если брать `range(2, n + 1)`, то для простого числа найдётся оно само.
```

```exercise
# Сумма без пятёрок
В переменной `n` лежит целое число. Найди сумму чисел от `1` до `n` включительно, **пропуская** числа, кратные 5. Используй `continue`. Результат запиши в `total`.
--- starter
n = 12
total = 0
--- tests
import re
def run(v):
    ns = {}
    exec(re.sub(r"(?m)^n\s*=.*$", f"n = {v}", _code), ns)
    return ns["total"]
for v in [4, 5, 12, 20, 100]:
    e = sum(i for i in range(1, v + 1) if i % 5 != 0)
    assert run(v) == e, f"При n = {v} сумма должна быть {e}"
assert "continue" in _code, "Нужно использовать continue"
--- solution
n = 12
total = 0
for i in range(1, n + 1):
    if i % 5 == 0:
        continue
    total += i
--- hint
Внутри цикла: `if i % 5 == 0: continue`, а после этого условия — `total += i`.
```

```exercise
# Простое число
В переменной `n` лежит целое число от 2. Запиши в `is_prime` значение `True`, если число простое (делится только на 1 и на себя), иначе `False`. Используй цикл с `break` и `else`.
--- starter
n = 17
is_prime = None
--- tests
import re
def run(v):
    ns = {}
    exec(re.sub(r"(?m)^n\s*=.*$", f"n = {v}", _code), ns)
    return ns["is_prime"]
primes = {2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 97}
for v in [2, 3, 4, 9, 11, 25, 29, 49, 97, 100]:
    assert run(v) is (v in primes), f"Число {v} {'простое' if v in primes else 'составное'}, is_prime должна быть {v in primes}"
--- solution
n = 17
is_prime = True
for d in range(2, n):
    if n % d == 0:
        is_prime = False
        break
--- hint
Предположи, что число простое: `is_prime = True`. Если найдётся делитель `d` из `range(2, n)`, поставь `False` и сделай `break`.
```

```exercise bug
# Простое или составное
В переменной `n` лежит число от 2. Программа должна напечатать ровно одну строку: `15 составное` или `13 простое`. Сейчас для 15 печатаются две строки, а `простое` появляется ещё до того, как найден делитель. Найди ошибку.
--- starter
n = 15
for d in range(2, n):
    if n % d == 0:
        print(n, "составное")
        break
    else:
        print(n, "простое")
--- tests
import re, io, contextlib
def run(v):
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        exec(re.sub(r"(?m)^n\s*=.*$", f"n = {v}", _code), {})
    return [l.strip() for l in buf.getvalue().strip().split("\n")]
for v, e in [(15, "составное"), (13, "простое"), (2, "простое"), (9, "составное"), (3, "простое"), (97, "простое")]:
    assert run(v) == [f"{v} {e}"], f"Для n = {v} должна быть выведена ровно одна строка «{v} {e}»"
--- solution
n = 15
for d in range(2, n):
    if n % d == 0:
        print(n, "составное")
        break
else:
    print(n, "простое")
--- hint
Блок `else` стоит на уровне `if`, то есть относится к нему. Сдвинь `else` влево так, чтобы он стоял на одной линии с `for`.
```

```exercise
# Когда накопим
Ты откладываешь по `monthly` сумов в месяц на цель `goal`. Каждый месяц сначала сумма на счёте увеличивается на 2% (проценты на накопленное), затем добавляется взнос. Через сколько месяцев на счёте станет не меньше `goal`? Запиши в `months`. Используй `while True` и `break`.
--- starter
goal = 5000
monthly = 1000
months = 0
--- tests
import re
def run(g, m):
    ns = {}
    code = re.sub(r"(?m)^goal\s*=.*$", f"goal = {g}", _code)
    code = re.sub(r"(?m)^monthly\s*=.*$", f"monthly = {m}", code)
    exec(code, ns)
    return ns["months"]
def expected(g, m):
    s, k = 0, 0
    while True:
        s = s * 1.02 + m
        k += 1
        if s >= g:
            return k
for g, m in [(5000, 1000), (1000, 1000), (10000, 500), (300, 100)]:
    assert run(g, m) == expected(g, m), f"Для цели {g} и взноса {m} нужно {expected(g, m)} мес."
--- solution
goal = 5000
monthly = 1000
balance = 0
months = 0
while True:
    balance = balance * 1.02 + monthly
    months += 1
    if balance >= goal:
        break
--- hint
Заведи `balance = 0` и `months = 0`. В цикле: `balance = balance * 1.02 + monthly`, `months += 1`, затем `if balance >= goal: break`.
```
