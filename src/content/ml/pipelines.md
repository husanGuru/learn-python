---
title: "Пайплайны и подбор гиперпараметров"
xp: 35
minutes: 25
---

В прошлом уроке мы выучили правило: обучаемые шаги препроцессинга делаются только на train. Если шагов много (заполнить пропуски, закодировать категории, масштабировать, обучить модель), легко запутаться и ошибиться. Для этого есть **пайплайн** — цепочка шагов, которая ведёт себя как одна модель.

А ещё у моделей есть настройки (число соседей, глубина дерева), которые не выучиваются из данных, а задаются человеком. Это **гиперпараметры**. Их подбирают перебором, и этому посвящена вторая половина урока.

## Идея пайплайна

Пайплайн — это просто последовательность функций, где выход одной идёт на вход другой. На чистом Python идея выглядит так:

```python
def strip_spaces(text):
    return text.strip()

def to_lower(text):
    return text.lower()

def count_words(text):
    return len(text.split())

steps = [strip_spaces, to_lower, count_words]

value = "  Привет Большой МИР  "
for step in steps:
    value = step(value)
    print(step.__name__, "->", repr(value))
```

Порядок шагов важен: перестановка меняет результат. Проверь:

```predict
add = lambda x: x + 1
dbl = lambda x: x * 2

for steps in ([add, dbl], [dbl, add]):
    value = 5
    for step in steps:
        value = step(value)
    print(value)
--- explain
В первом пайплайне сначала `5 + 1 = 6`, потом `6 * 2 = 12`. Во втором сначала `5 * 2 = 10`, потом `10 + 1 = 11`. В ML так же: масштабирование после модели или заполнение пропусков после масштабирования дадут совсем другой (обычно неверный) результат.
```

В ML добавляется нюанс: у шагов есть состояние. Масштабер при `fit` запоминает среднее, а при `transform` применяет его. Пайплайн sklearn сам вызывает `fit` для каждого шага на train, а при `predict` только `transform`. Утечка в тест становится невозможной.

```python
from sklearn.datasets import load_iris
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.neighbors import KNeighborsClassifier
from sklearn.model_selection import train_test_split

X, y = load_iris(return_X_y=True)
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.3, random_state=0, stratify=y
)

pipe = Pipeline([
    ("scale", StandardScaler()),
    ("knn", KNeighborsClassifier(n_neighbors=5)),
])
pipe.fit(X_train, y_train)
print("Точность:", round(pipe.score(X_test, y_test), 3))
print("Среднее, выученное масштабером:", pipe.named_steps["scale"].mean_.round(2))
```

```flow
X_train, y_train | обучающие данные
Масштабер | `fit` запоминает среднее и стд, `transform` применяет их
Модель | `fit` учится на преобразованных данных
Новые данные | `X_test` проходят только `transform` масштабера
Предсказание | `predict` модели на преобразованных `X_test`
```

Пайплайн — это один объект с методами `fit`, `predict`, `score`. Его можно сохранить, передать коллеге или отдать в перебор параметров. Каждый шаг имеет имя, по нему можно достать внутренности через `named_steps`.

Если имена шагов придумывать лень, есть короткая запись `make_pipeline`: имена она сделает сама из названий классов.

```python
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.neighbors import KNeighborsClassifier

pipe = make_pipeline(StandardScaler(), KNeighborsClassifier())
for name, step in pipe.steps:
    print(name, "->", step)
```

```tip
Для таблиц с разными типами столбцов (числа и категории) в sklearn есть `ColumnTransformer`: он применяет к числовым столбцам масштабер, к категориальным one-hot, а потом склеивает результат. Его кладут первым шагом пайплайна.
```

## Кросс-валидация

Одна оценка на одном тестовом разбиении может оказаться случайно хорошей или плохой. **Кросс-валидация** делит обучающие данные на `k` частей (фолдов). Модель `k` раз обучается на `k-1` частях и проверяется на оставшейся. Итог — среднее по `k` оценкам, плюс видно разброс.

