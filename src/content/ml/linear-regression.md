---
title: "Линейная регрессия"
xp: 30
minutes: 18
---

Квартира 40 м² стоит 5 млн, 80 м² — 9 млн. Сколько просить за 60 м²? Ты мысленно проводишь прямую через точки. **Линейная регрессия** делает то же самое, но по сотням точек и честно:

`y = w * x + b`

- `w` — **коэффициент** (наклон): насколько растёт `y`, когда `x` растёт на единицу;
- `b` — **свободный член** (intercept): значение при `x = 0`.

Обучить модель — значит подобрать `w` и `b`.

## Какая прямая лучшая?

Для каждой точки есть ошибка: разница между настоящим `y` и предсказанным. Ошибки возводят в квадрат (чтобы плюсы и минусы не гасили друг друга) и усредняют. Это **MSE**, средний квадрат ошибки.

```python
import numpy as np

x = np.array([1, 2, 3, 4, 5])
y = np.array([3, 5, 7, 9, 11])

def mse(w, b):
    return np.mean((y - (w * x + b)) ** 2)

print(mse(1, 0))
print(mse(2, 0))
print(mse(2, 1))
```

Прямая `y = 2x + 1` проходит ровно через все точки, поэтому ошибка равна нулю.

## Обучаем в sklearn

```python
from sklearn.linear_model import LinearRegression
import numpy as np

rng = np.random.default_rng(0)
area = rng.uniform(30, 100, 50)
price = 0.1 * area + 1 + rng.normal(0, 0.4, 50)

X = area.reshape(-1, 1)
model = LinearRegression()
model.fit(X, price)

print("w =", round(float(model.coef_[0]), 3))
print("b =", round(float(model.intercept_), 3))
print("60 м² →", round(float(model.predict([[60]])[0]), 2), "млн")
```

Коэффициент `w` получился близким к «настоящему» `0.1`, а `b` — к `1`: шум немного сдвигает оценки, но общую закономерность модель нашла.

Обрати внимание на `reshape(-1, 1)`: sklearn ждёт таблицу «объекты × признаки», даже если признак один. С одномерным массивом будет ошибка:

```python error
from sklearn.linear_model import LinearRegression
import numpy as np

x = np.array([1, 2, 3])
y = np.array([2, 4, 6])
LinearRegression().fit(x, y)
```

## Смотрим на прямую

```python
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from sklearn.linear_model import LinearRegression

rng = np.random.default_rng(0)
X = rng.uniform(30, 100, 40).reshape(-1, 1)
y = 0.1 * X[:, 0] + 1 + rng.normal(0, 0.6, 40)
model = LinearRegression().fit(X, y)

line = np.array([[30], [100]])
plt.scatter(X[:, 0], y, label="квартиры")
plt.plot(line[:, 0], model.predict(line), color="red", label="модель")
plt.xlabel("площадь, м²")
plt.ylabel("цена, млн")
plt.legend()
print("Линий на графике:", len(plt.gca().lines))
```

Картинку этот редактор не показывает. На своём компьютере убери строку `matplotlib.use("Agg")` и добавь в конце `plt.show()`.

## Несколько признаков

Прямая легко превращается в формулу с несколькими слагаемыми: `y = w1*x1 + w2*x2 + b`. Код не меняется — просто в `X` больше столбцов.

```python
import numpy as np
from sklearn.linear_model import LinearRegression

#      площадь, возраст дома
X = np.array([[40, 30], [55, 5], [70, 20], [90, 2], [60, 40]])
y = 0.1 * X[:, 0] - 0.05 * X[:, 1] + 2

model = LinearRegression().fit(X, y)
print(model.coef_.round(3))
print(round(float(model.intercept_), 3))
```

Положительный коэффициент у площади, отрицательный у возраста: старые дома дешевле.

```predict
w, b = 0.1, 1

def price(area):
    return w * area + b

print(round(price(60), 1))
print(round(price(70) - price(60), 1))
--- explain
При площади `60` цена равна `0.1 * 60 + 1 = 7.0`. Разница между 70 и 60 м² — это `w * 10 = 1.0`: свободный член `b` при вычитании сокращается, поэтому прирост зависит только от коэффициента.
```

