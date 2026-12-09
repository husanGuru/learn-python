---
title: Шпаргалка по анализу данных
---

## NumPy: массивы

```python
import numpy as np

a = np.arange(1, 7).reshape(2, 3)
print(a.shape, a.dtype, a.ndim, a.size)
print(a[:, 0], a[-1], a[0, 1])
print(a.sum(axis=0), a.sum(axis=1))
```

- Массив хранит значения одного типа: `shape` — форма, `dtype` — тип, `ndim` — число измерений.
- `reshape(2, -1)`: `-1` NumPy вычислит сам. `np.zeros`, `np.ones`, `np.arange` (шаг), `np.linspace` (число точек).
- Срез — это **вид** на те же данные, а не копия. Независимую копию даёт `.copy()`.
- `axis=0` — результат на каждый столбец, `axis=1` — на каждую строку.

## NumPy: векторные операции и broadcasting

```python
import numpy as np

price = np.array([100, 250, 40])
qty = np.array([2, 1, 5])
print(price * qty, (price * qty).sum())
print(np.where(price > 90, "дорого", "дёшево"))

table = np.array([[1, 2, 3], [4, 5, 6]])
print(table + np.array([10, 20, 30]))
print(table / table.sum(axis=1, keepdims=True))
```

- Операции над массивами поэлементные и без циклов: `+`, `*`, `>`, `np.sqrt`, `np.round`, `np.clip`.
- `np.where(условие, да, нет)` заменяет `if` для массива. Для одного ответа: `.all()` или `.any()`.
- Broadcasting: формы сравнивают с конца, размеры должны быть равны или один из них равен 1.
- `keepdims=True` оставляет ось как размер 1, и результат можно сразу применять к таблице.

## pandas: Series и DataFrame

```python
import pandas as pd

df = pd.DataFrame({"name": ["Аня", "Борис", "Вика"], "price": [5, 12, 7], "qty": [10, 3, 4]})
df["total"] = df["price"] * df["qty"]
print(df)
print(df.shape, list(df.columns))
print(df.sort_values("total", ascending=False).head(2))
print(df.describe())
```

- `Series` — столбец с подписями, `DataFrame` — таблица. Одна пара скобок `df["a"]` даёт Series, две `df[["a", "b"]]` — таблицу.
- При действиях над Series значения сопоставляются по **подписям**, а не по порядку; для отсутствующих пар получается `NaN`.
- Первый взгляд на данные: `head()`, `shape`, `dtypes`, `describe()`.
- Большинство методов (`sort_values`, `dropna`) возвращают новый объект. Результат нужно присвоить.

## pandas: выборка и фильтрация

```python
import pandas as pd

df = pd.DataFrame({
    "name": ["Аня", "Борис", "Вика", "Гриша"],
    "city": ["Ташкент", "Бухара", "Ташкент", "Самарканд"],
    "age": [25, 31, 19, 44],
})
print(df.loc[0, "name"], df.iloc[-1, 2])
print(df[(df["city"] == "Ташкент") & (df["age"] >= 21)])
print(df.loc[df["age"] > 24, "name"].tolist())
df.loc[df["age"] > 40, "city"] = "Другой"
print(df["city"].tolist())
```

- `loc` работает по подписям (правая граница среза **включается**), `iloc` — по позициям (не включается).
- Несколько условий: `&`, `|`, `~` и **скобки** вокруг каждого условия. Слова `and` и `or` здесь не работают.
- Удобные проверки: `isin([...])`, `between(a, b)`, `str.contains("текст")`.
- Менять значения нужно одним `loc[строки, столбец] = ...`, а не цепочкой `df[...][...]`.

## pandas: чистка данных

```python
import pandas as pd

df = pd.DataFrame({
    "city": [" ташкент", "ТАШКЕНТ ", "Бухара", None],
    "price": ["100", "250", "нет", "70"],
})
df["city"] = df["city"].str.strip().str.title()
df["price"] = pd.to_numeric(df["price"], errors="coerce")
print(df.isna().sum())
df["price"] = df["price"].fillna(df["price"].median())
print(df.dropna(subset=["city"]).drop_duplicates())
```