```python
from sklearn.datasets import load_iris
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.neighbors import KNeighborsClassifier
from sklearn.model_selection import train_test_split, cross_val_score

X, y = load_iris(return_X_y=True)
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.3, random_state=0, stratify=y
)

pipe = make_pipeline(StandardScaler(), KNeighborsClassifier(n_neighbors=5))
scores = cross_val_score(pipe, X_train, y_train, cv=5)
print(scores.round(3))
print("Среднее:", scores.mean().round(3))
```

Благодаря пайплайну масштабер внутри каждого фолда учится только на его обучающей части. Если бы мы масштабировали всю таблицу заранее, в каждый фолд просочилась бы информация о проверочной части.

Посмотрим на сами разбиения на чистом Python. Для 6 объектов и 3 фолдов:

```python
def kfold(n, k):
    indices = list(range(n))
    size = n // k
    for j in range(k):
        val = indices[j * size:(j + 1) * size]
        train = [i for i in indices if i not in val]
        yield train, val

for train, val in kfold(6, 3):
    print("train:", train, "val:", val)
```

Каждый объект ровно один раз побывал в проверке.

## Гиперпараметры и перебор по сетке

Чем отличаются параметры и гиперпараметры? **Параметры** модель находит сама при `fit` (коэффициенты регрессии, пороги дерева). **Гиперпараметры** задаёшь ты до обучения (`n_neighbors`, `max_depth`). Заранее неизвестно, какие значения лучше, поэтому их пробуют.

Самый простой способ — **перебор по сетке (grid search)**: составить все комбинации значений, для каждой оценить качество и взять лучшую.

```python
from itertools import product

grid = {
    "n_neighbors": [1, 3, 5],
    "weights": ["uniform", "distance"],
}

names = list(grid)
combos = [dict(zip(names, values)) for values in product(*grid.values())]
print(len(combos), "комбинаций")
for c in combos:
    print(c)
```

```predict
from itertools import product

combos = list(product([1, 3, 5], ["uniform", "distance"]))
print(len(combos), len(combos) * 5)
--- explain
`product` строит все пары значений: `3 × 2 = 6` комбинаций. При кросс-валидации на 5 фолдов каждую комбинацию обучают 5 раз, всего `6 * 5 = 30` обучений.
```

Число комбинаций растёт как произведение: 3 значения × 2 значения = 6, а три параметра по 5 значений дадут уже 125. Каждую комбинацию к тому же оценивают `k` раз при кросс-валидации. Сетку нужно делать осмысленной.

В sklearn перебор с кросс-валидацией делает `GridSearchCV`. Он принимает любую модель, в том числе пайплайн. Гиперпараметры шага пишутся как `имя_шага__параметр` (два подчёркивания):

```python
from sklearn.datasets import load_iris
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.neighbors import KNeighborsClassifier
from sklearn.model_selection import train_test_split, GridSearchCV

X, y = load_iris(return_X_y=True)
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.3, random_state=0, stratify=y
)

pipe = Pipeline([
    ("scale", StandardScaler()),
    ("knn", KNeighborsClassifier()),
])
param_grid = {
    "knn__n_neighbors": [1, 3, 5, 9, 15],
    "knn__weights": ["uniform", "distance"],
}

search = GridSearchCV(pipe, param_grid, cv=5)
search.fit(X_train, y_train)

print("Лучшие параметры:", search.best_params_)
print("Лучшая оценка на кросс-валидации:", round(search.best_score_, 3))
print("Точность на тесте:", round(search.score(X_test, y_test), 3))
```

После `fit` объект `search` сам переобучает лучшую модель на всём `X_train`, поэтому им можно сразу пользоваться как обычной моделью (`predict`, `score`).

```warn
Тестовую выборку в подборе гиперпараметров использовать нельзя. Подбор идёт только по кросс-валидации на train, а тест открывается один раз в конце для честной итоговой оценки. Иначе тест превращается в ещё одну обучающую выборку.
```

