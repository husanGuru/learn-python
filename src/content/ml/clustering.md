---
title: "Кластеризация"
xp: 35
minutes: 22
---

До сих пор у каждого объекта был ответ: цена, класс, «сдал/не сдал». Это обучение **с учителем**. А что, если ответов нет, и нужно просто найти структуру в данных? Разбить клиентов магазина на группы по поведению, найти похожие новости, сжать цвета картинки до 8 основных. Такая задача называется **кластеризацией**, это обучение **без учителя**: кластер — группа объектов, которые похожи друг на друга сильнее, чем на остальных.

## Что значит «похожи»: расстояния

Чтобы сравнивать объекты, нужна мера близости. Самая привычная — евклидово расстояние (длина отрезка между точками):

```python
from math import sqrt

def dist(a, b):
    return sqrt(sum((x - y) ** 2 for x, y in zip(a, b)))

print(dist([0, 0], [3, 4]))
print(dist([1, 2, 3], [1, 2, 3]))
print(round(dist([1, 1], [2, 3]), 3))
```

Есть и манхэттенское расстояние (сумма модулей разностей, как путь по кварталам города):

```python
a, b = [0, 0], [3, 4]
print(sum(abs(x - y) for x, y in zip(a, b)))
```

```predict
a, b = [1, 1], [4, 5]
print(sum((x - y) ** 2 for x, y in zip(a, b)) ** 0.5)
print(sum(abs(x - y) for x, y in zip(a, b)))
--- explain
Разности по осям — `3` и `4`. Евклидово расстояние — корень из `9 + 16`, то есть `5.0` (классический треугольник 3–4–5). Манхэттенское — сумма модулей: `3 + 4 = 7`. Оно всегда не меньше евклидова.
```

```warn
Как и в kNN, масштаб признаков критичен: если один признак измеряется в рублях, а другой в годах, расстояние определяют только рубли. Приводи признаки к одному масштабу до кластеризации.
```

## Алгоритм k-means

Самый популярный метод кластеризации. Число кластеров `k` задаём заранее, а дальше два шага повторяются по кругу:

1. **Назначение:** каждую точку относим к ближайшему центру (центроиду).
2. **Обновление:** каждый центр переносим в среднее арифметическое точек своего кластера.

```flow
Выбрать k | число кластеров задаём заранее
Начальные центры | `k-means++` или случайные точки
Назначение | каждая точка идёт к ближайшему центру
Обновление | центр переезжает в среднее своих точек
Повтор | пока метки не перестанут меняться
```

Когда назначения перестают меняться, алгоритм закончен. Сделаем один шаг вручную:

```python
from math import sqrt

def dist(a, b):
    return sqrt(sum((x - y) ** 2 for x, y in zip(a, b)))

points = [[1, 1], [1, 2], [2, 1], [8, 8], [9, 8], [8, 9]]
centroids = [[1, 1], [9, 9]]          # начальные центры

labels = [min(range(len(centroids)), key=lambda c: dist(p, centroids[c])) for p in points]
print("назначение:", labels)

for c in range(len(centroids)):
    members = [p for p, l in zip(points, labels) if l == c]
    centroids[c] = [sum(coord) / len(members) for coord in zip(*members)]
print("новые центры:", [[round(v, 2) for v in c] for c in centroids])
```

Обрати внимание на `zip(*members)`: он группирует координаты точек по осям, и среднее по каждой оси даёт центр кластера.

Центр — это среднее, а значит, он чувствителен к далёким точкам:

```predict
members = [[1, 1], [2, 1], [9, 10]]
print([sum(c) / len(members) for c in zip(*members)])
--- explain
`zip(*members)` даёт координаты по осям: `(1, 2, 9)` и `(1, 1, 10)`. Средние — `12 / 3 = 4.0` и `12 / 3 = 4.0`. Одна далёкая точка утянула центр от пары близких точек около `(1.5, 1)` в `(4.0, 4.0)` — поэтому k-means плохо переносит выбросы.
```

Теперь весь цикл целиком:

```python
from math import sqrt

def dist(a, b):
    return sqrt(sum((x - y) ** 2 for x, y in zip(a, b)))

def kmeans(points, centroids):
    labels = None
    while True:
        new_labels = [min(range(len(centroids)), key=lambda c: dist(p, centroids[c])) for p in points]
        if new_labels == labels:
            return labels, centroids
        labels = new_labels
        for c in range(len(centroids)):
            members = [p for p, l in zip(points, labels) if l == c]
            if members:
                centroids[c] = [sum(x) / len(members) for x in zip(*members)]

points = [[1, 1], [1, 2], [2, 1], [8, 8], [9, 8], [8, 9], [5, 5]]
labels, centers = kmeans(points, [[0, 0], [10, 10]])
print(labels)
print([[round(v, 2) for v in c] for c in centers])
```

