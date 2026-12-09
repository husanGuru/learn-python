---
title: "Проект: предсказание цен"
xp: 40
minutes: 35
---

Пора собрать всё вместе. В этом уроке мы пройдём путь настоящего ML-проекта от сырой таблицы до оценки качества: **данные → очистка → признаки → разбиение → базовая модель → обучение → метрика**. Вспомним всё, что учили в курсе: регрессию, разбиение на train/test, метрику MAE, препроцессинг, пайплайны.

Задача: по описанию квартиры (площадь, число комнат, район) предсказать цену.

```flow
Данные | объявления: площадь, комнаты, район, цена
Очистка | заполняем пропуски площади медианой
Признаки | числа как есть, район — one-hot
Разбиение | последние 25% строк — тест
Базовая модель | всем предсказываем среднюю цену train
Обучение | `LinearRegression`, потом дерево и лес
Метрика | MAE на тесте, сравнение с базовой моделью
```

## Шаг 1. Данные

Настоящую таблицу объявлений мы бы загрузили из CSV через pandas. Чтобы урок работал без файлов, сгенерируем похожие данные сами: цена зависит от площади, числа комнат и района, плюс случайный шум. В 10 объявлениях площадь не указана (`None`), как это часто бывает в жизни.

```python
import random

random.seed(1)
bonus = {"центр": 2_000_000, "север": 500_000, "юг": 0}
rows = []
for _ in range(120):
    area = random.randint(25, 120)
    rooms = max(1, min(4, area // 30))
    district = random.choice(list(bonus))
    price = 80_000 * area + 300_000 * rooms + bonus[district] + random.randint(-400_000, 400_000)
    rows.append({"area": area, "rooms": rooms, "district": district, "price": price})
for r in random.sample(rows, 10):
    r["area"] = None
print("Объявлений:", len(rows))
print("Пример:", rows[0])
print("Без площади:", sum(r["area"] is None for r in rows))
print("Районы:", sorted(bonus))
```

Медиана — это не просто «элемент посередине»: для чётного числа значений нужно взять среднее двух центральных. Проверь, что ты это помнишь:

```predict
known = sorted([40, 100, 60, 20])
mid = len(known) // 2
print(known[mid])
print((known[mid - 1] + known[mid]) / 2)
--- explain
Отсортированный список — `[20, 40, 60, 100]`, а `mid = 2`. Элемент `known[2]` — это `60`, но настоящая медиана при чётной длине лежит между `40` и `60`: `(40 + 60) / 2 = 50.0`. Поэтому в коде проекта есть отдельная ветка для чётной длины.
```

Первое, что делаем с любыми данными: смотрим на них. Сколько строк, какие типы, есть ли пропуски, как выглядит цена.

## Шаг 2. Очистка

Пропуски нужно заполнить. Площадь — число с возможными выбросами, поэтому берём **медиану**, а не среднее. Пока заполним по всей таблице, а ниже обсудим, почему это нужно делать аккуратнее.

Сразу после очистки делим данные на обучающую и тестовую части. Мы берём последние 25% как тест. В реальном проекте строки сначала перемешивают (`train_test_split` делает это сам), у нас данные уже в случайном порядке.

```python
import random

random.seed(1)
bonus = {"центр": 2_000_000, "север": 500_000, "юг": 0}
rows = []
for _ in range(120):
    area = random.randint(25, 120)
    rooms = max(1, min(4, area // 30))
    district = random.choice(list(bonus))
    price = 80_000 * area + 300_000 * rooms + bonus[district] + random.randint(-400_000, 400_000)
    rows.append({"area": area, "rooms": rooms, "district": district, "price": price})
for r in random.sample(rows, 10):
    r["area"] = None
known = sorted(r["area"] for r in rows if r["area"] is not None)
mid = len(known) // 2
median = known[mid] if len(known) % 2 else (known[mid - 1] + known[mid]) / 2
rows = [dict(r, area=median) if r["area"] is None else r for r in rows]
n_test = int(len(rows) * 0.25)
train, test = rows[:-n_test], rows[-n_test:]
print("Медиана площади:", median)
print("Пропусков осталось:", sum(r["area"] is None for r in rows))
print("train:", len(train), "test:", len(test))
```