```info
Когда сетка слишком большая, используют `RandomizedSearchCV`: он пробует заданное число случайных комбинаций. Часто этого хватает, чтобы найти почти лучший вариант за малую долю времени.
```

```quiz
? Что из перечисленного является гиперпараметром?
- Коэффициенты линейной регрессии после `fit`
- Среднее, которое запомнил `StandardScaler`
+ Число соседей `n_neighbors` в kNN
> Гиперпараметр задаёт человек до обучения. Коэффициенты и среднее масштабера модель вычисляет из данных сама.
```

```quiz
? Как в `GridSearchCV` обратиться к параметру `max_depth` шага с именем `tree`?
- `tree.max_depth`
+ `tree__max_depth`
- `max_depth_tree`
> Имя шага и параметр разделяются двумя подчёркиваниями: `"tree__max_depth"`.
```

```quiz
? Сетка: 4 значения одного параметра и 5 значений другого, кросс-валидация на 3 фолда. Сколько раз обучится модель при переборе (без финального переобучения)?
- 9
- 20
+ 60
> Комбинаций 4 × 5 = 20, и каждую обучают 3 раза, итого 60.
```

```exercise bug
# Выбор лучшего параметра: найди баг
Функция `best_param(errors)` получает словарь `{параметр: ошибка}` и возвращает параметр с **наименьшей** ошибкой. При равенстве ошибок побеждает параметр, встреченный раньше. Для пустого словаря результат `None`. Сейчас выбирается не тот. Исправь функцию.
--- starter
def best_param(errors):
    best = None
    for param, err in errors.items():
        if best is None or err >= errors[best]:
            best = param
    return best
--- tests
assert best_param({1: 0.3, 3: 0.1, 5: 0.2}) == 3, "Наименьшая ошибка у параметра 3"
assert best_param({1: 0.1, 3: 0.1, 5: 0.4}) == 1, "Ничья: первый из лучших"
assert best_param({"a": 0.5}) == "a", "Один параметр"
assert best_param({5: 0.2, 1: 0.9, 3: 0.05}) == 3, "Порядок ключей не мешает"
assert best_param({}) is None, "Пустой словарь — None"
--- solution
def best_param(errors):
    best = None
    for param, err in errors.items():
        if best is None or err < errors[best]:
            best = param
    return best
--- hint
Лучший — тот, у кого ошибка меньше. Заменяй найденного лучшего только при строго меньшей ошибке, тогда при ничьей останется первый.
```

```exercise
# Сетка параметров
Напиши функцию `make_grid(params)`: на вход словарь вида `{"имя": [значения]}`, на выход список словарей со всеми комбинациями. Порядок: ключи берутся в порядке словаря, а последний ключ меняется быстрее всех (как у вложенных циклов). Для пустого словаря верни список с одним пустым словарём `[{}]`.
--- starter
def make_grid(params):
    return []
--- tests
assert make_grid({"a": [1, 2]}) == [{"a": 1}, {"a": 2}], "Один параметр → по комбинации на значение"
g = make_grid({"k": [1, 3], "w": ["u", "d"]})
assert g == [{"k": 1, "w": "u"}, {"k": 1, "w": "d"}, {"k": 3, "w": "u"}, {"k": 3, "w": "d"}], "Последний ключ меняется быстрее"
assert len(make_grid({"a": [1, 2, 3], "b": [1, 2], "c": [1, 2, 3, 4]})) == 24, "3 × 2 × 4 = 24 комбинации"
assert make_grid({}) == [{}], "Пустая сетка → одна пустая комбинация"
assert make_grid({"a": [], "b": [1]}) == [], "Если у параметра нет значений, комбинаций нет"
src = {"x": [1]}
make_grid(src)
assert src == {"x": [1]}, "Исходный словарь менять нельзя"
--- solution
def make_grid(params):
    combos = [{}]
    for name, values in params.items():
        combos = [dict(c, **{name: v}) for c in combos for v in values]
    return combos
--- hint
Начни со списка `[{}]`. Для каждого параметра замени список комбинаций на новый: для каждой старой комбинации и каждого значения добавь пару «имя: значение».
```