## R² — насколько модель хороша

Метод `score` возвращает **R²**: долю разброса `y`, которую модель объяснила. `1` — идеально, `0` — не лучше, чем всегда называть среднее.

```python
import numpy as np
from sklearn.linear_model import LinearRegression

rng = np.random.default_rng(1)
X = rng.uniform(0, 10, 60).reshape(-1, 1)
good = 3 * X[:, 0] + rng.normal(0, 1, 60)
bad = rng.normal(0, 1, 60)
curve = (X[:, 0] - 5) ** 2

for name, y in [("прямая с шумом", good), ("чистый шум", bad), ("парабола", curve)]:
    print(name, round(LinearRegression().fit(X, y).score(X, y), 3))
```

У параболы связь очевидна, но прямой её не описать.

Идею R² можно посчитать вручную: сравним ошибку прямой с ошибкой «заглушки», которая всегда отвечает средним.

```predict
x = [1, 2, 3, 4]
y = [1, 3, 5, 7]
mean = sum(y) / len(y)
base = sum((v - mean) ** 2 for v in y) / len(y)
line = sum((v - 2 * xi) ** 2 for xi, v in zip(x, y)) / len(x)
print(base, line)
print(1 - line / base)
--- explain
Среднее `y` равно `4.0`, ошибка заглушки — `(9 + 1 + 1 + 9) / 4 = 5.0`. Прямая `y = 2x` ошибается на `1` в каждой точке, её MSE равен `1.0`. R² — это `1 - 1.0 / 5.0 = 0.8`: модель убрала 80% ошибки заглушки.
```

```warn
Не доверяй прогнозам далеко за пределами данных (это называется экстраполяцией). Модель, обученная на квартирах 30–100 м², про дворец в 2000 м² не знает ничего.
```

```tip
Подними глаза от метрик на график. Одна и та же пара `w` и `b` может получиться и у ровного облака точек, и у явной кривой.
```

```quiz
? Модель: `price = 0.1 * area + 1`. Насколько дороже станет квартира при +10 м²?
+ На 1 (млн)
- На 0.1
- На 11
> Коэффициент показывает прирост на единицу признака: 0.1 × 10 = 1. Свободный член на разницу не влияет.
```

```quiz
? Зачем ошибки возводят в квадрат?
- Чтобы числа были побольше
+ Чтобы положительные и отрицательные ошибки не компенсировали друг друга и крупные промахи штрафовались сильнее
- Этого требует Python
> Без квадрата ошибки +10 и -10 в сумме дали бы 0, будто модель идеальна.
```

```quiz
? R² равен примерно 0. Что это значит?
- Модель предсказывает идеально
+ Модель не лучше, чем всегда отвечать средним значением
- Все предсказания равны нулю
> R² сравнивает модель с самой простой заглушкой — средним.
```

```order
# Шаг градиентного спуска
Расставь строки так, чтобы программа сделала один шаг градиентного спуска для веса `w` (скорость обучения `0.01`) и напечатала новый `w`, округлённый до 3 знаков.
--- lines
x = [1, 2, 3]
y = [3, 5, 7]
w, b = 0.0, 0.0
errors = [w * xi + b - yi for xi, yi in zip(x, y)]
grad_w = sum(2 * e * xi for e, xi in zip(errors, x)) / len(x)
w = w - 0.01 * grad_w
print(round(w, 3))
--- explain
Сначала данные и начальные параметры, затем ошибки при текущих параметрах, затем градиент по ним, затем шаг против градиента, и только в конце печать. Так учится большинство моделей: считаем ошибку, смотрим, куда двигаться, чуть сдвигаем параметры.
```

