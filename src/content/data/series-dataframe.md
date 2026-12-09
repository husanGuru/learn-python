---
title: "Series и DataFrame"
xp: 30
minutes: 15
---

**pandas** — библиотека для работы с таблицами: тем, что лежит в Excel, CSV-файлах и базах данных. Внутри у неё массивы NumPy, но сверху добавлены **названия** строк и столбцов, и в разных столбцах могут быть разные типы.

Основных структур две:

- `Series` — один столбец с подписями;
- `DataFrame` — таблица, то есть набор столбцов с общими подписями строк.

## Series

```python
import pandas as pd

prices = pd.Series([120, 80, 200], index=["латте", "чай", "раф"])

print(prices)
print(prices["чай"])
print(prices * 2)
print(prices.sum(), prices.max(), prices.idxmax())
```

Слева — **индекс** (подписи), справа — значения. Series похож сразу на словарь (достаём по ключу) и на массив NumPy (считаем всё разом). Метод `idxmax()` возвращает подпись максимального значения.

Если индекс не задать, будут номера `0, 1, 2, ...`. Ещё Series удобно создавать из словаря: ключи станут индексом.

При действиях с двумя Series pandas сопоставляет значения **по подписям**, а не по порядку:

```python
import pandas as pd

price = pd.Series({"чай": 80, "латте": 120, "раф": 200})
sold = pd.Series({"латте": 3, "чай": 10})

print(price * sold)
```

Для «раф» пары не нашлось, и получилось `NaN` — «нет значения». Что с такими дырами делать, разберём в уроке про чистку.

Разницу между «по подписям» и «по порядку» легко показать на словарях и списках:

```predict
a = {"a": 1, "b": 2}
b = {"b": 10, "a": 20}
print({k: a[k] + b[k] for k in a})
print([x + y for x, y in zip(a.values(), b.values())])
--- explain
В первой строке значения складываются по ключу: `a` — это `1 + 20 = 21`, `b` — это `2 + 10 = 12`. Во второй — по порядку: `1 + 10` и `2 + 20`. Series ведёт себя как первый вариант, а не как второй.
```

## DataFrame

Проще всего собрать таблицу из словаря, где ключ — название столбца, а значение — список:

```python
import pandas as pd

df = pd.DataFrame({
    "name": ["Аня", "Борис", "Вика"],
    "age": [25, 31, 22],
    "salary": [90000, 120000, 75000],
})

print(df)
print(df.shape)          # (строки, столбцы)
print(list(df.columns))
print(df.dtypes)
```

Текст хранится в типе `str`, целые числа — в `int64`.

Второй частый способ — список словарей, по одному на строку. Так обычно приходят данные из API:

```python
import pandas as pd

rows = [
    {"city": "Ташкент", "temp": 31},
    {"city": "Самарканд", "temp": 28},
]
df = pd.DataFrame(rows)
print(df)
print(len(df))
```

## Столбцы

Столбец достают по имени в квадратных скобках, и это обычный `Series`. Список имён в скобках даёт таблицу из нескольких столбцов:

```python
import pandas as pd

df = pd.DataFrame({"item": ["ручка", "тетрадь"], "price": [5, 12], "qty": [10, 3]})

print(df["price"])
print(df["price"].mean())
print(df[["item", "qty"]])
```

Новый столбец создаётся присваиванием. Вычисления идут построчно и без циклов:

```python
import pandas as pd

df = pd.DataFrame({"item": ["ручка", "тетрадь"], "price": [5, 12], "qty": [10, 3]})
df["total"] = df["price"] * df["qty"]
print(df)
print("Всего:", df["total"].sum())
```

```warn
Записи `df["a", "b"]` не существует: pandas будет искать столбец с именем-кортежем и упадёт с `KeyError`. Для нескольких столбцов нужны двойные скобки: `df[["a", "b"]]`.
```

## Осмотр и сортировка

Настоящие таблицы большие, поэтому сначала на них смотрят одним глазком:

```python
import pandas as pd

df = pd.DataFrame({"n": range(1, 101), "square": [i * i for i in range(1, 101)]})

print(df.head(3))      # первые строки
print(df.tail(2))      # последние
print(df.describe())   # сводка по числовым столбцам
print(df.sort_values("square", ascending=False).head(3))
```

`sort_values` не меняет исходную таблицу, а возвращает новую. Так ведут себя почти все методы pandas.

```predict
students = [("Аня", 25), ("Борис", 31), ("Вика", 22)]
ordered = sorted(students, key=lambda s: s[1], reverse=True)
print(students[0][0])
print([name for name, age in ordered[:2]])
--- explain
`sorted` вернул новый список, а `students` остался в прежнем порядке — поэтому первым там по-прежнему `Аня`. В отсортированном по возрасту по убыванию списке впереди `Борис` (31) и `Аня` (25). То же самое делает `sort_values` с `head(2)`.
```

```tip
Получив незнакомые данные, начни с `df.head()`, `df.shape` и `df.dtypes`. Часто сразу видно, что число приехало текстом.
```

