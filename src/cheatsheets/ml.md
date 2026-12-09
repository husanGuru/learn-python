---
title: Шпаргалка по машинному обучению
---

## Основные понятия

```python
import numpy as np

X = np.array([[35, 1], [54, 2], [80, 3], [42, 1]])  # площадь, комнаты
y = np.array([4.1, 6.0, 9.2, 4.8])                  # цена, млн
print(X.shape, y.shape)
```

- **Признаки** `X` — таблица «объекты × признаки», **цель** `y` — то, что предсказываем.
- Регрессия предсказывает число, классификация — категорию, кластеризация ищет группы без ответов.
- У всех моделей sklearn один интерфейс: `fit(X, y)`, потом `predict(X_new)`.
- Начинай с базовой модели («всегда среднее» или «всегда самый частый класс»): умная модель обязана её обгонять.
- Если правило известно и короткое, напиши `if`, а не модель.

## Линейная регрессия

```python
import numpy as np
from sklearn.linear_model import LinearRegression

X = np.array([[1], [2], [3], [4], [5]])
y = np.array([3, 5, 7, 9, 11])
model = LinearRegression().fit(X, y)
print(model.coef_, round(float(model.intercept_), 2))
print(model.predict([[6]]), round(model.score(X, y), 3))
```

- Модель `y = w * x + b` подбирает `w` (`coef_`) и `b` (`intercept_`) так, чтобы MSE была минимальной.
- Признаки подаются таблицей: даже для одного признака нужна форма `(n, 1)`, например `reshape(-1, 1)`.
- `score` у регрессии — это R²: `1` — идеально, `0` — не лучше, чем среднее, ниже нуля — хуже среднего.
- Не доверяй прогнозам за пределами диапазона обучающих данных (экстраполяция).

## Классификация: kNN и логистическая регрессия

```python
from sklearn.linear_model import LogisticRegression
from sklearn.neighbors import KNeighborsClassifier

hours = [[1], [2], [3], [4], [5], [6], [7], [8]]
passed = [0, 0, 0, 0, 1, 1, 1, 1]

knn = KNeighborsClassifier(n_neighbors=3).fit(hours, passed)
logit = LogisticRegression().fit(hours, passed)
print(knn.predict([[2], [7]]), logit.predict([[2], [7]]))
print(logit.predict_proba([[4.5]]).round(2))
```

- kNN голосует среди `k` ближайших соседей. Малое `k` чувствительно к шуму, слишком большое сглаживает всё.
- kNN и логистическая регрессия чувствительны к масштабу признаков, поэтому их масштабируют.
- `predict_proba` возвращает вероятности в порядке `classes_`. Порог 0.5 можно менять под цену ошибки.
- Логистическая регрессия — классификатор, а не регрессор: сумма с весами проходит через сигмоиду.

## Разбиение и переобучение

```python
from sklearn.datasets import make_moons
from sklearn.model_selection import train_test_split, cross_val_score
from sklearn.neighbors import KNeighborsClassifier

X, y = make_moons(n_samples=200, noise=0.35, random_state=0)
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.3, random_state=0)

model = KNeighborsClassifier(n_neighbors=1).fit(X_train, y_train)
print(round(model.score(X_train, y_train), 2), round(model.score(X_test, y_test), 2))
print(cross_val_score(KNeighborsClassifier(n_neighbors=15), X, y, cv=5).round(2))
```

- Делим данные на train (учим) и test (проверяем один раз в конце). `random_state` фиксирует разбиение.
- Большой разрыв «train хорошо, test плохо» — переобучение. «Плохо везде» — недообучение.
- Для редкого класса добавь `stratify=y`, чтобы доли классов в обеих частях совпадали.
- Кросс-валидация (`cross_val_score`) усредняет оценку по `k` разбиениям и показывает разброс.
- Тест нельзя использовать для подбора настроек: для этого есть кросс-валидация на train.

## Метрики

```python
from sklearn.metrics import (confusion_matrix, mean_absolute_error,
                             precision_score, r2_score, recall_score)

y_true = [1, 0, 1, 1, 0, 0, 1, 0, 0, 0]
y_pred = [1, 0, 0, 1, 1, 0, 1, 0, 0, 0]
print(confusion_matrix(y_true, y_pred))
print(precision_score(y_true, y_pred), recall_score(y_true, y_pred))
print(mean_absolute_error([3, 5, 7], [2.5, 5, 8]), round(r2_score([3, 5, 7], [2.5, 5, 8]), 3))
```

- Регрессия: MAE (в единицах цели), MSE и RMSE (сильнее штрафуют крупные промахи), R² (сравнение со средним).
- Матрица ошибок: `[[TN, FP], [FN, TP]]`. Precision = TP / (TP + FP), recall = TP / (TP + FN), F1 — их гармоническое среднее.
- При несбалансированных классах accuracy обманывает: смотри precision, recall и F1 редкого класса.
- Скрининг болезни — важен recall (не пропустить), спам-фильтр — precision (не потерять нужное письмо).

