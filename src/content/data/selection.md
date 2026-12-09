---
title: "Выборка и фильтрация"
xp: 30
minutes: 15
---

Редко нужна вся таблица. Обычно спрашивают: «заказы дороже 1000», «клиенты из Ташкента», «цена третьего товара». Для этого в pandas есть `loc`, `iloc` и фильтрация по условию.

## loc и iloc

- `loc` выбирает по **подписям**;
- `iloc` выбирает по **номерам позиций**, как в списке.

В обоих случаях сначала строки, потом столбцы.

```python
import pandas as pd

df = pd.DataFrame(
    {"price": [120, 80, 200, 150], "sold": [30, 50, 10, 25]},
    index=["латте", "чай", "раф", "какао"],
)

print(df.loc["чай"])            # вся строка
print(df.loc["раф", "price"])   # одна ячейка
print(df.iloc[0])               # первая строка
print(df.iloc[-1, 1])           # последняя строка, второй столбец
```

Со срезами есть тонкость: у `loc` правая граница **включается**, а у `iloc` — нет.

Смоделируем обе границы на обычном списке подписей:

```predict
labels = ["латте", "чай", "раф", "какао"]
print(labels[0:2])
print(labels[labels.index("латте"):labels.index("раф") + 1])
--- explain
Первая строка — поведение `iloc[0:2]`: позиции `0` и `1`, правая граница не входит. Вторая — поведение `loc["латте":"раф"]`: срез идёт до подписи `раф` включительно, поэтому в ответе три элемента.
```

```python
import pandas as pd

df = pd.DataFrame(
    {"price": [120, 80, 200, 150], "sold": [30, 50, 10, 25]},
    index=["латте", "чай", "раф", "какао"],
)

print(df.loc["латте":"раф"])   # три строки
print(df.iloc[0:2])            # две строки
print(df.loc[:, "sold"])       # все строки, один столбец
```

## Фильтр по условию

Сравнение столбца даёт `Series` из `True` и `False` — **маску**. Если подставить её в скобки, останутся только строки с `True`:

```python
import pandas as pd

df = pd.DataFrame({
    "name": ["Аня", "Борис", "Вика", "Гриша"],
    "city": ["Ташкент", "Бухара", "Ташкент", "Самарканд"],
    "age": [25, 31, 19, 44],
})

print(df["age"] > 24)
print(df[df["age"] > 24])
```

## Несколько условий

Здесь вместо `and`, `or`, `not` пишут `&`, `|`, `~`, и **каждое условие берут в круглые скобки**:

```python
import pandas as pd

df = pd.DataFrame({
    "name": ["Аня", "Борис", "Вика", "Гриша"],
    "city": ["Ташкент", "Бухара", "Ташкент", "Самарканд"],
    "age": [25, 31, 19, 44],
})

print(df[(df["city"] == "Ташкент") & (df["age"] >= 21)])
print(df[(df["age"] < 20) | (df["age"] > 40)])
print(df[~(df["city"] == "Ташкент")])
```

```python error
import pandas as pd

df = pd.DataFrame({"age": [25, 31]})
print(df[df["age"] > 20 and df["age"] < 30])
```

`and` требует один ответ «да или нет», а у нас их целый столбец.

## Удобные проверки

```python
import pandas as pd

df = pd.DataFrame({
    "name": ["Аня", "Борис", "Вика", "Гриша"],
    "city": ["Ташкент", "Бухара", "Ташкент", "Самарканд"],
    "age": [25, 31, 19, 44],
})

print(df[df["city"].isin(["Бухара", "Самарканд"])])
print(df[df["age"].between(19, 31)])          # границы включены
print(df[df["name"].str.contains("и")])       # поиск в тексте
print(df.loc[df["age"] > 24, "name"].tolist())  # условие + столбец
```

Последняя строка — самый частый приём: в `loc` маска выбирает строки, а имя после запятой — столбец.

## Изменение по условию