```quiz
? Что вернёт `df["price"]` для обычной таблицы?
- `DataFrame` с одним столбцом
+ `Series`
- Список Python
> Одно имя в скобках даёт `Series`. А вот `df[["price"]]` вернёт таблицу из одного столбца.
```

```quiz
? Сложили `pd.Series({"a": 1, "b": 2})` и `pd.Series({"b": 10, "a": 20})`. Чему равно значение с подписью `"a"`?
- `11`
+ `21`
- `NaN`
> Значения сопоставляются по подписям: `a` — это `1 + 20`.
```

```quiz
? Что произойдёт с `df` после строки `df.sort_values("age")`?
+ Ничего: вернётся новая таблица, а `df` останется прежней
- `df` отсортируется на месте
- Будет ошибка
> Чтобы сохранить результат, присвой его: `df = df.sort_values("age")`.
```

```order
# Самая дорогая позиция
Расставь строки так, чтобы программа посчитала `total` для каждой строки-словаря, нашла позицию с наибольшим `total` и напечатала её название и сумму.
--- lines
rows = [{"name": "ручка", "price": 5, "qty": 10}, {"name": "тетрадь", "price": 12, "qty": 3}]
for row in rows:
    row["total"] = row["price"] * row["qty"]
best = max(rows, key=lambda r: r["total"])
print(best["name"], best["total"])
--- explain
Сначала данные, потом цикл, который добавляет `total` в каждую строку. Искать максимум можно только после того, как все `total` посчитаны. В pandas то же самое: `df["total"] = ...`, затем `idxmax()`.
```

```exercise
# Прайс-лист
Напиши `price_series(menu)`: получает словарь `{название: цена}` и возвращает `Series` с ценами, увеличенными на 10 и отсортированными по возрастанию (метод `sort_values()`).
--- starter
import pandas as pd

def price_series(menu):
    return pd.Series(menu)
--- tests
import pandas as pd

r = price_series({"латте": 120, "чай": 80, "раф": 200})
assert isinstance(r, pd.Series), "Возвращается Series"
assert list(r.index) == ["чай", "латте", "раф"], "Порядок — по возрастанию цены"
assert r.tolist() == [90, 130, 210], "Каждая цена выросла на 10"
r = price_series({"б": 5, "а": 1})
assert r.to_dict() == {"а": 11, "б": 15} and list(r.index) == ["а", "б"], "Другое меню"
--- solution
import pandas as pd

def price_series(menu):
    return (pd.Series(menu) + 10).sort_values()
--- hint
Сначала `pd.Series(menu) + 10`, потом `sort_values()`.
```

```exercise
# Стоимость заказа
Напиши `order_table(items)`: получает список словарей с ключами `name`, `price`, `qty` и возвращает `DataFrame` с теми же столбцами и ещё одним, `total` (цена умножить на количество).
--- starter
import pandas as pd

def order_table(items):
    return pd.DataFrame(items)
--- tests
r = order_table([{"name": "ручка", "price": 5, "qty": 10}, {"name": "тетрадь", "price": 12, "qty": 3}])
assert list(r.columns) == ["name", "price", "qty", "total"], "Столбцы: name, price, qty, total"
assert r["total"].tolist() == [50, 36], "total = price * qty"
assert r["name"].tolist() == ["ручка", "тетрадь"], "Порядок строк сохраняется"
assert order_table([{"name": "x", "price": 7, "qty": 0}])["total"].tolist() == [0], "Количество 0"
--- solution
import pandas as pd

def order_table(items):
    df = pd.DataFrame(items)
    df["total"] = df["price"] * df["qty"]
    return df
--- hint
Создай таблицу из списка и добавь столбец присваиванием `df["total"] = ...`.
```

```exercise
# Рейтинг учеников
Напиши `top_students(scores, n)`: `scores` — словарь вида `{"name": [...], "math": [...], "code": [...]}`. Верни **список имён** `n` лучших по сумме баллов за два предмета, от лучшего к худшему. Одинаковых сумм не будет.
--- starter
import pandas as pd

def top_students(scores, n):
    df = pd.DataFrame(scores)
    return df["name"].tolist()
--- tests
data = {"name": ["Аня", "Борис", "Вика"], "math": [90, 70, 80], "code": [60, 95, 99]}
assert top_students(data, 2) == ["Вика", "Борис"], "Вика 179, Борис 165"
assert top_students(data, 1) == ["Вика"], "Один лучший"
assert top_students(data, 10) == ["Вика", "Борис", "Аня"], "n больше числа учеников — все"
assert top_students({"name": ["Z", "Y"], "math": [1, 5], "code": [1, 5]}, 2) == ["Y", "Z"], "Другие данные"
--- solution
import pandas as pd

def top_students(scores, n):
    df = pd.DataFrame(scores)
    df["sum"] = df["math"] + df["code"]
    return df.sort_values("sum", ascending=False).head(n)["name"].tolist()
--- hint
Добавь столбец с суммой, отсортируй по нему с `ascending=False`, возьми `head(n)` и из результата — столбец `name`.
```