## k-means в sklearn

```python
from sklearn.cluster import KMeans
from sklearn.datasets import make_blobs

X, _ = make_blobs(n_samples=150, centers=3, cluster_std=0.8, random_state=1)

model = KMeans(n_clusters=3, n_init=10, random_state=0).fit(X)
print(model.labels_[:10])
print(model.cluster_centers_.round(2))
print("inertia:", round(model.inertia_, 1))
print(model.predict([[0, 0], [5, 5]]))
```

`labels_` — номер кластера каждой точки, `cluster_centers_` — центры, `predict` относит новые точки к ближайшему центру. Номера кластеров произвольные: «кластер 0» не значит «первый по важности».

Начальные центры выбираются случайно, и от них зависит результат. Поэтому sklearn запускает алгоритм `n_init` раз и берёт лучший вариант.

```info
В `KMeans` по умолчанию используется умная инициализация `k-means++`: стартовые центры выбираются далеко друг от друга, и результат стабильнее, чем при чисто случайном выборе.
```

## Как выбрать k

У кластеризации нет «правильных ответов», поэтому качество оценивают косвенно. Главная величина — **inertia**: сумма квадратов расстояний от каждой точки до центра её кластера. Чем меньше, тем компактнее кластеры. Но у неё есть подвох: с ростом `k` она всегда уменьшается (при `k` равном числу точек она вообще 0).

Поэтому используют **метод локтя**: строят inertia для разных `k` и ищут точку, после которой выигрыш резко становится маленьким.

```python
from sklearn.cluster import KMeans
from sklearn.datasets import make_blobs

X, _ = make_blobs(n_samples=150, centers=3, cluster_std=0.8, random_state=1)

for k in range(1, 7):
    model = KMeans(n_clusters=k, n_init=10, random_state=0).fit(X)
    print(k, round(model.inertia_, 1))
```

Видно, что до `k=3` значение падает резко, а дальше уже плавно: «локоть» на `k=3`, и данные действительно собраны из трёх групп. Можно посмотреть и на **коэффициент силуэта**: он от -1 до 1 показывает, насколько точка ближе к своему кластеру, чем к чужому. Чем выше среднее значение, тем лучше разделены кластеры.

```python
from sklearn.cluster import KMeans
from sklearn.datasets import make_blobs
from sklearn.metrics import silhouette_score

X, _ = make_blobs(n_samples=150, centers=3, cluster_std=0.8, random_state=1)

for k in [2, 3, 4, 5]:
    labels = KMeans(n_clusters=k, n_init=10, random_state=0).fit_predict(X)
    print(k, round(silhouette_score(X, labels), 3))
```

Здесь силуэт даже чуть выше при `k=2` (две из трёх групп лежат рядом и сливаются в одну), чем при `k=3`. Метрики подсказывают, а не решают: итоговый выбор за тобой.

```tip
Не доверяй одной метрике: после подбора `k` посмотри на сами кластеры, есть ли у них понятный человеческий смысл («студенты», «пенсионеры», «семьи с детьми»).
```

## Ограничения

k-means ищет круглые, примерно одинаковые по размеру группы и чувствителен к выбросам: одна далёкая точка сильно сдвигает среднее. Для вытянутых или вложенных форм подойдут другие методы (например, DBSCAN), но принцип «похожие объекты в одну группу» остаётся тем же.

```quiz
? Чем кластеризация отличается от классификации?
- В кластеризации больше признаков
+ В кластеризации нет заранее известных ответов, группы ищутся по самим данным
- Кластеризация работает только с картинками
> Классификация учится на размеченных примерах, а кластеризация находит структуру без разметки.
```

```quiz
? Что делает шаг «обновление» в k-means?
- Назначает каждую точку ближайшему центру
+ Переносит каждый центр в среднее арифметическое точек его кластера
- Увеличивает число кластеров
> Назначение и обновление чередуются: сначала раздаём точки центрам, затем двигаем центры к своим точкам.
```

```quiz
? Почему нельзя выбирать `k` по минимуму inertia?
- Inertia не зависит от `k`
+ Inertia падает с ростом `k` и достигает 0, когда кластеров столько же, сколько точек
- Inertia растёт с ростом `k`
> Поэтому смотрят, где падение замедляется (метод локтя), или используют другие метрики вроде силуэта.
```