```warn
Здесь мы для простоты посчитали медиану по всей таблице, до разбиения. Это та самая мягкая утечка из урока про признаки. По-хорошему медиану надо считать только по train, а к test применять её же. Попробуешь исправить это в задаче «Заполнение пропусков без утечки».
```

## Шаг 3. Признаки

Модель принимает числа. Площадь и число комнат уже числа, а район закодируем one-hot: три столбца 0/1. Получается вектор из пяти значений.

```python
import random

random.seed(1)
bonus = {"центр": 2_000_000, "север": 500_000, "юг": 0}
rows = []
for _ in range(120):
    area = random.randint(25, 120)
    rooms = max(1, min(4, area // 30))
    district = random.choice(list(bonus))
    price = 80_000 * area + 300_000 * rooms + bonus[district] + random.randint(-400_000, 400_000)
    rows.append({"area": area, "rooms": rooms, "district": district, "price": price})
for r in random.sample(rows, 10):
    r["area"] = None
known = sorted(r["area"] for r in rows if r["area"] is not None)
mid = len(known) // 2
median = known[mid] if len(known) % 2 else (known[mid - 1] + known[mid]) / 2
rows = [dict(r, area=median) if r["area"] is None else r for r in rows]
n_test = int(len(rows) * 0.25)
train, test = rows[:-n_test], rows[-n_test:]
districts = sorted(bonus)

def to_features(r):
    return [r["area"], r["rooms"]] + [1 if r["district"] == d else 0 for d in districts]

X_train = [to_features(r) for r in train]
y_train = [r["price"] for r in train]
X_test = [to_features(r) for r in test]
y_test = [r["price"] for r in test]
print("Признаки первой квартиры:", X_train[0])
print("Столбцы: площадь, комнаты,", districts)
print("Её цена:", y_train[0])
```

## Шаг 4. Базовая модель и метрика

Прежде чем обучать что-то умное, нужна точка отсчёта. Самая простая «модель» предсказывает **среднюю цену** обучающей выборки для всех. Если твоя модель не лучше, значит, она бесполезна.

Метрика — **MAE**, средняя абсолютная ошибка: её удобно читать в рублях. «MAE 360 тысяч» означает, что в среднем мы ошибаемся на 360 тысяч.

```python
import random

random.seed(1)
bonus = {"центр": 2_000_000, "север": 500_000, "юг": 0}
rows = []
for _ in range(120):
    area = random.randint(25, 120)
    rooms = max(1, min(4, area // 30))
    district = random.choice(list(bonus))
    price = 80_000 * area + 300_000 * rooms + bonus[district] + random.randint(-400_000, 400_000)
    rows.append({"area": area, "rooms": rooms, "district": district, "price": price})
for r in random.sample(rows, 10):
    r["area"] = None
known = sorted(r["area"] for r in rows if r["area"] is not None)
mid = len(known) // 2
median = known[mid] if len(known) % 2 else (known[mid - 1] + known[mid]) / 2
rows = [dict(r, area=median) if r["area"] is None else r for r in rows]
n_test = int(len(rows) * 0.25)
train, test = rows[:-n_test], rows[-n_test:]
districts = sorted(bonus)

def to_features(r):
    return [r["area"], r["rooms"]] + [1 if r["district"] == d else 0 for d in districts]

X_train = [to_features(r) for r in train]
y_train = [r["price"] for r in train]
X_test = [to_features(r) for r in test]
y_test = [r["price"] for r in test]
def mae(y_true, y_pred):
    return sum(abs(a - b) for a, b in zip(y_true, y_pred)) / len(y_true)

mean_price = sum(y_train) / len(y_train)
baseline = [mean_price] * len(y_test)
print("MAE базовой модели:", round(mae(y_test, baseline)))
```

Это та планка, которую нужно побить.

Сравни ошибку модели и базовой «заглушки» на крошечном примере:

```predict
y_test = [10, 20, 30, 40]
pred = [12, 18, 33, 37]
mean_train = 25

mae = sum(abs(a - b) for a, b in zip(y_test, pred)) / len(y_test)
base = sum(abs(a - mean_train) for a in y_test) / len(y_test)
print(mae, base, 1 - mae / base)
--- explain
Ошибки модели — `2, 2, 3, 3`, их среднее `2.5`. Ошибки заглушки «всегда 25» — `15, 5, 5, 15`, среднее `10.0`. Модель снизила ошибку на `1 - 2.5 / 10.0 = 0.75`, то есть на 75%.
```

## Шаг 5. Обучаем модель

Теперь настоящая модель. Линейная регрессия из sklearn найдёт коэффициенты для каждого столбца:

```python
import random

random.seed(1)
bonus = {"центр": 2_000_000, "север": 500_000, "юг": 0}
rows = []
for _ in range(120):
    area = random.randint(25, 120)
    rooms = max(1, min(4, area // 30))
    district = random.choice(list(bonus))
    price = 80_000 * area + 300_000 * rooms + bonus[district] + random.randint(-400_000, 400_000)
    rows.append({"area": area, "rooms": rooms, "district": district, "price": price})
for r in random.sample(rows, 10):
    r["area"] = None
known = sorted(r["area"] for r in rows if r["area"] is not None)
mid = len(known) // 2
median = known[mid] if len(known) % 2 else (known[mid - 1] + known[mid]) / 2
rows = [dict(r, area=median) if r["area"] is None else r for r in rows]
n_test = int(len(rows) * 0.25)
train, test = rows[:-n_test], rows[-n_test:]
districts = sorted(bonus)

def to_features(r):
    return [r["area"], r["rooms"]] + [1 if r["district"] == d else 0 for d in districts]

X_train = [to_features(r) for r in train]
y_train = [r["price"] for r in train]
X_test = [to_features(r) for r in test]
y_test = [r["price"] for r in test]
from sklearn.linear_model import LinearRegression

def mae(y_true, y_pred):
    return sum(abs(a - b) for a, b in zip(y_true, y_pred)) / len(y_true)

model = LinearRegression().fit(X_train, y_train)
pred = model.predict(X_test)
print("MAE линейной регрессии:", round(mae(y_test, pred)))

names = ["площадь", "комнаты"] + districts
for name, coef in zip(names, model.coef_):
    print(f"{name:>8}: {coef:>12,.0f}")
```

Ошибка упала примерно с двух миллионов до трёхсот-четырёхсот тысяч. Коэффициенты читаются как «на сколько рублей растёт цена»: каждый лишний квадратный метр добавляет около 54 тысяч, а район «центр» заметно дороже «юга».

Почему коэффициент при площади меньше настоящих 80 тысяч? Потому что площадь и число комнат связаны (больше площадь, больше комнат), и модель делит их вклад между двумя признаками.

## Шаг 6. Пробуем другие модели

Каркас готов, поэтому заменить модель легко: достаточно поменять одну строку. Сравним три варианта по одной и той же метрике:

```python
import random

random.seed(1)
bonus = {"центр": 2_000_000, "север": 500_000, "юг": 0}
rows = []
for _ in range(120):
    area = random.randint(25, 120)
    rooms = max(1, min(4, area // 30))
    district = random.choice(list(bonus))
    price = 80_000 * area + 300_000 * rooms + bonus[district] + random.randint(-400_000, 400_000)
    rows.append({"area": area, "rooms": rooms, "district": district, "price": price})
for r in random.sample(rows, 10):
    r["area"] = None
known = sorted(r["area"] for r in rows if r["area"] is not None)
mid = len(known) // 2
median = known[mid] if len(known) % 2 else (known[mid - 1] + known[mid]) / 2
rows = [dict(r, area=median) if r["area"] is None else r for r in rows]
n_test = int(len(rows) * 0.25)
train, test = rows[:-n_test], rows[-n_test:]
districts = sorted(bonus)

def to_features(r):
    return [r["area"], r["rooms"]] + [1 if r["district"] == d else 0 for d in districts]

X_train = [to_features(r) for r in train]
y_train = [r["price"] for r in train]
X_test = [to_features(r) for r in test]
y_test = [r["price"] for r in test]
from sklearn.linear_model import LinearRegression
from sklearn.tree import DecisionTreeRegressor
from sklearn.ensemble import RandomForestRegressor

def mae(y_true, y_pred):
    return sum(abs(a - b) for a, b in zip(y_true, y_pred)) / len(y_true)

models = {
    "линейная регрессия": LinearRegression(),
    "дерево (глубина 4)": DecisionTreeRegressor(max_depth=4, random_state=0),
    "случайный лес": RandomForestRegressor(n_estimators=50, random_state=0),
}
for name, m in models.items():
    m.fit(X_train, y_train)
    print(f"{name:<20} MAE = {mae(y_test, m.predict(X_test)):>10,.0f}")
```

