---
title: "Обучающая и тестовая выборки"
xp: 30
minutes: 18
---

Представь студента, который выучил наизусть ответы к прошлогоднему билету. На том же билете он получит пятёрку, а на новом задаче растеряется. С моделями то же самое: важно не то, насколько хорошо она знает **уже виденные** данные, а то, как справится с **новыми**.

Поэтому данные делят на две части:

- **обучающая выборка (train)** — на ней модель учится (`fit`);
- **тестовая выборка (test)** — модель её никогда не видела, на ней мы честно проверяем качество.

```flow
Данные | таблица признаков `X` и ответов `y`
Разбиение | `train_test_split(X, y, test_size=0.2, random_state=42)`
Обучение | `model.fit(X_train, y_train)` — тест не трогаем
Предсказание | `model.predict(X_test)`
Метрика | сравнить с `y_test`: точность, ошибка, R²
```

## Делим данные вручную

Идея простая: перемешать и отрезать кусок. Перемешивать нужно обязательно: данные часто отсортированы (по дате, по классу), и без этого в тест попадёт «не тот» кусок.

```python
import random

data = list(range(10))
random.seed(1)          # фиксируем случайность, чтобы результат повторялся
random.shuffle(data)

n_test = int(len(data) * 0.3)
test = data[:n_test]
train = data[n_test:]
print("train:", train)
print("test: ", test)
```

Что будет, если не перемешать? Проверь на данных, отсортированных по классу:

```predict
labels = [0] * 6 + [1] * 4
test = labels[-3:]
train = labels[:-3]
print(test)
print(train.count(1))
--- explain
Данные отсортированы: сначала шесть нулей, потом четыре единицы. Последние три элемента — это одни единицы, поэтому тест состоит из единственного класса. В train осталась всего одна единица, и модель почти ничего не знает про этот класс. Поэтому перед разрезанием данные перемешивают.
```

## train_test_split из sklearn

То же самое делает готовая функция. Она сразу делит и признаки `X`, и ответы `y`, сохраняя соответствие строк:

```python
from sklearn.model_selection import train_test_split

X = [[i] for i in range(10)]
y = [i * 2 for i in range(10)]

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.3, random_state=42
)
print(len(X_train), len(X_test))
print(X_test, y_test)
```

`random_state` — это то же «зерно» случайности: с ним разбиение одинаковое при каждом запуске, и результаты экспериментов можно сравнивать.

```tip
Типичные пропорции: 80/20 или 75/25. Для классификации с редким классом добавь `stratify=y` — тогда доли классов в train и test будут одинаковыми.
```

## Переобучение

Модель с большой «памятью» может не выучить закономерность, а просто запомнить обучающие примеры вместе со случайным шумом. Это **переобучение**. Классический пример — kNN с `k=1`: на обучающих данных каждая точка сама себе ближайший сосед, поэтому ошибок нет вообще.

```python
from sklearn.datasets import make_moons
from sklearn.model_selection import train_test_split
from sklearn.neighbors import KNeighborsClassifier

X, y = make_moons(n_samples=200, noise=0.35, random_state=0)
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.3, random_state=0
)

model = KNeighborsClassifier(n_neighbors=1).fit(X_train, y_train)
print("train:", round(model.score(X_train, y_train), 2))
print("test: ", round(model.score(X_test, y_test), 2))
```

На обучающих данных точность 1.0, на тестовых заметно ниже. Эта разница и есть сигнал переобучения.

## Сложность модели: недообучение и переобучение

Слишком простая модель **недообучается** (плохо и на train, и на test), слишком сложная — **переобучается** (отлично на train, плохо на test). Нужна золотая середина. Посмотрим, как меняется картина с ростом `k`:

```python
from sklearn.datasets import make_moons
from sklearn.model_selection import train_test_split
from sklearn.neighbors import KNeighborsClassifier

X, y = make_moons(n_samples=200, noise=0.35, random_state=0)
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.3, random_state=0
)

for k in [1, 5, 15, 45, 140]:
    m = KNeighborsClassifier(n_neighbors=k).fit(X_train, y_train)
    print(k, round(m.score(X_train, y_train), 2), round(m.score(X_test, y_test), 2))
```

