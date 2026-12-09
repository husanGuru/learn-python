---
title: "Признаки и препроцессинг"
xp: 35
minutes: 25
---

Модель видит не квартиры, клиентов или письма, а **числа**. Всё, что мы ей отдаём, — это таблица признаков `X`. Качество этой таблицы часто важнее выбора алгоритма: на плохих признаках не спасёт никакая модель. Подготовка данных перед обучением называется **препроцессингом**.

Разберём четыре темы: масштаб, категории, пропуски и самую коварную ошибку — утечку данных.

## Масштабирование

Площадь квартиры — десятки, цена — миллионы, этаж — единицы. Для kNN (из урока про классификацию) крупный признак заглушает остальные. Линейные модели и нейросети с разным масштабом учатся хуже. Поэтому признаки приводят к сопоставимому масштабу.

Два популярных способа:

- **min-max**: `(x - min) / (max - min)` — значения попадают в отрезок от 0 до 1;
- **стандартизация**: `(x - среднее) / стд` — среднее становится 0, разброс 1.

Сделаем оба на чистом Python:

```python
areas = [30, 45, 60, 90, 120]

lo, hi = min(areas), max(areas)
minmax = [(a - lo) / (hi - lo) for a in areas]
print([round(v, 2) for v in minmax])

mean = sum(areas) / len(areas)
std = (sum((a - mean) ** 2 for a in areas) / len(areas)) ** 0.5
standard = [(a - mean) / std for a in areas]
print([round(v, 2) for v in standard])
print(abs(round(sum(standard), 6)))
```

Сумма стандартизованных значений равна нулю: данные «центрированы». Min-max удобен, когда нужны границы, но один выброс сильно сожмёт остальные значения. Стандартизация к выбросам устойчивее.

Посмотри, как именно выброс «сжимает» остальные значения:

```predict
areas = [10, 20, 30, 1000]
lo, hi = min(areas), max(areas)
print([round((a - lo) / (hi - lo), 2) for a in areas])
--- explain
Размах равен `1000 - 10 = 990`. Три обычные квартиры получают `0.0`, `10 / 990 ≈ 0.01` и `20 / 990 ≈ 0.02` — они почти неразличимы, а весь отрезок до `1.0` занял выброс.
```

В sklearn это `MinMaxScaler` и `StandardScaler`. У них два шага: `fit` запоминает параметры (min/max или среднее/стд), `transform` применяет их.

```python
from sklearn.preprocessing import StandardScaler, MinMaxScaler

X = [[30, 1], [45, 2], [60, 5], [90, 9], [120, 3]]  # площадь, этаж

scaler = StandardScaler().fit(X)
print(scaler.mean_)
print(scaler.transform(X).round(2))

print(MinMaxScaler().fit_transform(X).round(2))
```

```tip
Деревья и случайный лес масштаб не волнует: они сравнивают значения с порогами, а порядок от масштабирования не меняется. Масштабировать нужно для kNN, линейных моделей, нейросетей и кластеризации.
```

## Категориальные признаки

«Район: центр / север / юг» — это слова, а модель ждёт числа. Первая мысль: центр = 0, север = 1, юг = 2. Но тогда модель решит, что юг «больше» севера в два раза, а это бессмыслица.

Правильнее **one-hot кодирование**: на каждую категорию свой столбец из 0 и 1, ровно одна единица в строке.

```python
districts = ["центр", "север", "юг", "центр", "север"]

categories = sorted(set(districts))
print(categories)

rows = [[1 if d == c else 0 for c in categories] for d in districts]
for d, row in zip(districts, rows):
    print(d, row)
```

В pandas это одна строка, `pd.get_dummies`, а в sklearn — `OneHotEncoder`:

```python
import pandas as pd
from sklearn.preprocessing import OneHotEncoder

df = pd.DataFrame({"район": ["центр", "север", "юг", "центр"], "площадь": [50, 70, 40, 90]})
print(pd.get_dummies(df, columns=["район"]).astype(int))

enc = OneHotEncoder(handle_unknown="ignore").fit(df[["район"]])
print(enc.categories_)
print(enc.transform(pd.DataFrame({"район": ["юг", "запад"]})).toarray())
```

Как энкодер поступает с незнакомой категорией, можно смоделировать вручную:

```predict
categories = ["юг", "центр"]
print([[int(v == c) for c in categories] for v in ["центр", "запад"]])
--- explain
Порядок столбцов задан списком `categories`: сначала `юг`, потом `центр`. «центр» даёт `[0, 1]`. Слова «запад» в списке нет, поэтому ни одно сравнение не сработало, и получилась строка из одних нулей `[0, 0]`.
```

Район «запад» энкодер не видел при обучении. С `handle_unknown="ignore"` он выдаст строку из нулей вместо ошибки. Список категорий определяется по обучающим данным и дальше не меняется.

```info
Если категории упорядочены по смыслу («низкий < средний < высокий»), можно закодировать их числами 0, 1, 2. Для неупорядоченных (город, цвет) используй one-hot.
```

## Пропуски

В реальных данных часть значений отсутствует: клиент не указал возраст, датчик сломался. Многие модели sklearn на `NaN` падают с ошибкой. Есть два пути: выбросить строки (теряем данные) или **заполнить** пропуски разумным значением: средним, медианой или самым частым.

```python
ages = [25, None, 31, 40, None, 28]

known = [a for a in ages if a is not None]
mean_age = sum(known) / len(known)
print("Среднее по известным:", mean_age)

filled = [mean_age if a is None else a for a in ages]
print(filled)
```

Считаем среднее только по известным значениям. Для данных с выбросами лучше медиана: она не так чувствительна к редким огромным значениям. В sklearn для этого есть `SimpleImputer`:

```python
import numpy as np
from sklearn.impute import SimpleImputer

X = np.array([[25, 50000], [np.nan, 62000], [31, np.nan], [40, 58000]])
imp = SimpleImputer(strategy="median").fit(X)
print(imp.statistics_.tolist())
print(imp.transform(X).tolist())
```

## Утечка данных

Это главная ловушка препроцессинга. **Утечка (data leakage)** — когда в обучение попадает информация из тестовых данных, которой в реальности не было бы. Оценка качества получается приукрашенной, а в бою модель работает хуже.

Типичный пример: посчитать среднее и стд по **всей** таблице, а потом разделить на train и test. Тогда параметры масштабирования «подсмотрели» тест.

Правильный порядок: сначала `train_test_split`, потом `fit` на обучающей части, а `transform` применяем и к train, и к test теми же параметрами.

```flow
Сырые данные | вся таблица `X`, `y`
Разбиение | `train_test_split` — до любого препроцессинга
fit на train | `scaler.fit(X_train)` запоминает среднее и стд
transform | теми же параметрами меняем и `X_train`, и `X_test`
Модель | обучение на train, оценка на test
```

```python
train = [10, 12, 11, 13, 14]
test = [30]

def fit_scaler(values):
    mean = sum(values) / len(values)
    std = (sum((v - mean) ** 2 for v in values) / len(values)) ** 0.5
    return mean, std

def transform(values, mean, std):
    return [(v - mean) / std for v in values]

mean, std = fit_scaler(train)
print("Параметры из train:", round(mean, 2), round(std, 2))
print("Test по параметрам train:", [round(v, 1) for v in transform(test, mean, std)])

leaky_mean, leaky_std = fit_scaler(train + test)
print("Test по параметрам всей таблицы:", [round(v, 1) for v in transform(test, leaky_mean, leaky_std)])
```

Во втором случае выброс из теста «подтянул» среднее и стд, и аномалия выглядит почти нормальной. Реальная модель при встрече с таким значением ничего подобного бы не знала.

```warn
Правило: любые «обучаемые» шаги (масштабирование, заполнение пропусков, кодирование категорий) делаются через `fit` только на train. На test вызываем лишь `transform`. Никогда не вызывай `fit` на тестовых данных.
```

Тот же принцип работает и в sklearn:

```python
from sklearn.preprocessing import StandardScaler
from sklearn.model_selection import train_test_split

X = [[v] for v in range(10, 20)]
X_train, X_test = train_test_split(X, test_size=0.3, random_state=0)

scaler = StandardScaler().fit(X_train)
print(scaler.transform(X_test).round(2))
```

```quiz
? Зачем нужен one-hot вместо кодов «центр=0, север=1, юг=2»?
- Чтобы данные занимали меньше памяти
+ Чтобы модель не считала, что между категориями есть порядок и расстояние
- Чтобы убрать пропуски
> Числовые коды неявно сообщают, что юг «дальше» центра и вдвое «больше» севера. One-hot делает категории равноправными.
```

