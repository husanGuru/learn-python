---
title: "Проект: разведочный анализ"
xp: 40
minutes: 25
---

У тебя есть таблица и вопрос вроде «что у нас происходит с продажами?». Прежде чем строить модели и отчёты, аналитик **знакомится с данными**: смотрит на размер и типы, ищет пропуски и мусор, считает статистики, сравнивает группы и рисует графики. Это называется разведочным анализом — EDA (exploratory data analysis).

В этом проекте мы разберём заказы небольшой кофейни по такому плану:

1. Осмотреться.
2. Почистить.
3. Описать числа.
4. Сравнить группы.
5. Поискать связи и нарисовать.

```flow
Данные | загрузить таблицу: `read_csv` или словарь/список
Осмотр | `shape`, `dtypes`, `isna().sum()`, `describe()`
Очистка | пропуски, дубликаты, выбросы, типы
Анализ | `groupby`, `agg`, `pivot_table`, `corr`
График | `hist`, `scatter`, `bar` и выводы словами
```

## Данные

Обычно данные читают из файла. Здесь мы сгенерируем их кодом и нарочно подпортим, как это бывает в жизни. Фиксированное зерно `seed` делает результат одинаковым при каждом запуске.

```python
import numpy as np
import pandas as pd

rng = np.random.default_rng(42)
n = 200
df = pd.DataFrame({
    "drink": rng.choice(["латте", "капучино", "эспрессо"], n),
    "hour": rng.integers(8, 21, n),
    "items": rng.integers(1, 5, n),
})
price = df["drink"].map({"латте": 250, "капучино": 230, "эспрессо": 150})
df["total"] = (price * df["items"]).astype(float)
df.loc[[3, 17, 40], "total"] = np.nan   # пропуски
df.loc[5, "total"] = 99000              # опечатка кассира

print(df.head())
print("Размер:", df.shape)
```

## Шаг 1. Осмотреться

Первые вопросы: сколько строк, какие типы, где пустоты, нет ли странных чисел.

```python
import numpy as np
import pandas as pd

df = pd.DataFrame({
    "drink": ["латте", "эспрессо", "латте", "капучино", "латте", "эспрессо"],
    "total": [500.0, 150.0, np.nan, 460.0, 99000.0, 300.0],
})
print(df.dtypes)
print()
print("Пропуски:")
print(df.isna().sum())
print()
print(df["total"].describe())
```

Посмотри на `describe()`: максимум во много раз больше медианы (`50%`), а среднее утянуто вверх. Это сигнал проверить выбросы.

## Шаг 2. Почистить

Выброс — значение, резко непохожее на остальные. Популярное правило использует **межквартильный размах** `IQR = Q3 - Q1`: подозрительно всё, что ниже `Q1 - 1.5 * IQR` или выше `Q3 + 1.5 * IQR`.

```python
import numpy as np
import pandas as pd

total = pd.Series([500, 150, 250, 460, 99000, 300, 230, 750], dtype=float)
q1 = total.quantile(0.25)
q3 = total.quantile(0.75)
iqr = q3 - q1
low, high = q1 - 1.5 * iqr, q3 + 1.5 * iqr

print("Границы:", low, high)
print("Выбросы:", total[(total < low) | (total > high)].tolist())
print("Среднее с выбросом:", total.mean())
print("Среднее без него:", round(total[total.between(low, high)].mean(), 1))
print("Медиана:", total.median())
```

Границы правила `1.5 * IQR` — частое место ошибок на единицу. Посчитай вручную, что считается выбросом:

```predict
q1, q3 = 300, 500
iqr = q3 - q1
low, high = q1 - 1.5 * iqr, q3 + 1.5 * iqr
print(low, high)
print([v for v in [150, 500, 800, 1000, 99000] if v < low or v > high])
--- explain
`IQR = 200`, поэтому нижняя граница `300 - 300 = 0.0`, а верхняя `500 + 300 = 800.0`. Значение ровно на границе (`800`) выбросом не считается, потому что сравнение строгое. Выбросами остаются `1000` и `99000`.
```

```warn
Выброс — не всегда ошибка. Заказ на 99 000 может быть опечаткой, а может — корпоративом. Сначала выясни, что это, и только потом удаляй. И всегда записывай, что именно убрал и почему.
```

