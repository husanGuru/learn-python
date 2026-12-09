---
title: "Векторные операции и broadcasting"
xp: 30
minutes: 15
---

В прошлом уроке массив умножался на число сразу весь. Это называется **векторизацией**: ты описываешь действие над массивом целиком, а цикл по элементам NumPy выполняет сам, внутри быстрого кода на C.

```python
import numpy as np

price = np.array([100, 250, 40])
qty = np.array([2, 1, 5])

print(price * qty)          # поэлементно
print(price - 10)
print((price * qty).sum())  # стоимость всей корзины
print(price > 90)           # сравнения тоже поэлементные
```

## Функции над массивами

Модуль `math` умеет работать только с одним числом. У NumPy есть свои версии функций, которые принимают массив целиком:

```python
import numpy as np

a = np.array([1, 4, 9, 16])

print(np.sqrt(a))
print(np.abs(np.array([-3, 5, -1])))
print(np.round(a / 3, 2))
print(np.maximum(a, 5))  # каждый элемент или 5, что больше
print(np.clip(a, 3, 10)) # прижать значения к отрезку [3, 10]
```

Не путай `np.maximum(a, 5)` (сравнивает поэлементно) и `a.max()` (ищет один максимум).

## Условие без if: np.where

Обычный `if` не понимает массив из многих `True` и `False`. Вместо него есть `np.where(условие, если_да, если_нет)`:

```python
import numpy as np

scores = np.array([91, 45, 70, 30])

print(np.where(scores >= 60, "зачёт", "незачёт"))
print(np.where(scores < 50, scores + 10, scores))
```

```python error
import numpy as np

scores = np.array([91, 45])
if scores > 60:
    print("зачёт")
```

NumPy не знает, что здесь значит «истина»: все элементы или хотя бы один? Если нужен один ответ, напиши это явно: `(scores > 60).all()` или `(scores > 60).any()`.

## Broadcasting

Что происходит в `price - 10`? Число как бы «растягивается» до формы массива. Это правило называется **broadcasting** (транслирование), и оно работает не только с числами:

```python
import numpy as np

table = np.array([[1, 2, 3],
                  [4, 5, 6]])
row = np.array([10, 20, 30])
col = np.array([[100], [200]])

print(table + row)  # row прибавлена к каждой строке
print(table + col)  # col прибавлен к каждому столбцу
```

Правило такое. Формы сравнивают **с конца**. Пара размеров совместима, если они равны или один из них равен 1. Недостающие измерения слева считаются единицами.

| Формы | Результат |
|---|---|
| `(2, 3)` и `(3,)` | `(2, 3)` |
| `(2, 3)` и `(2, 1)` | `(2, 3)` |
| `(3, 1)` и `(4,)` | `(3, 4)` |
| `(2, 3)` и `(2,)` | ошибка |

```python error
import numpy as np

table = np.ones((2, 3))
print(table + np.array([1, 2]))  # 3 и 2 не совпадают
```

Чтобы превратить обычный массив в столбец, используют `reshape(-1, 1)`. Столбец вместе со строкой дают целую таблицу:

```python
import numpy as np

a = np.arange(1, 6)
print(a.reshape(-1, 1) * a)  # таблица умножения 5 на 5
```

```tip
Когда считаешь итог по строкам и хочешь сразу поделить на него таблицу, добавь `keepdims=True`: `m.sum(axis=1, keepdims=True)` вернёт столбец формы `(строки, 1)`, и broadcasting сработает как надо.
```

```quiz
? Что даст `np.array([1, 2, 3]) * np.array([2, 2, 2])`?
+ `[2 4 6]`
- `12`
- `[1 2 3 1 2 3]`
> Операция `*` для массивов поэлементная. Сумму произведений дал бы `.sum()` от результата.
```

```quiz
? Какая форма получится при сложении массивов форм `(4, 1)` и `(3,)`?
- `(4, 3, 1)`
+ `(4, 3)`
- Будет ошибка
> Форма `(3,)` читается как `(1, 3)`. В каждой паре есть единица, поэтому обе стороны растягиваются.
```