```quiz
? Какая модель практически не зависит от масштаба признаков?
- kNN
- Логистическая регрессия
+ Дерево решений
> Дерево сравнивает значения с порогами: монотонное преобразование масштаба порядок не меняет. kNN считает расстояния, а линейные модели чувствительны к масштабу.
```

```quiz
? Где правильно считать среднее для масштабирования?
- По всей таблице до разбиения
- Отдельно по train и отдельно по test
+ По обучающей выборке, затем применить его и к train, и к test
> Параметры берутся только из train, иначе в обучение просочится информация о тесте. Тест обрабатывается теми же параметрами, что и train.
```

```order
# Порядок без утечки
Расставь строки так, чтобы среднее для масштабирования считалось только по обучающей части, а затем применялось к тесту. Программа печатает `12.0 [18.0]`.
--- lines
data = [10, 12, 11, 13, 14, 30]
train, test = data[:5], data[5:]
mean = sum(train) / len(train)
test_centered = [x - mean for x in test]
print(mean, test_centered)
--- explain
Сначала данные делятся на train и test, и только потом считается среднее — по одной обучающей части. Если посчитать среднее по всем шести числам, выброс `30` попал бы в параметры, и это была бы утечка.
```

```exercise
# Min-max масштабирование
Напиши функцию `min_max_scale(values)`: она возвращает новый список, где каждое значение приведено к отрезку от 0 до 1 по формуле `(x - min) / (max - min)`. Если все значения одинаковы (или список пуст), верни список нулей той же длины.
--- starter
def min_max_scale(values):
    return values
--- tests
assert min_max_scale([0, 5, 10]) == [0.0, 0.5, 1.0], "min_max_scale([0, 5, 10]) → [0.0, 0.5, 1.0]"
assert min_max_scale([10, 20]) == [0.0, 1.0], "Минимум становится 0, максимум 1"
r = min_max_scale([-5, 0, 5, 15])
assert [round(v, 2) for v in r] == [0.0, 0.25, 0.5, 1.0], "Работает с отрицательными числами"
assert min_max_scale([7, 7, 7]) == [0, 0, 0], "Одинаковые значения → нули (без деления на ноль)"
assert min_max_scale([]) == [], "Пустой список → пустой список"
data = [3, 1, 2]
min_max_scale(data)
assert data == [3, 1, 2], "Исходный список менять нельзя"
--- solution
def min_max_scale(values):
    if not values:
        return []
    lo, hi = min(values), max(values)
    if hi == lo:
        return [0] * len(values)
    return [(v - lo) / (hi - lo) for v in values]
--- hint
Найди `lo = min(values)` и `hi = max(values)`. Если они равны (или список пуст), верни нули. Иначе собери список `(v - lo) / (hi - lo)`.
```

```exercise
# Стандартизация без утечки
Напиши две функции. `fit_scaler(train)` возвращает кортеж `(среднее, стд)` по обучающим значениям (стд считай по формуле для всей выборки: корень из среднего квадрата отклонений). `apply_scaler(values, params)` возвращает список `(x - среднее) / стд` для каждого значения. Если `стд` равно нулю, все значения превращаются в `0`.
--- starter
def fit_scaler(train):
    pass

def apply_scaler(values, params):
    pass
--- tests
mean, std = fit_scaler([2, 4, 4, 4, 5, 5, 7, 9])
assert mean == 5 and std == 2, "Для [2, 4, 4, 4, 5, 5, 7, 9] среднее 5, стд 2"
assert apply_scaler([5, 7, 1], (5, 2)) == [0, 1, -2], "apply_scaler([5, 7, 1], (5, 2)) → [0, 1, -2]"
train = [10, 20, 30]
params = fit_scaler(train)
tr = apply_scaler(train, params)
assert abs(sum(tr)) < 1e-9, "Обучающие значения после стандартизации имеют среднее 0"
test = apply_scaler([40], params)
assert round(test[0], 3) == round((40 - 20) / (200 / 3) ** 0.5, 3), "Тест масштабируется параметрами train"
assert fit_scaler([1, 2, 3]) != fit_scaler([1, 2, 3, 100]), "Параметры зависят от переданных данных"
assert apply_scaler([3, 8], (4, 0)) == [0, 0], "Нулевой стд → нули"
--- solution
def fit_scaler(train):
    mean = sum(train) / len(train)
    var = sum((x - mean) ** 2 for x in train) / len(train)
    return mean, var ** 0.5

def apply_scaler(values, params):
    mean, std = params
    if std == 0:
        return [0] * len(values)
    return [(x - mean) / std for x in values]
--- hint
В `fit_scaler` посчитай среднее, потом дисперсию как среднее `(x - mean) ** 2` и возьми корень (`** 0.5`). `apply_scaler` распаковывает `mean, std = params` и применяет формулу к каждому значению.
```