```exercise
# Считаем MSE
Напиши функцию `mse(x, y, w, b)`: `x` и `y` — списки чисел одной длины. Верни средний квадрат ошибки прямой `w * x + b`.
--- starter
def mse(x, y, w, b):
    return 0
--- tests
assert abs(mse([1, 2, 3], [3, 5, 7], 2, 1)) < 1e-9, "Идеальная прямая — ошибка 0"
assert abs(mse([1, 2, 3], [3, 5, 7], 2, 0) - 1) < 1e-9, "Все ошибки равны 1 → MSE 1"
assert abs(mse([0, 0], [3, -3], 5, 0) - 9) < 1e-9, "Ошибки разных знаков не гасятся"
assert abs(mse([2], [10], 1, 1) - 49) < 1e-9, "Одна точка: (10 - 3)² = 49"
assert abs(mse([1, 2], [0, 0], 1, 0) - 2.5) < 1e-9, "Среднее от 1 и 4"
--- solution
def mse(x, y, w, b):
    return sum((yi - (w * xi + b)) ** 2 for xi, yi in zip(x, y)) / len(x)
--- hint
Пройди по парам через `zip`, сложи квадраты разностей и раздели на количество точек.
```

```exercise
# Прямая по точкам
Напиши функцию `fit_line(x, y)`, которая обучает `LinearRegression` на списках `x` и `y` и возвращает кортеж `(w, b)` из обычных чисел, округлённых до 3 знаков.
--- starter
from sklearn.linear_model import LinearRegression

def fit_line(x, y):
    return 0, 0
--- tests
w, b = fit_line([1, 2, 3, 4], [3, 5, 7, 9])
assert abs(w - 2) < 0.01 and abs(b - 1) < 0.01, "Для y = 2x + 1 → (2, 1)"
w, b = fit_line([0, 10, 20], [100, 50, 0])
assert abs(w + 5) < 0.01 and abs(b - 100) < 0.01, "Убывающая прямая → (-5, 100)"
w, b = fit_line([1, 2, 3], [2, 2, 5])
assert abs(w - 1.5) < 0.01 and abs(b) < 0.01, "Точки не на одной прямой → (1.5, 0)"
--- solution
from sklearn.linear_model import LinearRegression

def fit_line(x, y):
    X = [[v] for v in x]
    model = LinearRegression().fit(X, y)
    return round(float(model.coef_[0]), 3), round(float(model.intercept_), 3)
--- hint
Преврати `x` в таблицу из одного столбца: `[[v] for v in x]`. Результаты лежат в `coef_[0]` и `intercept_`.
```

```exercise
# Оценщик квартир
Напиши функцию `estimate(flats, new_flats)`. `flats` — список кортежей `(площадь, возраст_дома, цена)` для обучения, `new_flats` — список кортежей `(площадь, возраст_дома)`. Обучи линейную регрессию на двух признаках и верни список прогнозов цен, округлённых до 2 знаков. Отрицательный прогноз замени на 0: отрицательных цен не бывает. Для пустого `new_flats` верни `[]`.
--- starter
from sklearn.linear_model import LinearRegression

def estimate(flats, new_flats):
    return []
--- tests
def price(a, g):
    return 0.1 * a - 0.05 * g + 2
data = [(a, g, price(a, g)) for a, g in [(40, 30), (55, 5), (70, 20), (90, 2), (60, 40)]]
r = estimate(data, [(50, 10), (100, 0)])
assert len(r) == 2, "Прогноз для каждой новой квартиры"
assert abs(r[0] - 6.5) < 0.02 and abs(r[1] - 12) < 0.02, "Модель восстанавливает зависимость от площади и возраста"
other = [(a, g, 3 * a + g) for a, g in [(1, 1), (2, 5), (3, 2), (4, 8)]]
assert abs(estimate(other, [(10, 10)])[0] - 40) < 0.02, "Обучение идёт на переданных данных"
assert estimate(data, [(1, 90)]) == [0], "Отрицательный прогноз заменяется на 0"
assert estimate(data, []) == [], "Нет новых квартир — пустой список"
--- solution
from sklearn.linear_model import LinearRegression

def estimate(flats, new_flats):
    if not new_flats:
        return []
    X = [[a, g] for a, g, _ in flats]
    y = [p for _, _, p in flats]
    model = LinearRegression().fit(X, y)
    return [max(0, round(float(p), 2)) for p in model.predict(new_flats)]
--- hint
Раздели `flats` на `X` (два первых числа) и `y` (третье). `predict` на пустом списке падает — обработай этот случай отдельно. Для замены отрицательных подойдёт `max(0, ...)`.
```
