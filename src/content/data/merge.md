---
title: "Объединение таблиц"
xp: 30
minutes: 14
---

Данные редко лежат в одной таблице. Заказы — отдельно, клиенты — отдельно, цены — в третьем файле. Чтобы посчитать выручку по городам, таблицы нужно соединить. В pandas для этого есть `merge` (соединение по ключу, как `JOIN` в SQL) и `concat` (склеивание кусков).

## merge по общей колонке

```python
import pandas as pd

orders = pd.DataFrame({"order_id": [1, 2, 3], "client_id": [10, 20, 10], "amount": [500, 300, 200]})
clients = pd.DataFrame({"client_id": [10, 20, 30], "name": ["Али", "Вера", "Сардор"]})

print(orders.merge(clients, on="client_id"))
```

`on` — колонка-ключ. К каждому заказу приписались данные клиента с тем же `client_id`. Сардора в результате нет: у него нет заказов.

## Виды соединения: how

Параметр `how` решает, что делать со строками без пары:

| how | Какие строки остаются |
| --- | --- |
| `"inner"` (по умолчанию) | только те, у кого есть пара |
| `"left"` | все из левой таблицы |
| `"right"` | все из правой таблицы |
| `"outer"` | все из обеих |

```python
import pandas as pd

orders = pd.DataFrame({"client_id": [10, 20, 99], "amount": [500, 300, 700]})
clients = pd.DataFrame({"client_id": [10, 20, 30], "name": ["Али", "Вера", "Сардор"]})

print(orders.merge(clients, on="client_id", how="left"))
print()
print(orders.merge(clients, on="client_id", how="outer"))
```

Там, где пары не нашлось, стоит `NaN` — это обычный пропуск, с ним работают `fillna` и `isna`.

Смоделируем `left` и `inner` на списке и словаре:

```predict
orders = [(10, 500), (20, 300), (99, 700)]
names = {10: "Али", 20: "Вера", 30: "Сардор"}
left = [(cid, amount, names.get(cid)) for cid, amount in orders]
inner = [row for row in left if row[2] is not None]
print(len(left), len(inner))
print(left[-1])
--- explain
Левое соединение сохраняет все три заказа, а там, где пары нет, подставляется пустое значение: `names.get(99)` вернул `None` (в pandas это `NaN`). Внутреннее соединение отбрасывает такие строки, и остаётся два заказа.
```

## Кто остался без пары

С `indicator=True` появляется колонка `_merge`: она показывает, откуда пришла строка. Так удобно искать «клиентов без заказов».

```python
import pandas as pd

orders = pd.DataFrame({"client_id": [10, 10, 20], "amount": [500, 100, 300]})
clients = pd.DataFrame({"client_id": [10, 20, 30], "name": ["Али", "Вера", "Сардор"]})

result = clients.merge(orders, on="client_id", how="left", indicator=True)
print(result)
print()
print(result[result["_merge"] == "left_only"]["name"].tolist())
```

## Разные имена ключей и совпадающие колонки

Если ключ называется по-разному, используй `left_on` и `right_on`. А когда в обеих таблицах есть одноимённая колонка (не ключ), pandas добавит суффиксы — задай их понятными:

```python
import pandas as pd

staff = pd.DataFrame({"name": ["Али", "Вера"], "dept": [1, 2]})
depts = pd.DataFrame({"id": [1, 2], "name": ["Продажи", "Склад"]})

result = staff.merge(depts, left_on="dept", right_on="id", suffixes=("_staff", "_dept"))
print(result)
```

## Осторожно: строки могут размножиться

Если в правой таблице ключ повторяется, каждая левая строка соединится с каждой подходящей. Суммы после этого окажутся завышенными.

```python
import pandas as pd

orders = pd.DataFrame({"product": ["чай"], "qty": [5]})
prices = pd.DataFrame({"product": ["чай", "чай"], "price": [10, 12]})

print(orders.merge(prices, on="product"))
```

Что при этом происходит с суммами, видно на простой модели:

```predict
orders = [("чай", 5)]
prices = [("чай", 10), ("чай", 12)]
joined = [(p, q, price) for p, q in orders for p2, price in prices if p == p2]
print(len(joined))
print(sum(q * price for _, q, price in joined))
--- explain
В справочнике цен у чая две строки, поэтому заказ размножился: получилось 2 строки вместо одной. Сумма `5 * 10 + 5 * 12 = 110` завышена: если цена одна, выручка должна была быть `50` или `60`.
```

```warn
Всегда проверяй число строк после `merge`. Параметр `validate="many_to_one"` заставит pandas упасть с ошибкой, если ключ в правой таблице не уникален.
```

```python error
import pandas as pd

orders = pd.DataFrame({"product": ["чай"], "qty": [5]})
prices = pd.DataFrame({"product": ["чай", "чай"], "price": [10, 12]})

orders.merge(prices, on="product", validate="many_to_one")
```

## concat: склеить куски

`merge` добавляет колонки по ключу. `pd.concat` просто ставит одинаковые по структуре таблицы друг под друга — например, продажи за январь и февраль:

```python
import pandas as pd

jan = pd.DataFrame({"product": ["чай", "кофе"], "qty": [5, 2]})
feb = pd.DataFrame({"product": ["чай", "сахар"], "qty": [7, 4]})

year = pd.concat([jan, feb], ignore_index=True)
print(year)
print()
print(year.groupby("product")["qty"].sum())
```

`ignore_index=True` заново нумерует строки, иначе метки 0 и 1 повторились бы.

Типичный путь таких данных — от нескольких кусков к одной сводке:

```flow
Куски | таблицы продаж по месяцам
concat | ставим месяцы друг под друга: `pd.concat([jan, feb], ignore_index=True)`
merge | подставляем цену и категорию по ключу `product`
Проверка | число строк не выросло, пар без ключа нет
groupby | `groupby("category")["revenue"].sum()`
```

```quiz
? Какой `how` сохранит все заказы, даже если клиента нет в справочнике (таблица заказов — левая)?
- `"inner"`
+ `"left"`
- `"right"`
> `left` оставляет все строки левой таблицы, а недостающие данные заполняет `NaN`.
```

```quiz
? В левой таблице 3 строки с ключом `A`, в правой — 2 строки с ключом `A`. Сколько строк даст `merge`?
- 3
- 5
+ 6
> Соединяется каждая с каждой: 3 × 2 = 6.
```

```quiz
? Что выбрать, чтобы объединить отчёты за два месяца с одинаковыми колонками в одну длинную таблицу?
- `merge`
+ `pd.concat`
- `groupby`
> `concat` ставит таблицы друг под друга. `merge` соединяет их по ключу и добавляет колонки.
```

```order
# Выручка за два месяца
Расставь строки так, чтобы программа склеила продажи двух месяцев, нашла цену каждого товара в словаре и напечатала общую выручку (`120`).
--- lines
jan = [("чай", 3), ("хлеб", 4)]
feb = [("кофе", 2), ("чай", 1)]
prices = {"чай": 10, "кофе": 30, "хлеб": 5}
sales = jan + feb
revenue = sum(qty * prices[name] for name, qty in sales)
print(revenue)
--- explain
Таблицы продаж и цены задаются первыми, потом месяцы склеиваются (`concat`), и только после этого можно подставлять цены (`merge`) и суммировать. Три строки с данными можно менять местами между собой, но `sales` должна идти после `jan` и `feb`.
```