## Деревья и случайный лес

```python
from sklearn.datasets import make_moons
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.tree import DecisionTreeClassifier

X, y = make_moons(n_samples=300, noise=0.35, random_state=0)
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.3, random_state=0)

tree = DecisionTreeClassifier(max_depth=3, random_state=0).fit(X_train, y_train)
forest = RandomForestClassifier(n_estimators=100, random_state=0).fit(X_train, y_train)
print(round(tree.score(X_test, y_test), 2), round(forest.score(X_test, y_test), 2))
print(forest.feature_importances_.round(2))
```

- Дерево задаёт вопросы «признак <= порог», выбирая разбиение с наименьшей неопределённостью (Джини или энтропия).
- Без ограничений дерево переобучается: подбирай `max_depth` и `min_samples_leaf`.
- Лес — это много деревьев на бутстрэп-выборках с голосованием: стабильнее и точнее одного дерева.
- Деревьям и лесу масштабирование не нужно. `feature_importances_` показывает вклад признаков (сумма равна 1).

## Кластеризация k-means

```python
from sklearn.cluster import KMeans
from sklearn.datasets import make_blobs
from sklearn.metrics import silhouette_score

X, _ = make_blobs(n_samples=150, centers=3, cluster_std=0.8, random_state=1)
for k in [2, 3, 4]:
    model = KMeans(n_clusters=k, n_init=10, random_state=0).fit(X)
    print(k, round(model.inertia_, 1), round(silhouette_score(X, model.labels_), 3))
```

- k-means повторяет два шага: точки идут к ближайшему центру, центры переезжают в среднее своих точек.
- `inertia_` всегда падает с ростом `k`, поэтому ищут «локоть» или смотрят на силуэт (чем выше, тем лучше).
- Признаки нужно масштабировать, а выбросы сдвигают центры.
- Номера кластеров произвольны. Проверь, есть ли у групп понятный смысл.

## Признаки и препроцессинг

```python
import pandas as pd
from sklearn.impute import SimpleImputer
from sklearn.preprocessing import OneHotEncoder, StandardScaler

print(StandardScaler().fit_transform([[30], [60], [90]]).round(2).tolist())
print(SimpleImputer(strategy="median").fit_transform([[25.0], [None], [31.0]]).tolist())
df = pd.DataFrame({"район": ["центр", "юг"]})
print(OneHotEncoder().fit_transform(df).toarray())
```

- Масштабирование: min-max (отрезок `[0, 1]`, чувствителен к выбросам) и стандартизация (среднее 0, разброс 1).
- Категории кодируют one-hot, а не числами 0, 1, 2: иначе модель выдумывает порядок. Для новых категорий нужен `handle_unknown="ignore"`.
- Пропуски заполняют средним, медианой или частым значением (`SimpleImputer`) либо удаляют строки.
- Утечка данных: любой `fit` (масштабер, импьютер, энкодер) делается только на train, на test вызывают `transform`.

## Пайплайны и подбор параметров

```python
from sklearn.datasets import load_iris
from sklearn.model_selection import GridSearchCV, train_test_split
from sklearn.neighbors import KNeighborsClassifier
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

X, y = load_iris(return_X_y=True)
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.3, random_state=0, stratify=y)

pipe = make_pipeline(StandardScaler(), KNeighborsClassifier())
grid = {"kneighborsclassifier__n_neighbors": [1, 5, 9]}
search = GridSearchCV(pipe, grid, cv=5).fit(X_train, y_train)
print(search.best_params_, round(search.score(X_test, y_test), 3))
```

- `Pipeline` / `make_pipeline` склеивает шаги в одну модель: `fit` обучает всё на train, `predict` только применяет.
- Внутри кросс-валидации пайплайн обучает масштабер заново для каждого фолда, поэтому утечки нет.
- Гиперпараметры (`n_neighbors`, `max_depth`) задаёшь ты, параметры (коэффициенты) находит `fit`.
- В `GridSearchCV` параметр шага пишется как `имя_шага__параметр`. Число обучений = комбинации × фолды.
- Для таблиц с числами и категориями шаги объединяет `ColumnTransformer`.

## Структура ML-проекта

```python
y_train = [10, 20, 30]
y_test = [15, 35]
baseline = sum(y_train) / len(y_train)
mae = sum(abs(v - baseline) for v in y_test) / len(y_test)
print(baseline, mae)
```

- План: данные, очистка, признаки, разбиение, базовая модель, обучение, метрика, улучшения.
- Сравнивай модели по одной метрике на одних данных: линейная, дерево, лес. Сложная модель должна заметно обыгрывать базовую.
- Маленький тест даёт шумную оценку: используй кросс-валидацию.
- Тест открывай один раз в конце. Главный прирост часто даёт чистка данных и хорошие признаки.