С пропусками тоже есть выбор: удалить строки (`dropna`) или заполнить (`fillna`), например медианой своей группы:

```python
import numpy as np
import pandas as pd

df = pd.DataFrame({
    "drink": ["латте", "латте", "латте", "эспрессо", "эспрессо"],
    "total": [500, np.nan, 750, 150, np.nan],
})
median_by_drink = df.groupby("drink")["total"].transform("median")
df["total"] = df["total"].fillna(median_by_drink)
print(df)
```

`transform` возвращает столбец той же длины, что и таблица: для каждой строки — медиана её группы.

Ту же идею — заполнить пропуск значением **своей группы**, а не общим — можно проверить вручную:

```predict
rows = [("латте", 500), ("латте", None), ("латте", 750), ("эспрессо", 150), ("эспрессо", None)]
known = {}
for drink, total in rows:
    if total is not None:
        known.setdefault(drink, []).append(total)
means = {d: sum(v) / len(v) for d, v in known.items()}
print([total if total is not None else means[drink] for drink, total in rows])
--- explain
Для латте известны `500` и `750`, их среднее — `625.0`; для эспрессо известно только `150`, поэтому пропуск тоже стал `150.0`. Если бы заполнять общим средним всех напитков, дешёвый эспрессо получил бы завышенную сумму.
```

## Шаг 3–4. Описать и сравнить группы

Теперь данные можно спрашивать. Что приносит больше денег? Когда у нас пик?

```python
import numpy as np
import pandas as pd

rng = np.random.default_rng(42)
n = 200
df = pd.DataFrame({
    "drink": rng.choice(["латте", "капучино", "эспрессо"], n),
    "hour": rng.integers(8, 21, n),
    "items": rng.integers(1, 5, n),
})
df["total"] = df["items"] * df["drink"].map({"латте": 250, "капучино": 230, "эспрессо": 150})

report = (df.groupby("drink")["total"]
            .agg(["count", "sum", "mean"])
            .sort_values("sum", ascending=False))
print(report.round(1))

df["part"] = np.where(df["hour"] < 14, "утро", "вечер")
print()
print(df.pivot_table(index="drink", columns="part", values="total", aggfunc="sum"))
```

## Шаг 5. Связи и графики

**Корреляция** показывает, насколько два числа меняются вместе: от -1 до 1. А график часто говорит больше, чем таблица.

```python
import numpy as np
import pandas as pd
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

rng = np.random.default_rng(42)
n = 200
df = pd.DataFrame({"hour": rng.integers(8, 21, n), "items": rng.integers(1, 5, n)})
df["total"] = df["items"] * 220 + rng.normal(0, 40, n)

print(df.corr().round(2))

fig, axes = plt.subplots(1, 2, figsize=(9, 3.5))
axes[0].hist(df["total"], bins=20)
axes[0].set_title("Суммы заказов")
axes[1].scatter(df["items"], df["total"], alpha=0.4)
axes[1].set_title("Позиции и сумма")
plt.tight_layout()
print("Графиков на листе:", len(fig.axes))
```

Картинку этот редактор не показывает. Чтобы увидеть её на своём компьютере, убери строку `matplotlib.use("Agg")` и добавь в конце `plt.show()`.

Сумма сильно связана с числом позиций и почти не связана с часом.

```tip
Закончи анализ выводами обычными словами: 3–5 предложений «что мы узнали и что проверить дальше». Таблицы без выводов никто не читает.
```

```info
Корреляция не означает причинность. Продажи мороженого и число солнечных ожогов растут вместе, но мороженое не обжигает: обоих «двигает» жара.
```

```quiz
? Среднее по заказам — 900, медиана — 400. О чём это говорит?
- Данные посчитаны с ошибкой: среднее и медиана обязаны совпадать
+ Есть крупные значения, которые тянут среднее вверх
- Половина заказов больше 900
> Медиана устойчива к выбросам, а среднее — нет. Сильный разрыв между ними — повод посмотреть на распределение.
```

```quiz
? Корреляция двух столбцов равна `-0.95`. Что это значит?
- Связи почти нет
+ Сильная обратная связь: когда один растёт, другой обычно убывает
- Первый столбец вызывает уменьшение второго
> Знак показывает направление, модуль — силу. О причине корреляция ничего не говорит.
```