```exercise
# Имена клиентов
Напиши функцию `add_names(orders, clients)`. В `orders` есть `client_id` и `amount`, в `clients` — `client_id` и `name`. Верни таблицу со всеми заказами и колонкой `name`. Если клиента нет в справочнике, имя должно быть `"неизвестный"`. Порядок заказов сохрани.
--- starter
import pandas as pd

def add_names(orders, clients):
    return orders
--- tests
o = pd.DataFrame({"client_id": [2, 1, 9], "amount": [10, 20, 30]})
c = pd.DataFrame({"client_id": [1, 2, 3], "name": ["Али", "Вера", "Нур"]})
r = add_names(o, c)
assert len(r) == 3, "Остались все 3 заказа и никаких лишних строк"
assert r["name"].tolist() == ["Вера", "Али", "неизвестный"], "Имена подставлены, неизвестный клиент помечен"
assert r["amount"].tolist() == [10, 20, 30], "Порядок заказов сохранён"
o2 = pd.DataFrame({"client_id": [5, 5], "amount": [1, 2]})
c2 = pd.DataFrame({"client_id": [5], "name": ["Ира"]})
assert add_names(o2, c2)["name"].tolist() == ["Ира", "Ира"], "Один клиент — несколько заказов"
--- solution
import pandas as pd

def add_names(orders, clients):
    result = orders.merge(clients, on="client_id", how="left")
    result["name"] = result["name"].fillna("неизвестный")
    return result
--- hint
Нужен `how="left"`, а потом `fillna` для колонки `name`.
```

```exercise
# Молчащие клиенты
Маркетинг хочет написать тем, кто ни разу не покупал. Напиши функцию `without_orders(clients, orders)`: `clients` содержит `client_id` и `name`, `orders` — `client_id` и `amount`. Верни отсортированный по алфавиту список имён клиентов без заказов.
--- starter
import pandas as pd

def without_orders(clients, orders):
    return []
--- tests
c = pd.DataFrame({"client_id": [1, 2, 3, 4], "name": ["Яна", "Борис", "Вера", "Аня"]})
o = pd.DataFrame({"client_id": [2, 2], "amount": [5, 6]})
assert without_orders(c, o) == ["Аня", "Вера", "Яна"], "Все без заказов, по алфавиту"
o2 = pd.DataFrame({"client_id": [1, 2, 3, 4], "amount": [1, 1, 1, 1]})
assert without_orders(c, o2) == [], "Если все покупали — пустой список"
o3 = pd.DataFrame({"client_id": [4, 99], "amount": [1, 1]})
assert without_orders(c, o3) == ["Борис", "Вера", "Яна"], "Чужие заказы не влияют на результат"
--- solution
import pandas as pd

def without_orders(clients, orders):
    merged = clients.merge(orders, on="client_id", how="left", indicator=True)
    silent = merged[merged["_merge"] == "left_only"]
    return sorted(silent["name"].tolist())
--- hint
Сделай левое соединение клиентов с заказами с `indicator=True` и оставь строки `left_only`.
```

```exercise
# Выручка по категориям
Магазин получает продажи по месяцам отдельными таблицами. Напиши функцию `revenue_by_category(months, products)`: `months` — список таблиц с колонками `product` и `qty`, `products` — таблица `product`, `category`, `price` (каждый товар один раз). Склей месяцы, подставь цену и категорию и верни словарь `категория: выручка`. Товары, которых нет в справочнике, пропускай.
--- starter
import pandas as pd

def revenue_by_category(months, products):
    pass
--- tests
p = pd.DataFrame({"product": ["чай", "кофе", "хлеб"], "category": ["напитки", "напитки", "еда"], "price": [10, 30, 5]})
jan = pd.DataFrame({"product": ["чай", "хлеб"], "qty": [3, 4]})
feb = pd.DataFrame({"product": ["кофе", "чай"], "qty": [2, 1]})
assert revenue_by_category([jan, feb], p) == {"напитки": 100, "еда": 20}, "Выручка по двум месяцам: напитки 100, еда 20"
assert revenue_by_category([jan], p) == {"напитки": 30, "еда": 20}, "Работает с одним месяцем"
odd = pd.DataFrame({"product": ["мыло", "хлеб"], "qty": [100, 2]})
assert revenue_by_category([odd], p) == {"еда": 10}, "Неизвестный товар пропущен"
--- solution
import pandas as pd

def revenue_by_category(months, products):
    sales = pd.concat(months, ignore_index=True)
    full = sales.merge(products, on="product")
    full["revenue"] = full["qty"] * full["price"]
    return full.groupby("category")["revenue"].sum().to_dict()
--- hint
Три шага: `pd.concat`, затем `merge` по `product` (обычный inner отбросит неизвестные), затем `groupby` по `category`.
```