```exercise
# Мини-пайплайн
Напиши функцию `make_pipeline(*steps)`, которая принимает функции-шаги и возвращает новую функцию. Эта функция получает данные, по очереди пропускает их через все шаги (результат предыдущего идёт в следующий) и возвращает итог. Без шагов пайплайн возвращает данные без изменений.
--- starter
def make_pipeline(*steps):
    def run(data):
        return None
    return run
--- tests
inc = lambda x: x + 1
dbl = lambda x: x * 2
assert make_pipeline(inc, dbl)(3) == 8, "(3 + 1) * 2 = 8"
assert make_pipeline(dbl, inc)(3) == 7, "Порядок шагов важен: 3 * 2 + 1 = 7"
assert make_pipeline()(42) == 42, "Пустой пайплайн ничего не меняет"
clean = make_pipeline(str.strip, str.lower, str.split)
assert clean("  Привет МИР ") == ["привет", "мир"], "Работает не только с числами"
p = make_pipeline(sorted, lambda xs: xs[:2])
assert p([5, 1, 4, 2]) == [1, 2], "Шаги получают результат предыдущего"
assert p([9, 8, 7]) == [7, 8], "Пайплайн можно вызывать много раз"
--- solution
def make_pipeline(*steps):
    def run(data):
        for step in steps:
            data = step(data)
        return data
    return run
--- hint
Внутри `run` пройди циклом по `steps` и на каждом шаге делай `data = step(data)`. В конце верни `data`.
```

```exercise
# Фолды кросс-валидации
Напиши функцию `kfold_indices(n, k)`. Она делит индексы `0..n-1` на `k` подряд идущих фолдов и возвращает список из `k` пар `(train, val)`: `val` содержит индексы фолда, `train` — все остальные, оба списка по возрастанию. Размеры фолдов отличаются не больше чем на 1, при этом первые `n % k` фолдов на один элемент больше (например, при `n=7`, `k=3` размеры 3, 2, 2). Если `k` больше `n` или `k < 2`, верни пустой список.
--- starter
def kfold_indices(n, k):
    return []
--- tests
assert kfold_indices(6, 3) == [([2, 3, 4, 5], [0, 1]), ([0, 1, 4, 5], [2, 3]), ([0, 1, 2, 3], [4, 5])], "kfold_indices(6, 3)"
r = kfold_indices(7, 3)
assert [len(v) for _, v in r] == [3, 2, 2], "Размеры фолдов при n=7, k=3: 3, 2, 2"
assert r[0] == ([3, 4, 5, 6], [0, 1, 2]), "Первый фолд проверки: 0, 1, 2"
for tr, va in r:
    assert sorted(tr + va) == list(range(7)), "train и val вместе дают все индексы"
    assert not set(tr) & set(va), "train и val не пересекаются"
all_val = sorted(i for _, v in kfold_indices(10, 4) for i in v)
assert all_val == list(range(10)), "Каждый объект ровно раз оказывается в проверке"
assert kfold_indices(3, 5) == [], "k > n → пустой список"
assert kfold_indices(5, 1) == [], "k < 2 → пустой список"
assert len(kfold_indices(5, 5)) == 5, "k = n (leave-one-out) → 5 фолдов"
--- solution
def kfold_indices(n, k):
    if k < 2 or k > n:
        return []
    base, extra = divmod(n, k)
    folds = []
    start = 0
    for j in range(k):
        size = base + (1 if j < extra else 0)
        val = list(range(start, start + size))
        train = [i for i in range(n) if i < start or i >= start + size]
        folds.append((train, val))
        start += size
    return folds
--- hint
`divmod(n, k)` даёт базовый размер фолда и остаток. Идём по фолдам со сдвигом `start`: фолд `j` занимает `size` индексов, где `size` на 1 больше базового для первых `extra` фолдов.
```