При `k=1` разрыв максимален, при `k=140` (то есть почти весь train) модель слишком грубая и теряет качество на обеих выборках.

```warn
Тестовую выборку нельзя использовать для выбора модели «по ходу дела»: если ты десять раз подгонял настройки под test, он перестал быть честным. Для подбора настроек берут отдельную часть данных или кросс-валидацию.
```

## Кросс-валидация на пальцах

Один раз разделить данные — значит довериться случаю: вдруг в тест попали самые лёгкие примеры? Чтобы снизить зависимость от удачного разбиения, используют **k-fold кросс-валидацию**:

1. Делим данные на `k` равных частей (фолдов).
2. По очереди берём каждую часть как тест, а остальные как train.
3. Обучаем `k` раз, получаем `k` оценок и усредняем.

Вот сама механика на индексах:

```python
n = 10
k = 5
fold_size = n // k

for i in range(k):
    test_idx = list(range(i * fold_size, (i + 1) * fold_size))
    train_idx = [j for j in range(n) if j not in test_idx]
    print("фолд", i, "тест:", test_idx, "train:", train_idx)
```

Если `n` не делится на `k`, размеры фолдов отличаются на единицу:

```predict
n = 7
k = 3
sizes = [n // k + (1 if i < n % k else 0) for i in range(k)]
print(sizes, sum(sizes))
--- explain
`7 // 3 = 2`, а остаток `7 % 3 = 1` раздаётся по одному первым фолдам: первый получает лишний объект. Получается `[3, 2, 2]`, и в сумме снова `7` — каждый объект попадает ровно в один тестовый фолд.
```

Каждый объект побывал в тесте ровно один раз. А в sklearn всё это одной строкой:

```python
from sklearn.datasets import make_moons
from sklearn.model_selection import cross_val_score
from sklearn.neighbors import KNeighborsClassifier

X, y = make_moons(n_samples=200, noise=0.35, random_state=0)
scores = cross_val_score(KNeighborsClassifier(n_neighbors=15), X, y, cv=5)
print(scores.round(2))
print("среднее:", round(scores.mean(), 3))
```

Разброс между фолдами тоже полезен: он показывает, насколько оценка устойчива.

```info
Кросс-валидация в `k` раз дороже одного обучения. Для больших данных и тяжёлых моделей часто хватает обычного train/test.
```

```quiz
? Модель показывает точность 0.99 на обучающих данных и 0.70 на тестовых. Что это, скорее всего?
- Недообучение
+ Переобучение
- Идеальная модель
> Большой разрыв между train и test говорит о том, что модель запомнила обучающие примеры, а обобщить не смогла.
```

```quiz
? Зачем в `train_test_split` задают `random_state`?
- Чтобы модель училась быстрее
+ Чтобы разбиение было одинаковым при каждом запуске
- Чтобы тест получился больше train
> Это зерно генератора случайных чисел. Без него каждый запуск даёт новое разбиение, и результаты нельзя честно сравнивать.
```

```quiz
? Сколько раз каждый объект попадает в тестовую часть при 5-fold кросс-валидации?
- Пять
- Ни разу
+ Один
> Данные делятся на 5 непересекающихся частей, и каждая ровно один раз служит тестом.
```

```exercise bug
# Утечка при масштабировании: найди баг
Функция `minmax_split(values, n_train)` делит числа на train (первые `n_train`) и test (остальные) и приводит их к отрезку `[0, 1]` формулой `(v - lo) / (hi - lo)`. Минимум `lo` и максимум `hi` должны определяться **только по train**, а тест масштабируется теми же числами — иначе информация из теста «утекает» в обучение. Если в train все числа равны, верни нули для обоих списков. Сейчас границы считаются по всем данным. Исправь функцию.
--- starter
def minmax_split(values, n_train):
    lo, hi = min(values), max(values)
    scaled = [(v - lo) / (hi - lo) for v in values]
    return scaled[:n_train], scaled[n_train:]