```exercise bug
# Выбросы по квартилям: найди баг
Функция `find_outliers(values, q1, q3)` получает готовые квартили и возвращает значения-выбросы в исходном порядке по правилу `1.5 * IQR`: выброс — строго ниже `q1 - 1.5 * iqr` или строго выше `q3 + 1.5 * iqr`. Сейчас верхняя граница считается неверно, и значения ровно на границе тоже попадают в ответ. Исправь функцию.
--- starter
def find_outliers(values, q1, q3):
    iqr = q3 - q1
    low = q1 - 1.5 * iqr
    high = q3 + 1.5 * q1
    return [v for v in values if v <= low or v >= high]
--- tests
assert find_outliers([150, 500, 800, 1000, 99000], 300, 500) == [1000, 99000], "Граница 800 — не выброс, 1000 и 99000 — выбросы"
assert find_outliers([-20, 0, 5, 10, 15, 30], 5, 15) == [-20], "30 ровно на верхней границе, 0 внутри"
assert find_outliers([-10, 5, 10], 5, 15) == [], "-10 ровно на нижней границе"
assert find_outliers([], 1, 2) == [], "Пустой список"
--- solution
def find_outliers(values, q1, q3):
    iqr = q3 - q1
    low = q1 - 1.5 * iqr
    high = q3 + 1.5 * iqr
    return [v for v in values if v < low or v > high]
--- hint
Верхняя граница — это `q3` плюс полтора `iqr`, а не `q1`. И сравнения должны быть строгими.
```

```exercise
# Паспорт таблицы
Напиши функцию `overview(df)`, которая возвращает словарь с тремя ключами: `"rows"` — число строк, `"missing"` — словарь «столбец → число пропусков» только для столбцов, где пропуски есть, и `"duplicates"` — число полностью повторяющихся строк (первое вхождение не считается).
--- starter
import pandas as pd

def overview(df):
    pass
--- tests
import numpy as np
a = pd.DataFrame({"x": [1, 1, 2, np.nan], "y": ["a", "a", None, "b"], "z": [1, 1, 1, 1]})
r = overview(a)
assert r["rows"] == 4, "rows — число строк"
assert r["missing"] == {"x": 1, "y": 1}, "missing содержит только столбцы с пропусками"
assert r["duplicates"] == 1, "Одна строка повторяет предыдущую"
b = pd.DataFrame({"q": [5, 6, 7]})
assert overview(b) == {"rows": 3, "missing": {}, "duplicates": 0}, "Чистая таблица: пустой словарь пропусков и 0 дублей"
c = pd.DataFrame({"q": [np.nan, np.nan, np.nan]})
assert overview(c) == {"rows": 3, "missing": {"q": 3}, "duplicates": 2}, "Три одинаковые пустые строки: 3 пропуска и 2 дубля"
--- solution
import pandas as pd

def overview(df):
    missing = {col: int(count) for col, count in df.isna().sum().items() if count > 0}
    return {
        "rows": len(df),
        "missing": missing,
        "duplicates": int(df.duplicated().sum()),
    }
--- hint
`df.isna().sum()` даёт Series с пропусками по столбцам, пройди по её `.items()`. Для повторов есть `df.duplicated()`.
```

```exercise
# Ловец выбросов
Напиши функцию `outliers(values)`: принимает список чисел и возвращает список выбросов по правилу `1.5 * IQR` в исходном порядке. Квартили считай через `pd.Series(values).quantile(...)`. Значения ровно на границе выбросами не считаются.
--- starter
import pandas as pd

def outliers(values):
    return []
--- tests
assert outliers([10, 12, 11, 13, 12, 100]) == [100], "100 — выброс"
assert outliers([-50, 20, 21, 22, 23, 24, 90]) == [-50, 90], "Выбросы бывают с обеих сторон, порядок исходный"
assert outliers([90, 20, 21, 22, 23, 24, -50]) == [90, -50], "Порядок как в исходном списке"
assert outliers([1, 2, 3, 4, 5]) == [], "Ровный ряд — без выбросов"
assert outliers([7, 7, 7, 7]) == [], "Одинаковые значения — без выбросов"
assert outliers([0, 1, 2, 3, 6]) == [], "Значение ровно на границе (6) — не выброс"
assert outliers([0, 1, 2, 3, 7]) == [7], "7 уже за границей 6"
--- solution
import pandas as pd

def outliers(values):
    s = pd.Series(values)
    q1, q3 = s.quantile(0.25), s.quantile(0.75)
    iqr = q3 - q1
    return s[(s < q1 - 1.5 * iqr) | (s > q3 + 1.5 * iqr)].tolist()
--- hint
Найди `q1`, `q3` и `iqr`, затем отфильтруй Series маской с `|` и преврати результат в список через `.tolist()`.
```