```order
# Один шаг k-means
Расставь строки так, чтобы программа назначила точки ближайшему из двух центров, а затем посчитала новый центр нулевого кластера и напечатала метки и этот центр.
--- lines
from math import dist
points = [[1, 1], [2, 1], [8, 8], [9, 8]]
centroids = [[0, 0], [10, 10]]
labels = [min(range(2), key=lambda c: dist(p, centroids[c])) for p in points]
members = [p for p, l in zip(points, labels) if l == 0]
new_center = [sum(v) / len(members) for v in zip(*members)]
print(labels, new_center)
--- explain
Сначала данные и стартовые центры, потом назначение — оно использует и точки, и центры. Только после назначения известны члены кластера, и лишь по ним считается новый центр. Печать идёт последней.
```

```exercise
# Расстояние и ближайший центр
Напиши функцию `dist(a, b)` — евклидово расстояние между двумя точками одной размерности. Затем напиши `nearest(point, centroids)` — индекс ближайшего центра (при равенстве расстояний — наименьший индекс).
--- starter
from math import sqrt

def dist(a, b):
    pass

def nearest(point, centroids):
    pass
--- tests
assert dist([0, 0], [3, 4]) == 5, "dist([0,0],[3,4]) → 5"
assert dist([2], [-1]) == 3, "Одномерный случай: |2 - (-1)| = 3"
assert dist([1, 2, 3], [1, 2, 3]) == 0, "Совпадающие точки: 0"
assert round(dist([1, 1, 1], [2, 2, 2]), 3) == 1.732, "Три измерения: √3"
assert nearest([1, 1], [[0, 0], [5, 5]]) == 0, "Ближайший — первый центр"
assert nearest([4, 4], [[0, 0], [5, 5], [9, 9]]) == 1, "Ближайший — второй центр"
assert nearest([2, 0], [[0, 0], [4, 0]]) == 0, "Ничья: берём меньший индекс"
assert nearest([7], [[1], [8], [20]]) == 1, "Одномерные данные"
--- solution
from math import sqrt

def dist(a, b):
    return sqrt(sum((x - y) ** 2 for x, y in zip(a, b)))

def nearest(point, centroids):
    best = 0
    for i in range(1, len(centroids)):
        if dist(point, centroids[i]) < dist(point, centroids[best]):
            best = i
    return best
--- hint
`dist`: корень из суммы квадратов разностей по координатам. В `nearest` запомни индекс лучшего центра и обновляй его только при строго меньшем расстоянии.
```

```exercise
# Шаг обновления центров
Напиши функцию `update_centroids(points, labels, k)`. Она возвращает список из `k` центров: центр кластера `c` — среднее арифметическое (по каждой координате) всех точек с `labels[i] == c`. Если в кластере нет точек, его центр равен `None`.
--- starter
def update_centroids(points, labels, k):
    return []
--- tests
pts = [[1, 1], [3, 3], [10, 0], [12, 2]]
assert update_centroids(pts, [0, 0, 1, 1], 2) == [[2, 2], [11, 1]], "Средние по двум кластерам"
assert update_centroids(pts, [0, 0, 0, 0], 1) == [[6.5, 1.5]], "Один кластер: среднее по всем"
assert update_centroids(pts, [0, 0, 2, 2], 3) == [[2, 2], None, [11, 1]], "Пустой кластер → None"
assert update_centroids([[4]], [0], 1) == [[4]], "Одна точка — она же центр"
assert update_centroids([[1, 2, 3], [3, 2, 1]], [1, 1], 2) == [None, [2, 2, 2]], "Три измерения"
assert update_centroids([], [], 2) == [None, None], "Нет точек — все центры None"
--- solution
def update_centroids(points, labels, k):
    result = []
    for c in range(k):
        members = [p for p, l in zip(points, labels) if l == c]
        if not members:
            result.append(None)
        else:
            result.append([sum(coord) / len(members) for coord in zip(*members)])
    return result
--- hint
Для каждого `c` собери точки с этой меткой. Если список пуст, добавь `None`; иначе среднее по каждой оси: `[sum(coord) / len(members) for coord in zip(*members)]`.
```