Тем же `loc` можно записать значения только в нужные строки:

```python
import pandas as pd

df = pd.DataFrame({"item": ["ручка", "рюкзак", "тетрадь"], "price": [5, 300, 12]})

df["tag"] = "обычный"
df.loc[df["price"] > 100, "tag"] = "дорогой"
print(df)
```

```warn
Не пиши присваивание двумя парами скобок: `df[df["price"] > 100]["tag"] = "дорогой"`. Первые скобки создают отдельную копию, изменится она, а `df` останется прежним (pandas предупредит об этом). Всегда используй один `loc[строки, столбец]`.
```

Старые подписи после фильтрации — частая причина путаницы между `loc` и `iloc`. Модель на словаре, где ключи — подписи:

```predict
rows = {0: "Аня", 1: "Борис", 2: "Вика", 3: "Гриша"}
even = {i: name for i, name in rows.items() if i % 2 == 0}
print(list(even))
print(1 in even)
print(list(even.values())[1])
--- explain
После фильтрации остались подписи `0` и `2`. Подписи `1` больше нет, поэтому `loc[1]` не нашёл бы строку. А вторая по счёту строка (позиция `1`, как в `iloc[1]`) — это `Вика`.
```

```tip
Отфильтрованная таблица сохраняет старые подписи строк, например `0, 2, 5`. Если нужна нумерация заново, вызови `.reset_index(drop=True)`.
```

```quiz
? Сколько строк вернёт `df.iloc[1:3]` в таблице из пяти строк?
- 3
+ 2
- 1
> `iloc` работает как обычный срез: позиции 1 и 2, правая граница не включается.
```

```quiz
? Какая запись выберет строки, где `age > 18` и `city == "Бухара"`?
- `df[df["age"] > 18 and df["city"] == "Бухара"]`
- `df[df["age"] > 18 & df["city"] == "Бухара"]`
+ `df[(df["age"] > 18) & (df["city"] == "Бухара")]`
> Нужен оператор `&` и скобки вокруг каждого условия, потому что `&` выполняется раньше сравнений.
```

```exercise bug
# Фильтр людей: найди баг
Функция `names_in_city(people, city, min_age)` получает список словарей с ключами `name`, `city`, `age` и должна вернуть имена тех, кто живёт в городе `city` **и** старше или равен `min_age` — в исходном порядке. Сейчас в ответ попадают лишние люди, а те, кому ровно `min_age`, пропадают. Исправь условие.
--- starter
def names_in_city(people, city, min_age):
    result = []
    for p in people:
        if p["city"] == city or p["age"] > min_age:
            result.append(p["name"])
    return result
--- tests
people = [
    {"name": "Аня", "city": "Ташкент", "age": 25},
    {"name": "Борис", "city": "Бухара", "age": 31},
    {"name": "Вика", "city": "Ташкент", "age": 19},
    {"name": "Гриша", "city": "Ташкент", "age": 21},
]
assert names_in_city(people, "Ташкент", 21) == ["Аня", "Гриша"], "Ташкент и не младше 21"
assert names_in_city(people, "Бухара", 40) == [], "В Бухаре никого старше 40"
assert names_in_city(people, "Бухара", 31) == ["Борис"], "Возраст ровно min_age подходит"
assert names_in_city([], "Ташкент", 1) == [], "Пустой список людей"
--- solution
def names_in_city(people, city, min_age):
    result = []
    for p in people:
        if p["city"] == city and p["age"] >= min_age:
            result.append(p["name"])
    return result
--- hint
Нужны оба условия одновременно, а граница возраста включается. Это те же `&` и `>=` из pandas, только в обычном Python.
```