```exercise
# Цены со скидкой
Напиши `discounted(prices, percent)`: получает список цен и скидку в процентах, возвращает **массив** новых цен, округлённых до двух знаков. Без циклов.
--- starter
import numpy as np

def discounted(prices, percent):
    return np.array(prices)
--- tests
import numpy as np

r = discounted([100, 250, 40], 10)
assert isinstance(r, np.ndarray), "Возвращается массив NumPy"
assert r.tolist() == [90.0, 225.0, 36.0], "Скидка 10%"
assert discounted([99.99], 15).tolist() == [84.99], "Округляем до двух знаков"
assert discounted([10, 20], 0).tolist() == [10, 20], "Скидка 0% ничего не меняет"
assert discounted([10, 20], 100).tolist() == [0, 0], "Скидка 100%"
assert "for " not in _code and "while " not in _code, "Без циклов"
--- solution
import numpy as np

def discounted(prices, percent):
    return np.round(np.array(prices) * (100 - percent) / 100, 2)
--- hint
Умножь весь массив на `(100 - percent) / 100` и оберни в `np.round(..., 2)`.
```

```exercise
# Стоимость доставки
Напиши `delivery(totals)`: для каждой суммы заказа доставка бесплатна (`0`), если сумма от 1000 включительно, иначе стоит `150`. Верни массив сумм **с учётом доставки**.
--- starter
import numpy as np

def delivery(totals):
    return np.array(totals) + 150
--- tests
assert delivery([500, 1500, 999]).tolist() == [650, 1500, 1149], "500 и 999 платные, 1500 бесплатно"
assert delivery([1000]).tolist() == [1000], "Ровно 1000 — бесплатно"
assert delivery([0, 2000]).tolist() == [150, 2000], "Нулевой заказ тоже платный"
assert "for " not in _code and "while " not in _code, "Без циклов"
--- solution
import numpy as np

def delivery(totals):
    arr = np.array(totals)
    return np.where(arr >= 1000, arr, arr + 150)
--- hint
`np.where(условие, сумма, сумма + 150)`.
```

```exercise
# Чек по филиалам
Есть двумерный список `qty`: строки — филиалы, столбцы — товары (сколько штук продано), и список `prices` с ценой каждого товара. Напиши `revenue(qty, prices)`, которая возвращает **список** выручки по каждому филиалу. Без циклов.
--- starter
import numpy as np

def revenue(qty, prices):
    return []
--- tests
assert revenue([[1, 2], [3, 0]], [100, 50]) == [200, 300], "Два филиала, два товара"
assert revenue([[2, 0, 1]], [10, 20, 30]) == [50], "Один филиал"
assert revenue([[1], [2], [3]], [7]) == [7, 14, 21], "Один товар"
assert revenue([[0, 0]], [5, 5]) == [0], "Ничего не продали"
assert "for " not in _code and "while " not in _code, "Без циклов"
--- solution
import numpy as np

def revenue(qty, prices):
    return (np.array(qty) * np.array(prices)).sum(axis=1).tolist()
--- hint
Умножение таблицы на строку цен сработает через broadcasting. Потом сложи по строкам (`axis=1`) и вызови `tolist()`.
```

```exercise
# Доли в процентах
Напиши `shares(table)`: получает двумерный список положительных расходов (строки — люди, столбцы — категории) и возвращает **массив** той же формы, где каждое число — процент от суммы **своей строки**, округлённый до одного знака.
--- starter
import numpy as np

def shares(table):
    data = np.array(table)
    return data
--- tests
assert shares([[1, 3], [5, 5]]).tolist() == [[25.0, 75.0], [50.0, 50.0]], "Проценты внутри каждой строки"
assert shares([[2, 2, 4]]).tolist() == [[25.0, 25.0, 50.0]], "Одна строка"
assert shares([[1, 2], [7, 7], [9, 1]]).tolist() == [[33.3, 66.7], [50.0, 50.0], [90.0, 10.0]], "Три строки, два столбца"
assert shares([[8], [3]]).tolist() == [[100.0], [100.0]], "Одна категория — всегда 100%"
--- solution
import numpy as np

def shares(table):
    data = np.array(table)
    return np.round(data / data.sum(axis=1, keepdims=True) * 100, 1)
--- hint
Посчитай суммы строк с `keepdims=True`, чтобы получился столбец, и раздели на него всю таблицу.
```
