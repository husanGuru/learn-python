---
title: "Классификация"
xp: 30
minutes: 18
---

Спам или не спам? Вернёт клиент кредит или нет? Какой это цветок? Во всех этих вопросах ответ — не число, а **категория** (класс). Такая задача называется классификацией. Два класса — бинарная классификация, больше — многоклассовая.

Интерфейс в sklearn тот же: `fit`, `predict`. Разберём два простых и популярных метода.

## k ближайших соседей (kNN)

Идея почти житейская: «скажи, кто твои соседи, и я скажу, кто ты». Чтобы классифицировать точку, находим `k` ближайших обучающих объектов и смотрим, какой класс среди них победил голосованием.

```python
from sklearn.neighbors import KNeighborsClassifier

# часы учёбы, часы сна
X = [[1, 4], [2, 5], [1, 8], [2, 3], [6, 7], [7, 8], [8, 6], [6, 8]]
y = ["не сдал"] * 4 + ["сдал"] * 4

model = KNeighborsClassifier(n_neighbors=3).fit(X, y)
print(model.predict([[7, 7], [1, 6], [4, 6]]))
print(model.classes_)
print(model.predict_proba([[4, 6]]).round(2))
```

`predict_proba` показывает доли голосов: порядок столбцов такой же, как в `classes_`. Это уверенность модели.

Число соседей `k` меняет поведение. Одна случайная ошибка в данных при `k=1` портит прогноз в своей окрестности, а большее `k` её «переголосовывает»:

```python
from sklearn.neighbors import KNeighborsClassifier

X = [[1], [2], [3], [4], [5], [11], [12], [13]]
y = [0, 0, 1, 0, 0, 1, 1, 1]   # объект 3 помечен «странно»

for k in [1, 3, 5]:
    model = KNeighborsClassifier(n_neighbors=k).fit(X, y)
    print(k, model.predict([[3.1]])[0])
```

Смоделируем голосование вручную: что ответят соседи при разных `k`?

```predict
data = [(1, 0), (2, 0), (3, 1), (4, 0), (5, 0)]
x = 3.1
ordered = sorted(data, key=lambda p: abs(p[0] - x))
for k in [1, 3]:
    votes = [label for _, label in ordered[:k]]
    print(k, max([0, 1], key=votes.count))
--- explain
Ближе всего к `3.1` лежит точка `3` с «странной» меткой `1`: при `k = 1` отвечает она одна. При `k = 3` добавляются точки `4` и `2` с метками `0` — два голоса против одного, и «странность» переголосована.
```

Для двух классов бери нечётное `k`, чтобы не было ничьих. А если `k` равно размеру всей выборки, модель всегда отвечает самым частым классом.

## Масштаб признаков

kNN меряет расстояния. Если один признак измеряется в сотнях тысяч, а другой в годах, первый полностью заглушит второй:

```python
from sklearn.neighbors import KNeighborsClassifier
import numpy as np

# доход, возраст
X = np.array([[50000, 20], [52000, 22], [50500, 60], [53000, 65]])
y = ["молодой", "молодой", "старший", "старший"]
new = np.array([[50400, 21]])

print(KNeighborsClassifier(1).fit(X, y).predict(new))

scale = np.array([1000, 10])
print(KNeighborsClassifier(1).fit(X / scale, y).predict(new / scale))
```

Без масштабирования 21-летний оказался «старшим» только из-за близкого дохода.

```warn
Для методов, основанных на расстояниях, приводи признаки к сопоставимому масштабу — и новые объекты преобразуй точно так же, как обучающие.
```

## Логистическая регрессия

Несмотря на название, это **классификатор**. Она считает ту же взвешенную сумму, что и линейная регрессия, а потом «сжимает» её в вероятность от 0 до 1 функцией-сигмоидой.

```python
import numpy as np

def sigmoid(z):
    return 1 / (1 + np.exp(-z))

for z in [-5, -1, 0, 1, 5]:
    print(z, round(float(sigmoid(z)), 3))
```

Если вероятность класса 1 больше 0.5, модель отвечает 1:

```python
from sklearn.linear_model import LogisticRegression

hours = [[1], [2], [3], [4], [5], [6], [7], [8]]
passed = [0, 0, 0, 0, 1, 1, 1, 1]

model = LogisticRegression().fit(hours, passed)
for h in [2, 4.5, 7]:
    p = model.predict_proba([[h]])[0, 1]
    print(h, "ч → вероятность сдать", round(float(p), 2))
```

