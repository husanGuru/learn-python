---
title: "Группировки и агрегаты"
xp: 30
minutes: 14
---

«Сколько заработал каждый город?», «Какой средний чек у каждого менеджера?» — такие вопросы начинаются со слов «по каждому». Чтобы ответить, нужно разбить строки на группы, в каждой что-то посчитать и собрать ответы вместе. В pandas это делает `groupby`.

Схема называется **split — apply — combine**: разделить, применить, объединить.

```python
import pandas as pd

sales = pd.DataFrame({
    "city": ["Ташкент", "Самарканд", "Ташкент", "Бухара", "Самарканд", "Ташкент"],
    "product": ["чай", "чай", "кофе", "чай", "кофе", "чай"],
    "amount": [120, 80, 200, 50, 150, 90],
})

print(sales.groupby("city")["amount"].sum())
```

Читается слева направо: сгруппируй по `city`, возьми колонку `amount`, сложи. Результат — `Series`, в индексе которого названия групп (по алфавиту).

Те же три шага можно выполнить руками на обычном Python. Подумай, что окажется в `groups` после цикла:

```predict
rows = [("a", 10), ("b", 4), ("a", 20), ("b", 6), ("a", 30)]
groups = {}
for key, value in rows:
    groups.setdefault(key, []).append(value)
print(groups)
print({k: sum(v) / len(v) for k, v in groups.items()})
--- explain
Цикл — это **split**: значения раскладываются по группам, порядок внутри группы сохраняется. Вторая строка — **apply** и **combine**: для каждой группы считается среднее, и ответы собираются в новый словарь: `a` — `60 / 3 = 20.0`, `b` — `10 / 2 = 5.0`.
```

## Какие бывают агрегаты

Агрегат превращает много значений в одно: `sum`, `mean`, `median`, `min`, `max`, `count`, `nunique` (число разных значений).

```python
import pandas as pd

sales = pd.DataFrame({
    "city": ["Ташкент", "Самарканд", "Ташкент", "Бухара", "Самарканд", "Ташкент"],
    "product": ["чай", "чай", "кофе", "чай", "кофе", "чай"],
    "amount": [120, 80, 200, 50, 150, 90],
})

by_city = sales.groupby("city")
print(by_city["amount"].mean())
print(by_city["product"].nunique())
print(by_city.size())
```

```info
`size()` считает все строки в группе, а `count()` — только непустые значения в колонке. Если в данных есть пропуски, результаты разойдутся.
```

## Несколько агрегатов сразу: agg

Метод `agg` позволяет посчитать всё за один раз. Удобнее всего **именованные агрегаты**: `новое_имя=("колонка", "функция")`.

```python
import pandas as pd

sales = pd.DataFrame({
    "city": ["Ташкент", "Самарканд", "Ташкент", "Бухара", "Самарканд", "Ташкент"],
    "amount": [120, 80, 200, 50, 150, 90],
})

report = sales.groupby("city").agg(
    orders=("amount", "size"),
    total=("amount", "sum"),
    biggest=("amount", "max"),
)
print(report)
print()
print(report.sort_values("total", ascending=False))
```

Результат — обычный `DataFrame`: его можно сортировать и фильтровать, как любой другой.

## Группы в обычные колонки

Названия групп по умолчанию попадают в индекс. Если нужна плоская таблица, добавь `reset_index()` или передай `as_index=False`:

```python
import pandas as pd

sales = pd.DataFrame({
    "city": ["Ташкент", "Самарканд", "Ташкент", "Самарканд"],
    "product": ["чай", "чай", "кофе", "чай"],
    "amount": [120, 80, 200, 40],
})

print(sales.groupby(["city", "product"])["amount"].sum())
print()
print(sales.groupby(["city", "product"], as_index=False)["amount"].sum())
```

Группировать можно по списку колонок: тогда группа — это каждая встретившаяся пара значений.

