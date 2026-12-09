---
title: "Массивы NumPy"
xp: 30
minutes: 15
---

**NumPy** — главная библиотека Python для работы с числами. На ней стоят pandas, matplotlib, scikit-learn и почти всё машинное обучение. Её основа — **массив** `ndarray`: набор значений одного типа, лежащих в памяти плотно друг за другом.

Зачем он нужен, если есть списки? Массив занимает меньше памяти, считает в десятки раз быстрее и позволяет писать действия сразу над всеми элементами. Первый запуск может занять несколько секунд: браузер загружает библиотеку.

```python
import numpy as np

prices = [100, 250, 40]
arr = np.array(prices)

print(arr)
print(type(arr))
print(prices * 2)  # список повторяется
print(arr * 2)     # каждый элемент умножается
```

Имя `np` — общепринятое сокращение, так пишут все.

## Тип и форма

У каждого массива есть паспорт:

- `dtype` — тип элементов;
- `shape` — форма, то есть размер по каждому измерению;
- `ndim` — число измерений;
- `size` — сколько всего элементов.

```python
import numpy as np

a = np.array([1, 2, 3])
b = np.array([1.5, 2, 3])
table = np.array([[1, 2, 3], [4, 5, 6]])

print(a.dtype, b.dtype)
print(table)
print("shape:", table.shape)
print("ndim:", table.ndim, "size:", table.size)
```

Массив `table` — двумерный: 2 строки и 3 столбца. Если среди целых есть хоть одно дробное число, весь массив станет дробным.

```warn
Тип у массива один и не меняется. Если записать дробное число в целочисленный массив, дробная часть молча отбросится: после `a[0] = 9.99` в массиве целых окажется `9`. Преобразовать тип можно методом `a.astype(float)`.
```

## Как создать массив

```python
import numpy as np

print(np.zeros(3))
print(np.ones((2, 3)))
print(np.full(4, 7))
print(np.arange(0, 10, 2))   # как range()
print(np.linspace(0, 1, 5))  # 5 точек от 0 до 1 включительно
```

`np.arange` задаёт **шаг**, а `np.linspace` — **количество точек**.

## Изменение формы

`reshape` раскладывает те же элементы по другой форме. Вместо одного из размеров можно написать `-1`, и NumPy вычислит его сам:

```python
import numpy as np

a = np.arange(1, 13)
print(a.reshape(3, 4))
print(a.reshape(2, -1))
print(a.reshape(2, -1).shape)
```

## Индексы и срезы

Одномерный массив индексируется как список. В двумерном пишут `[строка, столбец]` в одних скобках:

```python
import numpy as np

m = np.arange(1, 13).reshape(3, 4)
print(m)
print(m[0, 1])     # строка 0, столбец 1
print(m[-1])       # последняя строка
print(m[:, 0])     # первый столбец
print(m[:2, 1:3])  # прямоугольный кусок
```

Есть важное отличие от списков: срез массива — это не копия, а **вид** на те же данные.

```python
import numpy as np

a = np.array([1, 2, 3, 4])
part = a[:2]
part[0] = 100
print(a)      # исходный тоже изменился

b = a[:2].copy()
b[0] = -1
print(a)      # копия не влияет
```

Идею «вид против копии» можно проверить на обычных списках: два имени одного списка ведут себя как вид, а срез `[:]` создаёт копию.

```predict
a = [1, 2, 3, 4]
view = a
copy = a[:]
view[0] = 100
print(a)
print(copy)
--- explain
`view = a` — это второе имя того же списка, поэтому изменение видно через `a`. Срез `a[:]` создал независимую копию, и она осталась прежней. У массивов NumPy «вид» получается уже от обычного среза, а копию нужно просить явно через `.copy()`.
```

## Быстрые подсчёты

```python
import numpy as np

temps = np.array([[21, 25, 19], [30, 28, 26]])

print(temps.sum(), temps.mean())
print(temps.min(), temps.max())
print(temps.max(axis=0))  # по каждому столбцу
print(temps.max(axis=1))  # по каждой строке
print(temps[temps > 24])  # только значения больше 24
```

Параметр `axis` говорит, вдоль какого направления «схлопывать» массив: `axis=0` — идём сверху вниз и получаем результат на столбец, `axis=1` — слева направо и получаем результат на строку. Запись `temps[temps > 24]` называется фильтрацией по маске.

Проверь, что ты понял `axis`, на таблице из обычных списков: `zip(*table)` переставляет строки и столбцы местами.

```predict
table = [[1, 2, 3], [4, 5, 6]]
print([sum(row) for row in table])
print([sum(col) for col in zip(*table)])
--- explain
Первая строка складывает числа внутри каждой строки — это `axis=1`, результат на строку: `[6, 15]`. Вторая складывает по столбцам — это `axis=0`, результат на столбец: `[5, 7, 9]`.
```

```tip
Если хочется написать цикл по элементам массива, сначала поищи готовую операцию. Код без циклов короче и намного быстрее.
```

```quiz
? Что напечатает `print(np.array([1, 2]) + np.array([10, 20]))`?
- `[1 2 10 20]`
+ `[11 22]`
- Ошибку
> Массивы складываются поэлементно. Склеиваются через `+` только списки.
```

```quiz
? Какая форма у `np.arange(12).reshape(3, -1)`?
- `(3, 3)`
+ `(3, 4)`
- `(4, 3)`
> 12 элементов в 3 строках — это по 4 в каждой. Значение `-1` вычислено автоматически.
```