```exercise
# Отчёт по кофейне
Дана таблица заказов со столбцами `drink` и `total`. Напиши функцию `sales_report(df)`:

1. Отбрось строки, где `total` пустой или не больше нуля.
2. Сгруппируй по `drink`.
3. Верни DataFrame с индексом `drink` и столбцами `orders` (число заказов), `revenue` (сумма) и `share` (доля напитка в общей выручке в процентах, округлённая до 1 знака).
4. Отсортируй по `revenue` по убыванию.

Исходную таблицу не меняй.
--- starter
import pandas as pd

def sales_report(df):
    return df
--- tests
import numpy as np
src = pd.DataFrame({
    "drink": ["чай", "латте", "латте", "чай", "раф", "латте"],
    "total": [100.0, 300.0, 200.0, np.nan, 400.0, -300.0],
})
before = src.copy()
r = sales_report(src)
assert list(r.columns) == ["orders", "revenue", "share"], "Столбцы: orders, revenue, share"
assert list(r.index) == ["латте", "раф", "чай"], "Сортировка по выручке по убыванию"
assert r["orders"].tolist() == [2, 1, 1], "Пустые и отрицательные суммы не считаются"
assert r["revenue"].tolist() == [500, 400, 100], "Выручка по напиткам"
assert r["share"].tolist() == [50.0, 40.0, 10.0], "Доли в процентах"
assert src.equals(before), "Исходная таблица не изменилась"
r2 = sales_report(pd.DataFrame({"drink": ["a", "b", "b"], "total": [1, 1, 1]}))
assert list(r2.index) == ["b", "a"], "На других данных порядок тоже по выручке"
assert r2["share"].tolist() == [66.7, 33.3], "Доли округляются до 1 знака"
--- solution
import pandas as pd

def sales_report(df):
    clean = df[df["total"] > 0]
    report = clean.groupby("drink")["total"].agg(orders="count", revenue="sum")
    report["share"] = (report["revenue"] / report["revenue"].sum() * 100).round(1)
    return report.sort_values("revenue", ascending=False)
--- hint
Условие `df["total"] > 0` само отсеивает и пропуски. Именованная агрегация: `.agg(orders="count", revenue="sum")`.
```

```exercise
# Что сильнее всего влияет
Напиши функцию `strongest_factor(df, target)`: среди остальных **числовых** столбцов найди тот, у которого самая сильная корреляция с `target` по модулю. Верни кортеж `(имя_столбца, корреляция_с_её_знаком)`, корреляцию округли до 2 знаков. Нечисловые столбцы игнорируй.
--- starter
import pandas as pd

def strongest_factor(df, target):
    pass
--- tests
a = pd.DataFrame({"sales": [1, 2, 3, 4, 5], "ads": [2, 4, 6, 8, 10], "noise": [5, 1, 4, 2, 3], "city": list("abcde")})
assert strongest_factor(a, "sales") == ("ads", 1.0), "ads идеально связан с sales"
b = pd.DataFrame({"temp": [30, 25, 20, 15, 10], "tea": [10, 20, 30, 40, 50], "x": [1, 3, 2, 5, 4]})
assert strongest_factor(b, "tea") == ("temp", -1.0), "Отрицательная связь тоже может быть самой сильной"
c = pd.DataFrame({"u": [1, 2, 3, 4], "y": [1, 3, 2, 4], "name": ["q", "w", "e", "r"]})
assert strongest_factor(c, "y") == ("u", 0.8), "Корреляция округлена до 2 знаков"
--- solution
import pandas as pd

def strongest_factor(df, target):
    corr = df.select_dtypes("number").corr()[target].drop(target)
    name = corr.abs().idxmax()
    return name, round(float(corr[name]), 2)
--- hint
`df.select_dtypes("number")` оставит числа. Из матрицы `.corr()` возьми столбец `target`, убери его самого через `drop`, а максимум ищи по `.abs()`.
```