## transform: результат той же длины

Иногда агрегат нужно не «схлопнуть», а приписать к каждой строке. Например, посчитать долю заказа в выручке своего города. Для этого есть `transform`:

```python
import pandas as pd

sales = pd.DataFrame({
    "city": ["Ташкент", "Самарканд", "Ташкент", "Самарканд"],
    "amount": [120, 80, 280, 20],
})

sales["city_total"] = sales.groupby("city")["amount"].transform("sum")
sales["share"] = sales["amount"] / sales["city_total"]
print(sales)
```

Разницу между `agg` и `transform` тоже видно на простой модели:

```predict
cities = ["Ташкент", "Самарканд", "Ташкент", "Самарканд"]
amounts = [120, 80, 280, 20]
totals = {}
for c, a in zip(cities, amounts):
    totals[c] = totals.get(c, 0) + a
print(len(totals))
print([a / totals[c] for c, a in zip(cities, amounts)])
--- explain
Словарь `totals` — результат агрегата: по одной записи на город, поэтому `2`. А список долей — это `transform`: он такой же длины, как исходные данные, и в каждой строке стоит доля заказа в сумме своего города: `120 / 400`, `80 / 100`, `280 / 400`, `20 / 100`.
```

## Сводная таблица

Когда групп две, часто удобнее разложить одну по строкам, а другую по колонкам. Это делает `pivot_table`:

```python
import pandas as pd

sales = pd.DataFrame({
    "city": ["Ташкент", "Самарканд", "Ташкент", "Ташкент"],
    "product": ["чай", "чай", "кофе", "чай"],
    "amount": [120, 80, 200, 90],
})

table = sales.pivot_table(index="city", columns="product", values="amount",
                          aggfunc="sum", fill_value=0)
print(table)
```

`fill_value=0` ставит ноль там, где сочетания не было, вместо `NaN`.

```tip
Если знаешь SQL: `df.groupby("city")["amount"].sum()` — это `SELECT city, SUM(amount) FROM df GROUP BY city`. А фильтр результата после группировки играет роль `HAVING`.
```

```quiz
? Что вернёт `df.groupby("city")["amount"].sum()`?
- Одно число — общую сумму
+ `Series`: по одной сумме на каждый город
- Исходную таблицу, отсортированную по городам
> Каждая группа превращается в одно значение, а названия групп становятся индексом.
```

```quiz
? В таблице 10 строк и 3 города. Сколько значений вернёт `groupby("city")["amount"].transform("mean")`?
- 3
+ 10
- 1
> `transform` сохраняет длину исходной таблицы: каждая строка получает среднее своей группы.
```

```order
# Группировка вручную
Расставь строки так, чтобы программа посчитала сумму продаж по каждому городу и напечатала словарь `{'Ташкент': 320, 'Самарканд': 80}`.
--- lines
rows = [("Ташкент", 120), ("Самарканд", 80), ("Ташкент", 200)]
totals = {}
for city, amount in rows:
    totals[city] = totals.get(city, 0) + amount
print(totals)
--- explain
Пустой словарь нужно создать до цикла, иначе накапливать будет негде. Внутри цикла каждая сумма добавляется к своему городу, а печатать можно только после того, как цикл прошёл по всем строкам. Это ручной вариант `groupby("city")["amount"].sum()`.
```

```exercise
# Выручка по городам
Напиши функцию `total_by_city(df)`. В таблице есть колонки `city` и `amount`. Верни словарь `город: сумма`.
--- starter
import pandas as pd

def total_by_city(df):
    pass
--- tests
a = pd.DataFrame({"city": ["A", "B", "A"], "amount": [10, 5, 7]})
assert total_by_city(a) == {"A": 17, "B": 5}, "Суммы по городам A и B посчитаны верно"
b = pd.DataFrame({"city": ["X"], "amount": [3]})
assert total_by_city(b) == {"X": 3}, "Работает с одной строкой"
c = pd.DataFrame({"city": ["C", "D", "E", "C", "C"], "amount": [1, 2, 3, 4, 5]})
assert total_by_city(c) == {"C": 10, "D": 2, "E": 3}, "Работает с тремя городами"
--- solution
import pandas as pd

def total_by_city(df):
    return df.groupby("city")["amount"].sum().to_dict()
--- hint
Сгруппируй по `city`, возьми `amount`, сложи и преврати `Series` в словарь методом `to_dict()`.
```

