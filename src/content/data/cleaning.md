---
title: "Чистка данных"
xp: 30
minutes: 16
---

Настоящие данные почти всегда грязные: пустые ячейки, повторы, лишние пробелы, числа в виде текста. Если считать по такой таблице, результат будет неверным — часто без всякой ошибки. Поэтому анализ начинают с чистки.

## Найти пропуски

Отсутствующее значение pandas показывает как `NaN`. Проверяют его методом `isna()`:

```python
import pandas as pd

df = pd.DataFrame({
    "name": ["Аня", "Борис", None, "Гриша"],
    "age": [25, None, 19, 44],
})

print(df)
print(df.isna())
print(df.isna().sum())  # сколько пропусков в каждом столбце
```

Обрати внимание: столбец `age` стал дробным (`float64`), потому что `NaN` — это дробное значение.

```warn
Сравнивать с `NaN` через `==` бесполезно: `NaN` не равен даже самому себе. Всегда используй `isna()` или `notna()`.
```

## Удалить или заполнить

```python
import pandas as pd

df = pd.DataFrame({
    "name": ["Аня", "Борис", None, "Гриша"],
    "age": [25, None, 19, 44],
})

print(df.dropna())                  # убрать строки с любым пропуском
print(df.dropna(subset=["name"]))   # только если пуст name
print(df["age"].fillna(0))
print(df["age"].fillna(df["age"].median()))
```

Что выбрать, зависит от смысла. Строку без имени клиента можно выбросить. Пустой возраст часто заменяют медианой (серединным значением): она не искажается редкими очень большими числами. А замена на `0` испортит средний возраст.

Проверь на обычных списках: чем отличается среднее по известным значениям от среднего после замены на `0`?

```predict
ages = [20, None, 40, None, 30]
known = [a for a in ages if a is not None]
print(sum(known) / len(known))
filled = [a if a is not None else 0 for a in ages]
print(sum(filled) / len(filled))
--- explain
Среднее по трём известным значениям — `90 / 3 = 30.0`. Если пустые места заменить нулями, в знаменателе окажутся все пять элементов: `90 / 5 = 18.0`. Нули притворяются настоящими возрастами и тянут среднее вниз. Метод `mean()` в pandas пропуски пропускает, как первая строка.
```

Эти методы возвращают **новый** объект. Чтобы изменение осталось, присвой его обратно:

```python
import pandas as pd

df = pd.DataFrame({"age": [25, None, 35]})
df["age"] = df["age"].fillna(df["age"].mean())
print(df)
```

## Дубликаты

```python
import pandas as pd

df = pd.DataFrame({
    "email": ["a@x.uz", "b@x.uz", "a@x.uz", "b@x.uz"],
    "plan": ["free", "pro", "free", "free"],
})

print(df.duplicated().sum())           # полных повторов
print(df.drop_duplicates())
print(df.drop_duplicates(subset="email", keep="last"))
```

Параметр `subset` говорит, по каким столбцам считать строки одинаковыми, а `keep` — какую из них оставить.

## Привести текст в порядок

Для Python `" Ташкент"`, `"ташкент"` и `"Ташкент"` — три разных города. У текстовых столбцов есть набор строковых методов под префиксом `.str`:

```python
import pandas as pd

city = pd.Series([" ташкент", "ТАШКЕНТ ", "Бухара", "buxoro"])

clean = city.str.strip().str.title()
print(clean)
print(clean.replace({"Buxoro": "Бухара"}).value_counts())
```

`replace` меняет значения по словарю, а `value_counts()` показывает, сколько раз встретилось каждое.

## Исправить типы

Если в числовой столбец затесался текст, весь столбец окажется текстовым:

```python error
import pandas as pd

price = pd.Series(["100", "250", "нет"])
print(price.astype(int))
```

`astype` строг и падает на первом мусоре. Функция `pd.to_numeric` с `errors="coerce"` превращает всё непонятное в `NaN`, а дальше пропуски обрабатываются как обычно:

```python
import pandas as pd

price = pd.Series(["100", " 250 ", "нет", "1 200"])

numbers = pd.to_numeric(price.str.replace(" ", ""), errors="coerce")
print(numbers)
print(numbers.sum())
```

Переименовать неудобные столбцы поможет `rename`: `df.rename(columns={"Цена, сум": "price"})`.

```tip
Порядок имеет значение: сначала выровняй текст и типы, и только потом удаляй дубликаты. Иначе `"Аня "` и `"аня"` останутся разными записями.
```

```predict
emails = [" Anna@x.uz", "anna@x.uz "]
print(len(dict.fromkeys(emails)))
cleaned = [e.strip().lower() for e in emails]
print(len(dict.fromkeys(cleaned)))
--- explain
`dict.fromkeys` оставляет по одной записи на каждое уникальное значение, как `drop_duplicates`. Сырые строки различаются пробелами и регистром, поэтому их две. После `strip()` и `lower()` обе превращаются в `anna@x.uz` и остаётся одна.
```

```flow
Сырые данные | пропуски `NaN`, пробелы, числа текстом
Текст и типы | `str.strip()`, `str.lower()`, `to_numeric(errors="coerce")`
Пропуски | `dropna()` или `fillna()` — по смыслу столбца
Дубликаты | `drop_duplicates()` уже на выровненных данных
Проверка | `isna().sum()`, `describe()`, `value_counts()`
```

```quiz
? Как посчитать пропуски в столбце `age`?
- `(df["age"] == None).sum()`
+ `df["age"].isna().sum()`
- `df["age"].count()`
> `isna()` даёт маску из `True` и `False`, а сумма считает `True`. Метод `count()` наоборот считает заполненные значения.
```

```quiz
? Что вернёт `pd.to_numeric(pd.Series(["5", "abc"]), errors="coerce")`?
- Ошибку
- `5` и `0`
+ `5.0` и `NaN`
> Всё, что не превращается в число, становится `NaN`, поэтому тип столбца — дробный.
```

```quiz
? Выполнили `df.dropna()` без присваивания. Что стало с `df`?
+ Не изменилась
- Строки с пропусками удалены
- Пропуски заменены нулями
> Метод возвращает новую таблицу: нужно `df = df.dropna()`.
```

```exercise bug
# Среднее вместо пропусков: найди баг
Функция `fill_mean(values)` заменяет `None` в списке средним **известных** значений и возвращает новый список. Если известных значений нет совсем, список возвращается без изменений. Сейчас замена получается слишком маленькой, а на списке из одних `None` программа падает. Исправь функцию.
--- starter
def fill_mean(values):
    known = [v for v in values if v is not None]
    mean = sum(known) / len(values)
    return [mean if v is None else v for v in values]
--- tests
assert fill_mean([10, None, 20]) == [10, 15, 20], "Среднее известных — 15"
assert fill_mean([None, 4, None, 5]) == [4.5, 4, 4.5, 5], "Несколько пропусков"
assert fill_mean([1, 2, 3]) == [1, 2, 3], "Без пропусков ничего не меняется"
assert fill_mean([None, None]) == [None, None], "Известных значений нет — список не меняется"
assert fill_mean([]) == [], "Пустой список"
--- solution
def fill_mean(values):
    known = [v for v in values if v is not None]
    if not known:
        return list(values)
    mean = sum(known) / len(known)
    return [mean if v is None else v for v in values]
--- hint
Среднее делится на количество известных значений, а не всех. Отдельно обработай случай, когда `known` пуст.
```