```exercise
# Свой GridSearch
Напиши функцию `grid_search(params, model, X, y, k)`. `params` — словарь `{"имя": [значения]}`. `model(p, X_train, y_train, X_val)` — функция, которая принимает словарь параметров `p`, обучающие данные и объекты проверки, а возвращает список предсказаний для `X_val`. Для каждой комбинации параметров (ключи в порядке словаря, последний меняется быстрее всех) оцени среднюю MAE (среднюю абсолютную ошибку) по `k` фолдам. Фолд `j` проверочный для объектов с индексами `i`, у которых `i % k == j`, а остальные идут в обучение. Верни кортеж `(лучшие_параметры, лучшая_средняя_MAE)`. При равенстве побеждает комбинация, встреченная раньше.
--- starter
def grid_search(params, model, X, y, k):
    return None
--- tests
# модель-константа: предсказывает параметр c, данные не использует
const = lambda p, Xt, yt, Xv: [p["c"]] * len(Xv)
X = [[0]] * 6
y = [1, 2, 3, 4, 5, 6]
best, score = grid_search({"c": [1, 3, 5]}, const, X, y, 3)
assert best == {"c": 3}, "Для y = 1..6 лучшая константа из [1, 3, 5] — это 3"
assert abs(score - 1.5) < 1e-9, "MAE при c=3 равна (2+1+0+1+2+3)/6 = 1.5"

# модель использует обучающую часть: среднее y, умноженное на scale
mean_model = lambda p, Xt, yt, Xv: [p["scale"] * sum(yt) / len(yt)] * len(Xv)
best, score = grid_search({"scale": [0.5, 2, 1]}, mean_model, [[0]] * 4, [10, 10, 10, 10], 2)
assert best == {"scale": 1} and score == 0, "Для одинаковых y лучшее scale = 1 с нулевой ошибкой"

# два параметра: смещение и знак, проверяем порядок и ничью
two = lambda p, Xt, yt, Xv: [p["a"] + p["b"]] * len(Xv)
best, score = grid_search({"a": [0, 5], "b": [0, 5]}, two, [[0]] * 4, [5, 5, 5, 5], 2)
assert best == {"a": 0, "b": 5}, "При ничьей (0+5 и 5+0) выигрывает комбинация, встреченная раньше"
assert score == 0, "Ошибка лучшей комбинации равна 0"

# модель действительно видит только обучающие данные фолда
seen = []
def spy(p, Xt, yt, Xv):
    seen.append((len(Xt), len(Xv)))
    return [0] * len(Xv)
grid_search({"z": [1]}, spy, [[i] for i in range(6)], [0] * 6, 3)
assert seen == [(4, 2)] * 3, "На каждом из 3 фолдов: 4 объекта на обучение и 2 на проверку"
--- solution
def grid_search(params, model, X, y, k):
    combos = [{}]
    for name, values in params.items():
        combos = [dict(c, **{name: v}) for c in combos for v in values]
    best = None
    best_score = None
    for p in combos:
        errors = []
        for j in range(k):
            val = [i for i in range(len(X)) if i % k == j]
            tr = [i for i in range(len(X)) if i % k != j]
            preds = model(p, [X[i] for i in tr], [y[i] for i in tr], [X[i] for i in val])
            mae = sum(abs(preds[n] - y[i]) for n, i in enumerate(val)) / len(val)
            errors.append(mae)
        score = sum(errors) / k
        if best_score is None or score < best_score:
            best, best_score = p, score
    return best, best_score
--- hint
Сначала собери все комбинации (как в `make_grid`). Для каждой пройди по фолдам `j` в `range(k)`, раздели индексы по `i % k == j`, вызови `model`, посчитай MAE и усредни. Обновляй лучший результат только при строго меньшей ошибке: так при ничьей останется первая комбинация.
```