Лес оказывается лучше: он ловит нелинейность. Но данных мало, поэтому тест из 30 объектов даёт шумную оценку. Для надёжности используют кросс-валидацию (`cross_val_score`), а для лучших настроек — `GridSearchCV`, как мы разбирали в прошлом уроке.

## Шаг 7. Что дальше

Типичный план улучшения проекта:

1. Добавить новые признаки: этаж, расстояние до метро, год постройки.
2. Собрать всё в `Pipeline` с `ColumnTransformer`, чтобы препроцессинг не мог «протечь».
3. Подобрать гиперпараметры через `GridSearchCV`.
4. Посмотреть на самые крупные ошибки: возможно, в данных опечатки.
5. Только в самом конце один раз проверить на тесте.

```tip
Всегда начинай с простого: базовая модель, потом линейная, потом сложная. Если сложная выигрывает мало, ей не стоит верить без проверки. Часто главный прирост даёт не алгоритм, а чистка данных и хорошие признаки.
```

```fact
Профессионалы тратят на подготовку и очистку данных до 80% времени проекта, а на сами модели остаётся малая часть. Поэтому задачи этого урока посвящены именно шагам подготовки.
```

```quiz
? Зачем в проекте нужна базовая модель, которая всем предсказывает среднюю цену?
- Чтобы она использовалась в продакшене
+ Чтобы получить планку: настоящая модель должна быть заметно лучше
- Чтобы заполнить пропуски в данных
> Базовая модель задаёт точку отсчёта. Если сложная модель не обгоняет «среднее по больнице», усилия потрачены зря.
```

```quiz
? Тестовая выборка должна использоваться:
- На каждом шаге, чтобы следить за прогрессом
- Для подбора числа соседей и глубины дерева
+ Один раз в конце, для итоговой оценки
> Если по тесту подбирать решения, он «утекает» в обучение, и итоговая оценка оптимистична. Для подбора есть кросс-валидация на train.
```

```quiz
? MAE модели равна 350 000 для цен в рублях. Как это читать?
+ В среднем предсказание отличается от реальной цены на 350 тысяч рублей
- Модель верно угадывает 350 000 квартир
- Цена всегда занижена на 350 тысяч
> MAE — среднее абсолютное отклонение в тех же единицах, что и цель. Знак ошибки не учитывается.
```

```exercise
# Разбиение на train и test
Напиши функцию `split_data(rows, test_ratio)`. Тестовая часть — **последние** `int(len(rows) * test_ratio)` элементов, обучающая — все остальные (порядок сохраняется). Верни кортеж `(train, test)`. Если тестовая часть получилась пустой, всё равно верни `(rows, [])`.
--- starter
def split_data(rows, test_ratio):
    return rows, rows
--- tests
tr, te = split_data(list(range(10)), 0.3)
assert tr == [0, 1, 2, 3, 4, 5, 6] and te == [7, 8, 9], "10 строк, 30% → 3 в тест"
tr, te = split_data(list("abcdefgh"), 0.25)
assert tr == list("abcdef") and te == ["g", "h"], "8 строк, 25% → 2 в тест (последние)"
tr, te = split_data([1, 2, 3], 0.1)
assert tr == [1, 2, 3] and te == [], "int(3 * 0.1) = 0 → тест пустой"
tr, te = split_data([], 0.5)
assert tr == [] and te == [], "Пустые данные → два пустых списка"
data = list(range(20))
tr, te = split_data(data, 0.2)
assert len(tr) + len(te) == 20 and tr + te == data, "Вместе train и test дают исходные данные по порядку"
assert data == list(range(20)), "Исходный список менять нельзя"
--- solution
def split_data(rows, test_ratio):
    n_test = int(len(rows) * test_ratio)
    cut = len(rows) - n_test
    return rows[:cut], rows[cut:]
--- hint
Посчитай `n_test = int(len(rows) * test_ratio)`, найди границу `cut = len(rows) - n_test` и сделай два среза: `rows[:cut]` и `rows[cut:]`. Срез `[cut:]` при `cut == len(rows)` даёт пустой список.
```