```exercise
# One-hot кодирование
Напиши функцию `one_hot(values, categories)`: для каждого значения из `values` верни строку из 0 и 1 длиной `len(categories)`, где единица стоит на позиции своей категории. Если значения нет в `categories` (новая категория, которую не видели при обучении), строка состоит из одних нулей.
--- starter
def one_hot(values, categories):
    return []
--- tests
cats = ["a", "b", "c"]
assert one_hot(["a", "c"], cats) == [[1, 0, 0], [0, 0, 1]], "one_hot(['a', 'c'], ['a', 'b', 'c'])"
assert one_hot(["b", "b", "a"], cats) == [[0, 1, 0], [0, 1, 0], [1, 0, 0]], "Повторы кодируются одинаково"
assert one_hot(["z"], cats) == [[0, 0, 0]], "Неизвестная категория → одни нули"
assert one_hot([], cats) == [], "Пустой список → пустой результат"
assert one_hot(["центр", "юг"], ["юг", "центр"]) == [[0, 1], [1, 0]], "Порядок столбцов задаёт список categories"
assert one_hot(["x"], ["x"]) == [[1]], "Одна категория → один столбец"
--- solution
def one_hot(values, categories):
    return [[1 if v == c else 0 for c in categories] for v in values]
--- hint
Для каждого значения `v` собери строку `[1 if v == c else 0 for c in categories]`. Неизвестное значение ни с чем не совпадёт и даст нули само.
```

```exercise
# Подготовка данных без утечки
Напиши функцию `prepare(train, test)`. В списках лежат числа, а пропуски обозначены `None`. Шаги: 1) вычисли среднее по **известным** значениям `train`; 2) замени им все `None` и в `train`, и в `test`; 3) вычисли среднее и стд (по всей выборке) уже заполненного `train`; 4) стандартизуй оба списка этими параметрами. Верни кортеж `(train_ready, test_ready)`. Если у заполненного `train` стд равно 0, все значения становятся 0.
--- starter
def prepare(train, test):
    return train, test
--- tests
tr, te = prepare([2, None, 6], [None, 10])
# среднее известных = 4, train -> [2, 4, 6], mean 4, std sqrt(8/3)
std = (8 / 3) ** 0.5
assert [round(v, 4) for v in tr] == [round(-2 / std, 4), 0.0, round(2 / std, 4)], "train: пропуск заменён средним 4 и стандартизован"
assert [round(v, 4) for v in te] == [0.0, round(6 / std, 4)], "test: None → среднее train, затем те же параметры"
tr2, te2 = prepare([1, 3], [100, None])
assert [round(v, 4) for v in tr2] == [-1.0, 1.0], "[1, 3] → [-1, 1]"
assert [round(v, 4) for v in te2] == [98.0, 0.0], "Выброс в test не влияет на параметры"
tr3, te3 = prepare([5, 5, None], [7])
assert tr3 == [0, 0, 0] and te3 == [0], "Нулевой стд → нули"
a, b = prepare([1, 2, 3], [None])
assert round(b[0], 6) == 0.0, "Пропуск в test берёт среднее train"
--- solution
def prepare(train, test):
    known = [x for x in train if x is not None]
    fill = sum(known) / len(known)
    train = [fill if x is None else x for x in train]
    test = [fill if x is None else x for x in test]
    mean = sum(train) / len(train)
    std = (sum((x - mean) ** 2 for x in train) / len(train)) ** 0.5
    if std == 0:
        return [0] * len(train), [0] * len(test)
    return [(x - mean) / std for x in train], [(x - mean) / std for x in test]
--- hint
Среднее для заполнения берётся только из `train`, но применяется к обоим спискам. Затем `mean` и `std` считаются только по заполненному `train`, и по ним же стандартизуется `test`.
```