--- tests
assert minmax_split([0, 10, 20, 40], 3) == ([0.0, 0.5, 1.0], [2.0]), "Границы по train (0 и 20): тест 40 выходит за 1.0"
assert minmax_split([1, 2, 3, 4, 5], 2) == ([0.0, 1.0], [2.0, 3.0, 4.0]), "train [1, 2]: lo=1, hi=2"
assert minmax_split([5, 5, 5, 7], 3) == ([0.0, 0.0, 0.0], [0.0]), "В train все равны — нули, без деления на ноль"
assert minmax_split([4, 8, 6], 3) == ([0.0, 1.0, 0.5], []), "Пустой тест"
--- solution
def minmax_split(values, n_train):
    train, test = values[:n_train], values[n_train:]
    lo, hi = min(train), max(train)
    span = hi - lo
    if span == 0:
        return [0.0] * len(train), [0.0] * len(test)
    return [(v - lo) / span for v in train], [(v - lo) / span for v in test]
--- hint
Сначала раздели список на `train` и `test`, потом считай `min` и `max` только по `train`. Не забудь случай нулевого размаха.
```

```exercise
# Свой train/test split
Напиши функцию `split(data, test_size, seed)`. Она копирует список, перемешивает копию через `random.Random(seed).shuffle(...)` и возвращает кортеж `(train, test)`. В `test` попадают первые `int(len(data) * test_size)` элементов перемешанного списка, в `train` — остальные. Исходный список менять нельзя.
--- starter
import random

def split(data, test_size, seed):
    pass
--- tests
src = list(range(20))
copy = list(src)
train, test = split(src, 0.25, 1)
assert src == copy, "Исходный список менять нельзя"
assert len(test) == 5 and len(train) == 15, "20 элементов и test_size=0.25: 5 в test, 15 в train"
assert sorted(train + test) == copy, "Все элементы должны попасть в train или test ровно по одному разу"
assert set(train).isdisjoint(test), "train и test не должны пересекаться"
assert split(src, 0.25, 1) == (train, test), "С тем же seed разбиение должно повторяться"
assert split(src, 0.25, 2) != (train, test), "С другим seed разбиение должно отличаться"
tr, te = split(["a", "b", "c"], 0.0, 0)
assert te == [] and sorted(tr) == ["a", "b", "c"], "test_size=0: тест пустой"
tr, te = split(list(range(7)), 0.5, 3)
assert len(te) == 3 and len(tr) == 4, "int(7 * 0.5) = 3 элемента в test"
--- solution
import random

def split(data, test_size, seed):
    items = list(data)
    random.Random(seed).shuffle(items)
    n_test = int(len(items) * test_size)
    return items[n_test:], items[:n_test]
--- hint
Сделай `items = list(data)`, перемешай `items`, посчитай `n_test` и верни `items[n_test:], items[:n_test]`.
```

```exercise
# Диагноз по оценкам
Напиши функцию `diagnose(train_score, test_score)`. Если `train_score < 0.6`, верни `"недообучение"` (модель слаба даже на обучающих данных). Иначе, если разница `train_score - test_score` больше `0.15`, верни `"переобучение"`. Во всех остальных случаях верни `"норма"`.
--- starter
def diagnose(train_score, test_score):
    pass
--- tests
assert diagnose(0.99, 0.70) == "переобучение", "0.99 и 0.70: разрыв большой"
assert diagnose(0.90, 0.85) == "норма", "0.90 и 0.85: разрыв маленький"
assert diagnose(0.50, 0.48) == "недообучение", "0.50 и 0.48: плохо и на train"
assert diagnose(0.55, 0.20) == "недообучение", "Если train < 0.6, это недообучение, даже при большом разрыве"
assert diagnose(0.80, 0.60) == "переобучение", "0.80 и 0.60: разрыв 0.2"
assert diagnose(0.60, 0.60) == "норма", "train ровно 0.6 — уже не недообучение"
assert diagnose(1.0, 1.0) == "норма", "Идеально и там и там"
assert diagnose(0.80, 0.90) == "норма", "На тесте лучше, чем на train — это не переобучение"
--- solution
def diagnose(train_score, test_score):
    if train_score < 0.6:
        return "недообучение"
    if train_score - test_score > 0.15:
        return "переобучение"
    return "норма"