```exercise
# Свой k-means
Напиши функцию `kmeans(points, centroids)`, которая повторяет два шага: назначает каждую точку ближайшему центру (при равенстве расстояний — центр с меньшим индексом) и переносит центры в средние своих кластеров (пустой кластер сохраняет прежний центр). Останови цикл, когда метки не изменились. Верни кортеж `(labels, centroids)`. Входной список `centroids` менять нельзя, возвращай новый.
--- starter
from math import sqrt

def kmeans(points, centroids):
    return [], centroids
--- tests
pts = [[1, 1], [1, 2], [2, 1], [8, 8], [9, 8], [8, 9]]
init = [[0, 0], [10, 10]]
saved = [list(c) for c in init]
labels, cents = kmeans(pts, init)
assert init == saved, "Входной список центров менять нельзя"
assert labels == [0, 0, 0, 1, 1, 1], "Две группы разделены правильно"
assert [[round(v, 2) for v in c] for c in cents] == [[1.33, 1.33], [8.33, 8.33]], "Центры — средние своих кластеров"
labels, cents = kmeans([[1], [2], [3], [10], [11], [12]], [[0], [5], [20]])
assert labels == [0, 0, 0, 1, 1, 1], "Три центра, но третий пустой: метки 0 и 1"
assert cents[2] == [20], "Пустой кластер сохраняет прежний центр"
assert [round(c[0], 2) for c in cents[:2]] == [2.0, 11.0], "Центры первых двух кластеров"
labels, cents = kmeans([[0], [1], [10], [11], [5]], [[0], [10]])
assert labels == [0, 0, 1, 1, 0], "Точка 5 равноудалена от центров 0 и 10, при ничьей берётся меньший индекс"
labels, cents = kmeans([[4, 4]], [[0, 0]])
assert labels == [0] and cents == [[4.0, 4.0]], "Одна точка, один кластер"
--- solution
from math import sqrt

def dist(a, b):
    return sqrt(sum((x - y) ** 2 for x, y in zip(a, b)))

def kmeans(points, centroids):
    centroids = [list(c) for c in centroids]
    labels = None
    while True:
        new_labels = []
        for p in points:
            best = 0
            for i in range(1, len(centroids)):
                if dist(p, centroids[i]) < dist(p, centroids[best]):
                    best = i
            new_labels.append(best)
        if new_labels == labels:
            return labels, centroids
        labels = new_labels
        for c in range(len(centroids)):
            members = [p for p, l in zip(points, labels) if l == c]
            if members:
                centroids[c] = [sum(x) / len(members) for x in zip(*members)]
--- hint
Копию центров сделай в начале: `centroids = [list(c) for c in centroids]`. В цикле сравнивай новые метки со старыми и выходи, когда они совпали. Центры обновляй только для непустых кластеров.
```

```exercise
# Метод локтя
Напиши функцию `inertia(points, labels, centroids)` — сумму квадратов расстояний от каждой точки до центра её кластера. Затем `pick_k(inertias)`: `inertias[i]` — inertia для `k = i + 1`. Верни наименьшее `k`, после которого следующее уменьшение (`inertias[k-1] - inertias[k]`) меньше 20% от самого первого уменьшения (`inertias[0] - inertias[1]`). Если такого `k` нет, верни последнее `k` (длину списка). Для списка из одного элемента верни `1`.
--- starter
def inertia(points, labels, centroids):
    return 0

def pick_k(inertias):
    return 1
--- tests
pts = [[0, 0], [2, 0], [10, 0], [14, 0]]
assert inertia(pts, [0, 0, 1, 1], [[1, 0], [12, 0]]) == 10, "1 + 1 + 4 + 4 = 10"
assert inertia(pts, [0, 0, 0, 0], [[6.5, 0]]) == 131, "Один кластер"
assert inertia([[3, 4]], [0], [[0, 0]]) == 25, "Одна точка: квадрат расстояния 25"
assert inertia(pts, [0, 1, 2, 3], pts) == 0, "Каждая точка сама себе центр: 0"
assert pick_k([1000, 300, 100, 90, 85, 80]) == 3, "Падение после k=3 (10) меньше 20% от 700"
assert pick_k([500, 100, 90, 80]) == 2, "После k=2 падение 10 < 80"
assert pick_k([100, 60, 30, 5]) == 4, "Все падения не меньше 20% от первого (40): последнее k"
assert pick_k([50]) == 1, "Один элемент → 1"
assert pick_k([100, 99, 98]) == 3, "Падения одинаковые и не меньше 20% от первого: последнее k"
--- solution
def dist2(a, b):
    return sum((x - y) ** 2 for x, y in zip(a, b))

def inertia(points, labels, centroids):
    return sum(dist2(p, centroids[l]) for p, l in zip(points, labels))

def pick_k(inertias):
    if len(inertias) < 2:
        return 1
    first_drop = inertias[0] - inertias[1]
    for k in range(1, len(inertias)):
        if inertias[k - 1] - inertias[k] < 0.2 * first_drop:
            return k
    return len(inertias)
--- hint
Inertia — сумма квадратов расстояний (корень не нужен). Для `pick_k` посчитай `first_drop`, потом перебирай k и смотри на падение, которое наступает после него.
```