```exercise
# Признаки квартиры
Напиши функцию `to_features(row, districts)`. `row` — словарь с ключами `"area"`, `"rooms"` и `"district"`. Верни список: `[площадь, комнаты]`, а за ними one-hot кодирование района в порядке списка `districts` (1 на месте своего района, остальные 0). Если района нет в `districts`, все one-hot значения равны 0.
--- starter
def to_features(row, districts):
    return []
--- tests
ds = ["центр", "север", "юг"]
assert to_features({"area": 50, "rooms": 2, "district": "север"}, ds) == [50, 2, 0, 1, 0], "Район «север» → вторая единица"
assert to_features({"area": 30, "rooms": 1, "district": "центр"}, ds) == [30, 1, 1, 0, 0], "Район «центр» → первая единица"
assert to_features({"area": 99, "rooms": 4, "district": "запад"}, ds) == [99, 4, 0, 0, 0], "Неизвестный район → нули"
assert to_features({"area": 45.5, "rooms": 2, "district": "b"}, ["a", "b"]) == [45.5, 2, 0, 1], "Работает с другими списками районов"
assert to_features({"area": 10, "rooms": 1, "district": "x"}, []) == [10, 1], "Без районов только два числовых признака"
--- solution
def to_features(row, districts):
    return [row["area"], row["rooms"]] + [1 if row["district"] == d else 0 for d in districts]
--- hint
Начни со списка `[row["area"], row["rooms"]]` и добавь к нему (через `+`) список `[1 if row["district"] == d else 0 for d in districts]`.
```