```quiz
? Дано `a = np.array([5, 6, 7])`, затем `s = a[1:]` и `s[0] = 0`. Чему равен `a`?
- `[5 6 7]`
+ `[5 0 7]`
- `[0 6 7]`
> Срез массива смотрит на те же данные. Чтобы получить независимую копию, вызывают `.copy()`.
```

```order
# Фильтрация по маске
Расставь строки так, чтобы программа сначала построила маску из `True` и `False`, а потом выбрала по ней значения. Сначала печатается маска, затем отобранные значения.
--- lines
temps = [21, 35, 28, 40]
limit = 30
mask = [t > limit for t in temps]
hot = [t for t, keep in zip(temps, mask) if keep]
print(mask)
print(hot)
--- explain
Данные и порог задаются первыми. Маска строится из них, а выбор значений использует и список, и маску, поэтому идёт после неё. Именно так работает `arr[arr > limit]`.
```

```exercise
# Шахматная нумерация
Напиши функцию `number_grid(rows, cols)`, которая возвращает двумерный массив формы `(rows, cols)` с числами `1, 2, 3, ...` по порядку, строка за строкой.
--- starter
import numpy as np

def number_grid(rows, cols):
    return np.zeros((rows, cols))
--- tests
import numpy as np

r = number_grid(2, 3)
assert isinstance(r, np.ndarray), "Возвращается массив NumPy"
assert r.shape == (2, 3), "Форма (2, 3)"
assert r.tolist() == [[1, 2, 3], [4, 5, 6]], "number_grid(2, 3) → [[1, 2, 3], [4, 5, 6]]"
assert number_grid(3, 2).tolist() == [[1, 2], [3, 4], [5, 6]], "number_grid(3, 2)"
assert number_grid(1, 1).tolist() == [[1]], "Сетка 1 на 1"
--- solution
import numpy as np

def number_grid(rows, cols):
    return np.arange(1, rows * cols + 1).reshape(rows, cols)
--- hint
Сначала создай числа через `np.arange(1, ...)`, потом придай им форму методом `reshape`.
```

```exercise
# Только жаркие дни
Напиши `hot_days(temps, limit)`: получает список температур, возвращает **массив** тех, что строго выше `limit`, в исходном порядке. Обойдись без циклов — используй маску.
--- starter
import numpy as np

def hot_days(temps, limit):
    return np.array(temps)
--- tests
import numpy as np

r = hot_days([21, 35, 28, 40], 30)
assert isinstance(r, np.ndarray), "Возвращается массив NumPy"
assert r.tolist() == [35, 40], "Выше 30: [35, 40]"
assert hot_days([30, 31, 29], 30).tolist() == [31], "Само значение limit не включается"
assert hot_days([1, 2, 3], 100).tolist() == [], "Подходящих нет — пустой массив"
assert hot_days([-5, -1, -10], -6).tolist() == [-5, -1], "Отрицательные температуры тоже работают"
assert "for " not in _code and "while " not in _code, "Без циклов"
--- solution
import numpy as np

def hot_days(temps, limit):
    arr = np.array(temps)
    return arr[arr > limit]
--- hint
`arr > limit` даёт массив из `True` и `False`. Подставь его в квадратные скобки.
```

```exercise
# Отчёт по продажам
Продажи кофейни — двумерный список: строки — это дни, столбцы — напитки. Напиши `sales_report(sales)`, которая возвращает словарь:

- `"per_day"` — список сумм по каждому дню;
- `"per_drink"` — список сумм по каждому напитку;
- `"best_drink"` — номер столбца самого продаваемого напитка (метод `argmax()` возвращает индекс максимума);
- `"total"` — общая сумма.

Списки получай методом `tolist()`, числа преврати в обычные через `int(...)`.
--- starter
import numpy as np

def sales_report(sales):
    data = np.array(sales)
    return {"per_day": [], "per_drink": [], "best_drink": 0, "total": 0}
--- tests
r = sales_report([[3, 10, 2], [4, 8, 1]])
assert r["per_day"] == [15, 13], "Суммы по дням: [15, 13]"
assert r["per_drink"] == [7, 18, 3], "Суммы по напиткам: [7, 18, 3]"
assert r["best_drink"] == 1, "Лучший напиток — в столбце 1"
assert r["total"] == 28, "Всего 28"
r = sales_report([[0, 0, 0, 9]])
assert r == {"per_day": [9], "per_drink": [0, 0, 0, 9], "best_drink": 3, "total": 9}, "Один день и четыре напитка"
r = sales_report([[5], [6], [7]])
assert r == {"per_day": [5, 6, 7], "per_drink": [18], "best_drink": 0, "total": 18}, "Один напиток и три дня"
assert type(r["total"]) is int and type(r["best_drink"]) is int, "Числа — обычные int"
--- solution
import numpy as np

def sales_report(sales):
    data = np.array(sales)
    per_drink = data.sum(axis=0)
    return {
        "per_day": data.sum(axis=1).tolist(),
        "per_drink": per_drink.tolist(),
        "best_drink": int(per_drink.argmax()),
        "total": int(data.sum()),
    }
--- hint
Суммы по строкам — `sum(axis=1)`, по столбцам — `sum(axis=0)`. Индекс лучшего напитка берётся из массива сумм по столбцам.
```