```exercise
# Отчёт по менеджерам
Напиши функцию `manager_report(df)`. Колонки: `manager`, `amount`. Верни `DataFrame`, где в индексе менеджеры, а колонки — `deals` (число сделок), `total` (сумма) и `average` (средний чек). Строки отсортированы по `total` по убыванию.
--- starter
import pandas as pd

def manager_report(df):
    return df
--- tests
a = pd.DataFrame({"manager": ["Али", "Вера", "Али", "Вера", "Вера"], "amount": [100, 200, 300, 300, 100]})
r = manager_report(a)
assert list(r.columns) == ["deals", "total", "average"], "Колонки: deals, total, average"
assert list(r.index) == ["Вера", "Али"], "Сначала менеджер с большей суммой"
assert r["deals"].tolist() == [3, 2], "Число сделок посчитано верно"
assert r["total"].tolist() == [600, 400], "Суммы посчитаны верно"
assert r["average"].tolist() == [200, 200], "Средний чек посчитан верно"
b = pd.DataFrame({"manager": ["Z", "A", "Z"], "amount": [1, 50, 2]})
r2 = manager_report(b)
assert list(r2.index) == ["A", "Z"] and r2["average"].tolist() == [50, 1.5], "Работает на других данных"
--- solution
import pandas as pd

def manager_report(df):
    report = df.groupby("manager").agg(
        deals=("amount", "size"),
        total=("amount", "sum"),
        average=("amount", "mean"),
    )
    return report.sort_values("total", ascending=False)
--- hint
Используй `agg` с именованными агрегатами, затем `sort_values("total", ascending=False)`.
```

```exercise
# Лучший товар в каждой категории
Интернет-магазин хочет знать лидера каждой категории. Колонки: `category`, `product`, `qty`. Один товар может встречаться в нескольких строках. Напиши функцию `best_sellers(df)`: верни словарь `категория: товар`, у которого суммарный `qty` в категории самый большой. Ничьих в данных нет.
--- starter
import pandas as pd

def best_sellers(df):
    return {}
--- tests
a = pd.DataFrame({
    "category": ["напитки", "напитки", "напитки", "еда", "еда"],
    "product": ["чай", "кофе", "чай", "хлеб", "сыр"],
    "qty": [3, 5, 4, 2, 9],
})
assert best_sellers(a) == {"напитки": "чай", "еда": "сыр"}, "Сначала суммируем по товару, потом выбираем лидера"
b = pd.DataFrame({"category": ["x"], "product": ["p"], "qty": [1]})
assert best_sellers(b) == {"x": "p"}, "Одна строка — один лидер"
c = pd.DataFrame({"category": ["a", "a", "a", "b"], "product": ["m", "n", "n", "m"], "qty": [10, 6, 6, 1]})
assert best_sellers(c) == {"a": "n", "b": "m"}, "Одинаковые названия в разных категориях не смешиваются"
--- solution
import pandas as pd

def best_sellers(df):
    totals = df.groupby(["category", "product"], as_index=False)["qty"].sum()
    totals = totals.sort_values("qty", ascending=False)
    leaders = totals.drop_duplicates("category")
    return dict(zip(leaders["category"], leaders["product"]))
--- hint
Два шага: сначала сумма по паре `category` и `product`, затем отсортируй по `qty` по убыванию и оставь первую строку каждой категории (`drop_duplicates("category")`).
```