```exercise
# Заполнение пропусков без утечки
Напиши функцию `fill_area(train, test)`. Это списки словарей с ключом `"area"`, где пропуск — `None`. Посчитай **медиану** площади по известным значениям `train` (для чётного количества — среднее двух центральных). Верни кортеж `(train_filled, test_filled)`: новые списки словарей, где `None` заменён на эту медиану. Исходные словари менять нельзя. Если в `train` нет известных значений, используй `0`.
--- starter
def fill_area(train, test):
    return train, test
--- tests
train = [{"area": 40}, {"area": None}, {"area": 60}, {"area": 100}]
test = [{"area": None}, {"area": 500}]
tr, te = fill_area(train, test)
assert [r["area"] for r in tr] == [40, 60, 60, 100], "Медиана известных [40, 60, 100] равна 60"
assert [r["area"] for r in te] == [60, 500], "В test пропуск заменён медианой train, а не test"
tr, te = fill_area([{"area": 10}, {"area": 30}, {"area": None}], [{"area": None}])
assert te == [{"area": 20.0}], "Чётное число известных: медиана (10 + 30) / 2 = 20"
tr, te = fill_area([{"area": None}], [{"area": None}, {"area": 8}])
assert [r["area"] for r in tr] == [0] and [r["area"] for r in te] == [0, 8], "Нет известных значений → 0"
src = [{"area": None, "price": 5}]
tr, te = fill_area(src, [])
assert src[0]["area"] is None, "Исходные словари менять нельзя"
assert tr[0]["price"] == 5, "Остальные поля сохраняются"
tr, te = fill_area([{"area": 1}, {"area": 2}, {"area": 3}], [{"area": None}])
assert te[0]["area"] == 2, "Значения test не влияют на медиану, а выбросы в train сдвигают её слабо"
--- solution
def fill_area(train, test):
    known = sorted(r["area"] for r in train if r["area"] is not None)
    if not known:
        median = 0
    else:
        mid = len(known) // 2
        if len(known) % 2:
            median = known[mid]
        else:
            median = (known[mid - 1] + known[mid]) / 2
    def fill(rows):
        return [dict(r, area=median) if r["area"] is None else dict(r) for r in rows]
    return fill(train), fill(test)
--- hint
Отсортируй известные площади из `train`. При нечётной длине медиана — элемент `known[len(known) // 2]`, при чётной — среднее двух средних. Затем пройди по обоим спискам и подставь её вместо `None`, копируя словари через `dict(r, area=...)`.
```

```order
# Базовая модель и метрика
Расставь строки так, чтобы программа отделила последние два значения в тест, посчитала базовое предсказание по train и ошибку MAE на тесте и напечатала оба числа.
--- lines
y = [3, 5, 7, 9, 11, 13]
n_test = 2
y_train, y_test = y[:-n_test], y[-n_test:]
baseline = sum(y_train) / len(y_train)
mae = sum(abs(v - baseline) for v in y_test) / len(y_test)
print(baseline, mae)
--- explain
Сначала данные и размер теста, потом разбиение. Базовое предсказание берётся только из `y_train`, поэтому оно считается после разбиения. Ошибка на тесте — последняя, потому что ей нужны и `baseline`, и `y_test`.
```

```exercise
# Отчёт по модели
Напиши функцию `report(y_train, y_test, y_pred)`. Она сравнивает модель с базовой («всегда предсказывать среднее `y_train`») и возвращает словарь с тремя ключами: `"mae"` — MAE модели на тесте, `"baseline_mae"` — MAE базовой модели на тесте, `"improvement"` — на какую долю модель снизила ошибку базовой: `1 - mae / baseline_mae`. Если `baseline_mae` равна 0, `improvement` равен 0. Числа округли до двух знаков через `round(..., 2)`.
--- starter
def report(y_train, y_test, y_pred):
    return {}
--- tests
r = report([10, 20, 30], [20, 20], [20, 20])
assert r == {"mae": 0.0, "baseline_mae": 0.0, "improvement": 0}, "Идеальная модель и идеальное среднее: все нули"
r = report([0, 10], [0, 10], [0, 10])
assert r["mae"] == 0 and r["baseline_mae"] == 5 and r["improvement"] == 1.0, "Идеальная модель: ошибка 0, улучшение 100%"
r = report([10, 20, 30], [10, 30], [15, 25])
assert r["baseline_mae"] == 10.0, "Среднее train 20, ошибки 10 и 10 → MAE 10"
assert r["mae"] == 5.0, "Ошибки модели 5 и 5 → MAE 5"
assert r["improvement"] == 0.5, "Ошибка снизилась вдвое → 0.5"
r = report([5, 5], [5, 15], [20, 20])
assert r["improvement"] == -1.0 and r["improvement"] < 0, "Модель хуже базовой → отрицательное улучшение"
assert set(r) == {"mae", "baseline_mae", "improvement"}, "В словаре ровно три ключа"
r = report([100, 200], [150, 250, 170], [140, 260, 180])
assert r["mae"] == 10.0 and r["baseline_mae"] == round((0 + 100 + 20) / 3, 2), "Работает на выборках произвольного размера"
--- solution
def report(y_train, y_test, y_pred):
    mean = sum(y_train) / len(y_train)
    mae = sum(abs(a - b) for a, b in zip(y_test, y_pred)) / len(y_test)
    base = sum(abs(a - mean) for a in y_test) / len(y_test)
    improvement = 0 if base == 0 else 1 - mae / base
    return {
        "mae": round(mae, 2),
        "baseline_mae": round(base, 2),
        "improvement": round(improvement, 2),
    }
--- hint
Среднее `y_train` — это предсказание базовой модели для каждого объекта теста. MAE — среднее от `abs(реальное - предсказанное)`. Не забудь защиту от деления на ноль.
```