```predict
probs = [0.9, 0.4, 0.15, 0.6]
for threshold in [0.5, 0.2]:
    print(threshold, [int(p > threshold) for p in probs])
--- explain
При пороге `0.5` положительными считаются `0.9` и `0.6`. Когда порог снижен до `0.2`, к ним добавляется `0.4`, а `0.15` всё равно слишком мала. Порог — это ручка, которой настраивают баланс между пропусками и ложными тревогами.
```

```tip
Порог 0.5 — не закон. Если пропустить болезнь гораздо опаснее ложной тревоги, берут порог пониже, например 0.2, и сравнивают с ним `predict_proba`.
```

## Несколько классов

Обе модели умеют это из коробки. Посчитать долю верных ответов можно методом `score`:

```python
from sklearn.datasets import make_blobs
from sklearn.neighbors import KNeighborsClassifier

X, y = make_blobs(n_samples=150, centers=3, cluster_std=1.0, random_state=7)
model = KNeighborsClassifier(n_neighbors=5).fit(X, y)

print("Классы:", model.classes_)
print("Доля верных:", round(model.score(X, y), 3))
```

Здесь мы проверяем модель на тех же данных, на которых учили. Это слишком лестная оценка — как правильно, разберём в следующем уроке.

```quiz
? Среди 5 соседей точки: 3 кота и 2 собаки. Что ответит kNN с `k=5`?
+ Кот
- Собака
- Ошибку: соседи должны совпадать
> Побеждает большинство. `predict_proba` покажет 0.6 за кота и 0.4 за собаку.
```

```quiz
? Для чего нужна логистическая регрессия?
- Чтобы предсказывать цены
+ Чтобы определять класс и его вероятность
- Чтобы искать пропуски в данных
> Название историческое: внутри есть регрессия, но результат — вероятность класса.
```

```quiz
? Признаки: рост в метрах и зарплата в сумах. Что произойдёт с kNN без масштабирования?
- Оба признака повлияют одинаково
+ Зарплата почти полностью определит расстояние
- sklearn сам всё отмасштабирует
> Разница в зарплатах измеряется миллионами, а в росте — долями единицы. sklearn ничего не масштабирует автоматически.
```

```order
# От баллов к классам
Расставь строки так, чтобы программа превратила сырые оценки в вероятности сигмоидой, затем в метки 0/1 по порогу 0.5 и напечатала `[0, 1, 1]`.
--- lines
import math
def sigmoid(z):
    return 1 / (1 + math.exp(-z))
scores = [-2, 0.5, 3]
probs = [sigmoid(z) for z in scores]
labels = [1 if p > 0.5 else 0 for p in probs]
print(labels)
--- explain
Импорт и функция идут первыми, потом данные. Вероятности можно посчитать только по готовым `scores`, а метки — только по готовым вероятностям. Так же устроена логистическая регрессия: сумма с весами, сигмоида, порог.
```

```exercise
# Голосование соседей
Напиши свой kNN для одного признака без sklearn: `knn_predict(xs, labels, x, k)` находит `k` значений из `xs`, ближайших к `x`, и возвращает самую частую метку среди них. Считай, что ничьих по голосам и расстояниям нет.
--- starter
def knn_predict(xs, labels, x, k):
    return labels[0]
--- tests
xs = [1, 2, 3, 10, 11, 12]
labels = ["a", "a", "a", "b", "b", "b"]
assert knn_predict(xs, labels, 2.4, 3) == "a", "Рядом с 2.4 живут «a»"
assert knn_predict(xs, labels, 10.4, 3) == "b", "Рядом с 10.4 живут «b»"
assert knn_predict([5, 1, 9], ["x", "y", "z"], 8, 1) == "z", "k = 1 — метка ближайшего, порядок данных произвольный"
assert knn_predict([1, 2, 3, 4, 5], [0, 0, 1, 0, 0], 3.1, 1) == 1, "При k = 1 решает один сосед"
assert knn_predict([1, 2, 3, 4, 5], [0, 0, 1, 0, 0], 3.1, 3) == 0, "При k = 3 большинство перевешивает"
assert "sklearn" not in _code, "Напиши без sklearn"
--- solution
from collections import Counter

def knn_predict(xs, labels, x, k):
    pairs = sorted(zip(xs, labels), key=lambda p: abs(p[0] - x))
    votes = Counter(label for _, label in pairs[:k])
    return votes.most_common(1)[0][0]
--- hint
Отсортируй пары `(значение, метка)` по `abs(значение - x)`, возьми первые `k` и посчитай метки через `Counter`.
```