```exercise
# Заполнить пропуски
Напиши `fill_scores(scores)`: получает список чисел, где некоторые значения — `None`. Замени пропуски **средним** остальных и верни обычный список.
--- starter
import pandas as pd

def fill_scores(scores):
    return pd.Series(scores).tolist()
--- tests
assert fill_scores([10, None, 20]) == [10, 15, 20], "Пропуск заменён средним 15"
assert fill_scores([None, 4, None, 5]) == [4.5, 4, 4.5, 5], "Несколько пропусков"
assert fill_scores([1, 2, 3]) == [1, 2, 3], "Без пропусков ничего не меняется"
assert fill_scores([None, 7]) == [7, 7], "Одно известное значение"
--- solution
import pandas as pd

def fill_scores(scores):
    s = pd.Series(scores)
    return s.fillna(s.mean()).tolist()
--- hint
`s.mean()` пропуски не учитывает. Передай это значение в `fillna`.
```

```exercise
# Список подписчиков
Напиши `clean_emails(emails)`: получает список адресов, в котором встречаются `None`, лишние пробелы по краям и разный регистр. Верни список уникальных адресов в нижнем регистре, без пробелов и пропусков, в порядке первого появления.
--- starter
import pandas as pd

def clean_emails(emails):
    return pd.Series(emails).dropna().tolist()
--- tests
assert clean_emails([" Anna@x.uz", "bob@x.uz", None, "anna@X.UZ "]) == ["anna@x.uz", "bob@x.uz"], "Повторы после чистки убраны"
assert clean_emails(["B@b.b", "a@a.a", "b@b.b"]) == ["b@b.b", "a@a.a"], "Порядок первого появления"
assert clean_emails(["x@y.z", None]) == ["x@y.z"], "Пропуски убраны"
--- solution
import pandas as pd

def clean_emails(emails):
    s = pd.Series(emails).dropna()
    return s.str.strip().str.lower().drop_duplicates().tolist()
--- hint
Цепочка: `dropna()`, `str.strip()`, `str.lower()`, `drop_duplicates()`.
```

```exercise
# Выгрузка из магазина
Менеджер прислал заказы списком словарей с ключами `product` и `price`. Обе колонки текстовые: у названий лишние пробелы и разный регистр, в цене бывают пробелы между разрядами (`"1 200"`) и мусор вроде `"?"`.

Напиши `clean_orders(rows)`, которая возвращает `DataFrame`:

- `product` — без пробелов по краям, в нижнем регистре;
- `price` — числа; строки с нераспознанной ценой удалены;
- полные дубликаты (после чистки) удалены;
- строки пронумерованы заново с нуля.
--- starter
import pandas as pd

def clean_orders(rows):
    df = pd.DataFrame(rows)
    return df
--- tests
r = clean_orders([
    {"product": " Чай ", "price": "80"},
    {"product": "ноутбук", "price": "1 200"},
    {"product": "чай", "price": "80"},
    {"product": "кофе", "price": "?"},
    {"product": "ЧАЙ", "price": "90"},
])
assert r["product"].tolist() == ["чай", "ноутбук", "чай"], "Названия очищены, лишние строки удалены"
assert r["price"].tolist() == [80, 1200, 90], "Цены стали числами"
assert list(r.index) == [0, 1, 2], "Нумерация заново"
assert r["price"].sum() == 1370, "Цены можно складывать"
r = clean_orders([{"product": "A", "price": "нет"}, {"product": "B ", "price": "5"}])
assert r["product"].tolist() == ["b"] and r["price"].tolist() == [5] and list(r.index) == [0], "Другие данные"
--- solution
import pandas as pd

def clean_orders(rows):
    df = pd.DataFrame(rows)
    df["product"] = df["product"].str.strip().str.lower()
    df["price"] = pd.to_numeric(df["price"].str.replace(" ", ""), errors="coerce")
    df = df.dropna(subset=["price"]).drop_duplicates()
    return df.reset_index(drop=True)
--- hint
Сначала очисти оба столбца (для цены — `str.replace(" ", "")` и `pd.to_numeric`), потом `dropna`, `drop_duplicates` и `reset_index(drop=True)`.
```