- Пропуски ищут через `isna()` и `isna().sum()`. Сравнение `== NaN` не работает.
- `dropna()` убирает строки, `fillna(...)` заполняет: медианой — для данных с выбросами, нулём — осторожно, он искажает среднее.
- Сначала выровняй текст (`str.strip()`, `str.lower()`) и типы, и только потом ищи дубликаты.
- `pd.to_numeric(..., errors="coerce")` превращает мусор в `NaN`, а `astype(int)` на мусоре падает.

## pandas: группировки и объединение

```python
import pandas as pd

sales = pd.DataFrame({
    "city": ["Ташкент", "Самарканд", "Ташкент", "Самарканд"],
    "amount": [120, 80, 280, 20],
})
report = sales.groupby("city").agg(orders=("amount", "size"), total=("amount", "sum"))
print(report)
sales["share"] = sales["amount"] / sales.groupby("city")["amount"].transform("sum")
print(sales)

clients = pd.DataFrame({"city": ["Ташкент", "Бухара"], "region": ["Т", "Б"]})
print(sales.merge(clients, on="city", how="left"))
```

- `groupby` = разделить, применить, объединить. `agg(имя=("колонка", "функция"))` считает несколько агрегатов сразу.
- `transform` возвращает столбец той же длины, что и таблица (например, доля в группе), `agg` — одну строку на группу.
- `merge(how=...)`: `inner` — только пары, `left` — все слева, `outer` — все. Пары без ключа дают `NaN`.
- Повторы ключа справа размножают строки: проверяй их число или используй `validate="many_to_one"`.
- `pd.concat([a, b], ignore_index=True)` ставит таблицы друг под друга.

## matplotlib: графики

```python
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

fig, (left, right) = plt.subplots(1, 2, figsize=(8, 3))
left.plot([1, 2, 3], [10, 14, 12], label="продажи")
left.set_title("Линия")
left.set_xlabel("Месяц")
left.legend()
right.bar(["чай", "кофе"], [40, 25])
right.set_title("Столбцы")
print(len(fig.axes), len(left.lines), len(right.patches))
```

- `Figure` — весь лист, `Axes` — один график. Создаются вместе: `fig, ax = plt.subplots()`.
- Линия `plot` — изменение во времени, `bar` — сравнение категорий, `hist` — распределение, `scatter` — связь двух величин.
- Всегда подписывай оси и задавай заголовок; для нескольких линий нужна легенда.
- На своём компьютере график показывает `plt.show()`, сохраняет `fig.savefig("имя.png")`. Ось столбцов начинай с нуля.

## Описательная статистика

```python
import pandas as pd

s = pd.Series([4, 5, 5, 6, 7, 8, 60])
print(s.mean().round(2), s.median(), s.mode().tolist())
q1, q3 = s.quantile(0.25), s.quantile(0.75)
iqr = q3 - q1
print(s[(s < q1 - 1.5 * iqr) | (s > q3 + 1.5 * iqr)].tolist())
print(round(s.std(), 2))
```

- Среднее чувствительно к выбросам, медиана устойчива. Если они сильно расходятся, распределение перекошено.
- `std` — разброс в тех же единицах, что и данные. Pandas делит на `n - 1` (`ddof=1`), `np.std` по умолчанию на `n`.
- Выброс по правилу IQR: ниже `Q1 - 1.5 * IQR` или выше `Q3 + 1.5 * IQR`. Это повод разобраться, а не удалять автоматически.
- `df.corr()` даёт коэффициент от -1 до 1. Корреляция не означает причинность.

## План разведочного анализа (EDA)

```python
import pandas as pd

df = pd.DataFrame({"drink": ["латте", "чай", "латте", "чай"], "total": [250, 80, None, 90]})
print(df.shape)
print(df.dtypes)
print(df.isna().sum())
print(df.groupby("drink")["total"].agg(["count", "mean"]))
```

- Порядок: осмотреться, почистить, описать числа, сравнить группы, поискать связи и нарисовать.
- Каждое удаление и заполнение записывай: что убрал и почему.
- Закончи анализ выводами обычными словами: что узнали и что проверить дальше.