--- hint
Три проверки подряд с ранним `return`: сначала `train_score < 0.6`, затем разрыв, в конце `"норма"`.
```

```exercise
# Фолды для кросс-валидации
Напиши функцию `k_fold(n, k)`, которая возвращает список из `k` пар `(train_idx, test_idx)` для данных из `n` объектов с индексами `0..n-1`. Тестовые части идут подряд без перемешивания; если `n` не делится на `k`, первые `n % k` фолдов на один объект больше. Индексы в каждом списке по возрастанию.
--- starter
def k_fold(n, k):
    return []
--- tests
folds = k_fold(10, 5)
assert len(folds) == 5, "Должно быть k фолдов"
assert folds[0] == ([2, 3, 4, 5, 6, 7, 8, 9], [0, 1]), "Первый фолд для n=10, k=5"
assert folds[4] == ([0, 1, 2, 3, 4, 5, 6, 7], [8, 9]), "Последний фолд для n=10, k=5"
folds = k_fold(7, 3)
assert [len(t) for _, t in folds] == [3, 2, 2], "n=7, k=3: размеры тестов 3, 2, 2"
assert folds[1] == ([0, 1, 2, 5, 6], [3, 4]), "Второй фолд для n=7, k=3"
seen = sorted(i for _, t in folds for i in t)
assert seen == list(range(7)), "Каждый объект ровно один раз в тесте"
for tr, te in folds:
    assert sorted(tr + te) == list(range(7)), "train и test вместе дают все объекты"
    assert set(tr).isdisjoint(te), "train и test не пересекаются"
assert k_fold(4, 4)[2] == ([0, 1, 3], [2]), "k = n: по одному объекту в тесте"
--- solution
def k_fold(n, k):
    folds = []
    start = 0
    for i in range(k):
        size = n // k + (1 if i < n % k else 0)
        test = list(range(start, start + size))
        train = [j for j in range(n) if j < start or j >= start + size]
        folds.append((train, test))
        start += size
    return folds
--- hint
Размер i-го фолда: `n // k`, плюс 1, если `i < n % k`. Веди переменную `start`, с которой начинается очередной тест, и после каждого фолда сдвигай её на размер.
```

```exercise
# Кросс-валидация «самой частой метки»
Простейшая модель всегда предсказывает самый частый класс из обучающей части (при ничьей — класс с меньшим значением). Напиши функцию `cv_accuracy(labels, k)`: разбей индексы на `k` подряд идущих фолдов (первые `len(labels) % k` фолдов на один объект больше), для каждого фолда определи самый частый класс по остальным объектам, посчитай долю верных ответов на тестовом фолде и верни среднее по фолдам, округлённое `round(..., 3)`.
--- starter
def cv_accuracy(labels, k):
    return 0.0
--- tests
assert cv_accuracy([1, 1, 1, 1, 1, 1], 3) == 1.0, "Один класс: всегда угадываем"
assert cv_accuracy([0, 0, 1, 1], 2) == 0.0, "[0,0,1,1], k=2: в train всегда другой класс, точность 0"
assert cv_accuracy([0, 0, 0, 1], 4) == 0.75, "Три фолда угадываем, один нет"
assert cv_accuracy([0, 1, 0, 1, 0, 1, 0, 1], 4) == 0.5, "Классы поровну: при ничьей берём меньший (0), тогда точность 0.5"
assert cv_accuracy([1, 1, 0, 1, 1, 0, 1, 1, 1, 0], 5) == 0.7, "Пример из десяти объектов"
assert cv_accuracy([2, 2, 2, 5, 5, 2, 2], 3) == 0.667, "n=7, k=3: размеры тестов 3, 2, 2"
--- solution
def cv_accuracy(labels, k):
    n = len(labels)
    scores = []
    start = 0
    for i in range(k):
        size = n // k + (1 if i < n % k else 0)
        test = labels[start:start + size]
        train = labels[:start] + labels[start + size:]
        counts = {}
        for c in train:
            counts[c] = counts.get(c, 0) + 1
        best = min(counts, key=lambda c: (-counts[c], c))
        scores.append(sum(1 for c in test if c == best) / len(test))
        start += size
    return round(sum(scores) / len(scores), 3)
--- hint
Для каждого фолда собери `train` как срез до теста плюс срез после. Частоты посчитай словарём, а лучший класс выбери через `min(counts, key=lambda c: (-counts[c], c))`.
```