```exercise
# Сортировщик фруктов
Напиши функцию `classify_fruits(X_train, y_train, X_new, k)`: обучи `KNeighborsClassifier` с `k` соседями и верни обычный список предсказанных меток для `X_new`. Если `k` больше числа обучающих объектов, используй все объекты.
--- starter
from sklearn.neighbors import KNeighborsClassifier

def classify_fruits(X_train, y_train, X_new, k):
    return []
--- tests
X = [[150, 7], [170, 8], [160, 7], [10, 2], [12, 2]]
y = ["яблоко", "яблоко", "яблоко", "вишня", "вишня"]
r = classify_fruits(X, y, [[155, 7], [11, 2]], 1)
assert r == ["яблоко", "вишня"], "Предсказания для двух новых фруктов"
assert isinstance(r, list), "Нужен обычный список (используй .tolist())"
assert classify_fruits(X, y, [[11, 2]], 3) == ["вишня"], "k = 3: два соседа из трёх — вишни"
assert classify_fruits(X, y, [[11, 2]], 100) == ["яблоко"], "k больше выборки — голосуют все, яблок больше"
assert classify_fruits([[0], [1], [9]], ["low", "low", "high"], [[8]], 1) == ["high"], "Работает на других данных"
--- solution
from sklearn.neighbors import KNeighborsClassifier

def classify_fruits(X_train, y_train, X_new, k):
    model = KNeighborsClassifier(n_neighbors=min(k, len(X_train)))
    model.fit(X_train, y_train)
    return model.predict(X_new).tolist()
--- hint
Число соседей — это `min(k, len(X_train))`. Результат `predict` превращается в список методом `.tolist()`.
```

```exercise
# Кому позвонить
Интернет-провайдер хочет удержать клиентов. Есть история: `X_train` — списки `[жалоб_за_месяц, лет_с_нами]`, `y_train` — 1 (ушёл) или 0 (остался). Напиши функцию `at_risk(X_train, y_train, clients, threshold)`, где `clients` — словарь «имя → признаки». Обучи `LogisticRegression` и верни список имён тех, чья вероятность ухода строго больше `threshold`, отсортированный по вероятности по убыванию.
--- starter
from sklearn.linear_model import LogisticRegression

def at_risk(X_train, y_train, clients, threshold):
    return list(clients)
--- tests
X = [[0, 5], [1, 4], [0, 3], [1, 6], [5, 1], [6, 1], [4, 2], [7, 0]]
y = [0, 0, 0, 0, 1, 1, 1, 1]
clients = {"Аня": [0, 6], "Бек": [6, 0], "Вика": [9, 0], "Гани": [1, 5]}
assert at_risk(X, y, clients, 0.5) == ["Вика", "Бек"], "Под угрозой те, кто много жалуется; самый рискованный первым"
assert at_risk(X, y, clients, 0.0)[:2] == ["Вика", "Бек"] and len(at_risk(X, y, clients, 0.0)) == 4, "С порогом 0 попадают все, по убыванию риска"
assert at_risk(X, y, clients, 1.0) == [], "С порогом 1 никого"
assert at_risk(X, y, {}, 0.5) == [], "Нет клиентов — пустой список"
flipped = [1 - v for v in y]
assert at_risk(X, flipped, {"Аня": [0, 6], "Бек": [6, 0]}, 0.5) == ["Аня"], "Модель учится на переданной истории"
--- solution
from sklearn.linear_model import LogisticRegression

def at_risk(X_train, y_train, clients, threshold):
    if not clients:
        return []
    model = LogisticRegression().fit(X_train, y_train)
    probs = model.predict_proba(list(clients.values()))[:, 1]
    risky = [(p, name) for name, p in zip(clients, probs) if p > threshold]
    return [name for p, name in sorted(risky, reverse=True)]
--- hint
Вероятность класса 1 — это второй столбец `predict_proba(...)[:, 1]`. Собери пары `(вероятность, имя)`, отфильтруй по порогу и отсортируй по убыванию. Пустой словарь обработай отдельно.
```