```exercise
# Дорогие товары
Напиши `expensive(df, limit)`: в таблице есть столбцы `name` и `price`. Верни **список названий** товаров дороже `limit` (строго), в исходном порядке.
--- starter
import pandas as pd

def expensive(df, limit):
    return df["name"].tolist()
--- tests
import pandas as pd

df = pd.DataFrame({"name": ["ручка", "рюкзак", "тетрадь", "пенал"], "price": [5, 300, 12, 40]})
assert expensive(df, 10) == ["рюкзак", "тетрадь", "пенал"], "Дороже 10"
assert expensive(df, 40) == ["рюкзак"], "Цена, равная limit, не входит"
assert expensive(df, 1000) == [], "Никого — пустой список"
assert expensive(pd.DataFrame({"name": ["a"], "price": [2]}), 1) == ["a"], "Другая таблица"
--- solution
import pandas as pd

def expensive(df, limit):
    return df.loc[df["price"] > limit, "name"].tolist()
--- hint
`df.loc[маска, "name"]` и затем `tolist()`.
```

```exercise
# Поиск квартиры
Есть таблица квартир со столбцами `district`, `rooms`, `price`. Напиши `find_flats(df, districts, min_rooms, max_price)`: верни таблицу квартир из перечисленных районов, где комнат не меньше `min_rooms`, а цена не больше `max_price`. Строки отсортируй по цене по возрастанию.
--- starter
import pandas as pd

def find_flats(df, districts, min_rooms, max_price):
    return df
--- tests
import pandas as pd

df = pd.DataFrame({
    "district": ["Центр", "Юг", "Центр", "Север", "Юг"],
    "rooms": [2, 3, 1, 3, 2],
    "price": [700, 500, 400, 450, 600],
})
r = find_flats(df, ["Центр", "Юг"], 2, 700)
assert r["price"].tolist() == [500, 600, 700], "Три квартиры по возрастанию цены"
r = find_flats(df, ["Север"], 3, 450)
assert r["district"].tolist() == ["Север"], "Границы по комнатам и цене включены"
assert len(find_flats(df, ["Центр"], 3, 1000)) == 0, "Подходящих нет"
assert find_flats(df, ["Юг", "Север"], 1, 550)["price"].tolist() == [450, 500], "Два других района"
assert len(df) == 5, "Исходная таблица не меняется"
--- solution
import pandas as pd

def find_flats(df, districts, min_rooms, max_price):
    mask = df["district"].isin(districts) & (df["rooms"] >= min_rooms) & (df["price"] <= max_price)
    return df[mask].sort_values("price")
--- hint
Район проверяется через `isin`, три маски объединяются через `&`, в конце `sort_values("price")`.
```

```exercise
# Премии сотрудникам
Таблица сотрудников имеет столбцы `name`, `sales`, `salary`. Напиши `add_bonus(df, target)`: верни **новую** таблицу со столбцом `bonus`. Тем, у кого `sales` не меньше `target`, положено 10% от `salary`, остальным `0`. Исходную таблицу менять нельзя — начни с `df.copy()`.
--- starter
import pandas as pd

def add_bonus(df, target):
    result = df.copy()
    result["bonus"] = 0
    return result
--- tests
import pandas as pd

df = pd.DataFrame({"name": ["А", "Б", "В"], "sales": [50, 100, 150], "salary": [1000, 2000, 3000]})
r = add_bonus(df, 100)
assert r["bonus"].tolist() == [0, 200, 300], "Ровно target тоже даёт премию"
assert add_bonus(df, 1000)["bonus"].tolist() == [0, 0, 0], "Никто не выполнил план"
assert add_bonus(df, 0)["bonus"].tolist() == [100, 200, 300], "Все выполнили план"
assert list(df.columns) == ["name", "sales", "salary"], "Исходная таблица не меняется"
--- solution
import pandas as pd

def add_bonus(df, target):
    result = df.copy()
    result["bonus"] = 0
    done = result["sales"] >= target
    result.loc[done, "bonus"] = result.loc[done, "salary"] // 10
    return result
--- hint
Заполни столбец нулями, затем через `result.loc[маска, "bonus"] = ...` запиши 10% зарплаты (удобно `// 10`, чтобы остаться в целых числах).
```
