---
title: "Метрики качества"
xp: 30
minutes: 20
---

Слово «хорошая модель» ничего не значит, пока нет числа. **Метрика** — это способ посчитать, насколько прогнозы модели отличаются от правды. Для регрессии и классификации метрики разные, и выбор метрики часто важнее выбора алгоритма.

## Метрики регрессии

Допустим, модель предсказывает цену квартиры (в млн рублей). Для каждого объекта есть ошибка `y_true - y_pred`.

- **MAE** (средняя абсолютная ошибка) — среднее `|ошибка|`. Измеряется в тех же единицах, что и цель: «в среднем промахиваемся на 0.5 млн».
- **MSE** (средняя квадратичная ошибка) — среднее `ошибка²`. Сильно наказывает за крупные промахи.
- **RMSE** — корень из MSE, снова в исходных единицах.

```python
y_true = [3.0, 5.0, 2.5, 7.0]
y_pred = [2.5, 5.0, 4.0, 8.0]

errors = [t - p for t, p in zip(y_true, y_pred)]
mae = sum(abs(e) for e in errors) / len(errors)
mse = sum(e ** 2 for e in errors) / len(errors)

print("ошибки:", errors)
print("MAE =", mae)
print("MSE =", mse)
print("RMSE =", round(mse ** 0.5, 3))
```

Одна большая ошибка сильнее всего бьёт по MSE, а MAE на неё реагирует спокойнее:

```python
y_true = [10, 10, 10, 10]
small = [11, 9, 11, 9]      # четыре ошибки по 1
big = [10, 10, 10, 14]      # одна ошибка 4

for name, pred in [("small", small), ("big", big)]:
    errs = [t - p for t, p in zip(y_true, pred)]
    mae = sum(abs(e) for e in errs) / 4
    mse = sum(e * e for e in errs) / 4
    print(name, "MAE =", mae, "MSE =", mse)
```

У обоих вариантов суммарная абсолютная ошибка одинакова (4), MAE совпадает, а MSE у второго вчетверо больше.

## R²: сравнение с «глупой» моделью

Какая MAE считается хорошей? Зависит от масштаба данных. Коэффициент детерминации **R²** отвечает на вопрос иначе: «насколько мы лучше модели, которая всегда предсказывает среднее?»

`R² = 1 - (сумма квадратов ошибок модели) / (сумма квадратов отклонений от среднего)`

- `R² = 1` — идеальные прогнозы;
- `R² = 0` — не лучше, чем всегда говорить среднее;
- `R² < 0` — хуже, чем среднее.

```predict
y = [2, 4, 6]
ss_tot = sum((v - 4) ** 2 for v in y)
for pred in ([4, 4, 4], [6, 4, 2]):
    ss_res = sum((t - p) ** 2 for t, p in zip(y, pred))
    print(1 - ss_res / ss_tot)
--- explain
Среднее `y` равно `4`, поэтому `ss_tot = 4 + 0 + 4 = 8`. Прогноз «всегда среднее» ошибается ровно на столько же, `ss_res = 8`, и R² равен `0.0`. Прогноз `[6, 4, 2]` перевёрнут: `ss_res = 16 + 0 + 16 = 32`, R² получается `1 - 32 / 8 = -3.0`, то есть модель хуже заглушки.
```

```python
y_true = [3.0, 5.0, 2.5, 7.0]
y_pred = [2.5, 5.0, 4.0, 8.0]

mean = sum(y_true) / len(y_true)
ss_res = sum((t - p) ** 2 for t, p in zip(y_true, y_pred))
ss_tot = sum((t - mean) ** 2 for t in y_true)
print("R² =", round(1 - ss_res / ss_tot, 3))
```

Всё то же есть в `sklearn.metrics`:

```python
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score

y_true = [3.0, 5.0, 2.5, 7.0]
y_pred = [2.5, 5.0, 4.0, 8.0]

print(mean_absolute_error(y_true, y_pred))
print(mean_squared_error(y_true, y_pred))
print(round(r2_score(y_true, y_pred), 3))
```

## Метрики классификации: матрица ошибок

В бинарной классификации у каждого ответа четыре исхода. Положительный класс — тот, который мы ищем (болезнь, мошенничество, спам).

| | предсказали 1 | предсказали 0 |
|---|---|---|
| **на самом деле 1** | TP (верно нашли) | FN (пропустили) |
| **на самом деле 0** | FP (ложная тревога) | TN (верно отвергли) |

```python
y_true = [1, 0, 1, 1, 0, 0, 1, 0, 0, 0]
y_pred = [1, 0, 0, 1, 1, 0, 1, 0, 0, 0]

tp = sum(1 for t, p in zip(y_true, y_pred) if t == 1 and p == 1)
tn = sum(1 for t, p in zip(y_true, y_pred) if t == 0 and p == 0)
fp = sum(1 for t, p in zip(y_true, y_pred) if t == 0 and p == 1)
fn = sum(1 for t, p in zip(y_true, y_pred) if t == 1 and p == 0)
print("TP, TN, FP, FN =", tp, tn, fp, fn)
```

## Accuracy, precision, recall, F1

- **Accuracy** = (TP + TN) / всех — доля верных ответов.
- **Precision** = TP / (TP + FP) — когда модель говорит «1», как часто она права?
- **Recall** = TP / (TP + FN) — какую долю настоящих «1» мы нашли?
- **F1** — гармоническое среднее precision и recall: `2·P·R / (P + R)`.

```python
tp, tn, fp, fn = 3, 5, 1, 1

accuracy = (tp + tn) / (tp + tn + fp + fn)
precision = tp / (tp + fp)
recall = tp / (tp + fn)
f1 = 2 * precision * recall / (precision + recall)
print(round(accuracy, 3), round(precision, 3), round(recall, 3), round(f1, 3))
```

Что будет, если модель называет «1» всем подряд? Посчитай precision и recall в уме:

```predict
y_true = [1, 0, 0, 0]
y_pred = [1, 1, 1, 1]
tp = sum(t == 1 and p == 1 for t, p in zip(y_true, y_pred))
fp = sum(t == 0 and p == 1 for t, p in zip(y_true, y_pred))
fn = sum(t == 1 and p == 0 for t, p in zip(y_true, y_pred))
print(tp / (tp + fp), tp / (tp + fn))
--- explain
Единственная настоящая «1» найдена: `TP = 1`, пропусков нет: `FN = 0`, поэтому recall равен `1.0`. Зато три «ложные тревоги» (`FP = 3`) делают precision равным `1 / 4 = 0.25`. Высокий recall достигается ценой низкой precision, поэтому смотрят на обе метрики и на F1.
```

## Почему accuracy обманывает

Пусть мошеннических операций 1%. Модель, которая **всегда** отвечает «не мошенничество», имеет accuracy 99%, но не поймала ни одного мошенника:

```python
y_true = [1] * 10 + [0] * 990
y_pred = [0] * 1000

accuracy = sum(t == p for t, p in zip(y_true, y_pred)) / len(y_true)
tp = sum(1 for t, p in zip(y_true, y_pred) if t == 1 and p == 1)
fn = sum(1 for t, p in zip(y_true, y_pred) if t == 1 and p == 0)
print("accuracy =", accuracy)
print("recall   =", tp / (tp + fn))
```

```warn
При несбалансированных классах не опирайся на accuracy. Смотри на precision, recall и F1 именно для редкого класса.
```

Что важнее — зависит от цены ошибки. Для скрининга болезни дорого пропустить больного: нужен высокий **recall**. Для спам-фильтра дорого отправить важное письмо в спам: нужна высокая **precision**.

## Всё это в sklearn

```python
from sklearn.metrics import (accuracy_score, precision_score, recall_score,
                             f1_score, confusion_matrix)

y_true = [1, 0, 1, 1, 0, 0, 1, 0, 0, 0]
y_pred = [1, 0, 0, 1, 1, 0, 1, 0, 0, 0]

print(confusion_matrix(y_true, y_pred))
print("accuracy ", accuracy_score(y_true, y_pred))
print("precision", precision_score(y_true, y_pred))
print("recall   ", recall_score(y_true, y_pred))
print("f1       ", round(f1_score(y_true, y_pred), 3))
```

`confusion_matrix` возвращает строки по настоящим классам (0, затем 1), столбцы по предсказанным: `[[TN, FP], [FN, TP]]`.

```tip
Метрики считай на тестовой выборке, а не на обучающей: иначе оценка будет слишком радужной (мы это видели в прошлом уроке).
```

```quiz
? Модель находит 8 из 10 настоящих больных, но ещё 8 здоровых называет больными. Как называются эти 8 здоровых в матрице ошибок?
- TP
+ FP
- FN
> Предсказали «болен» (положительный класс), а на самом деле здоров: это ложная тревога, False Positive.
```

```quiz
? Для какой задачи важнее всего высокий recall?
- Рекомендовать фильм, который точно понравится
+ Выявлять редкую опасную болезнь на скрининге
- Подтверждать, что письмо точно спам
> Пропустить больного (FN) гораздо хуже, чем перепроверить здорового. Поэтому важно найти как можно больше настоящих случаев.
```

```quiz
? Что значит R² = 0 у модели регрессии?
- Идеальные прогнозы
+ Модель не лучше, чем всегда предсказывать среднее
- Все ответы неверны
> R² сравнивает модель с константным прогнозом среднего. Ноль означает отсутствие выигрыша, а отрицательные значения — проигрыш.
```

```exercise bug
# Перепутаны FP и FN: найди баг
Функция `precision_recall(y_true, y_pred)` должна вернуть кортеж `(precision, recall)` для бинарной классификации (положительный класс — `1`). Если знаменатель равен нулю, метрика равна `0.0`. Сейчас ложные тревоги и пропуски считаются наоборот, а на данных без единиц программа падает с делением на ноль. Исправь функцию.
--- starter
def precision_recall(y_true, y_pred):
    tp = fp = fn = 0
    for t, p in zip(y_true, y_pred):
        if p == 1 and t == 1:
            tp += 1
        elif p == 1 and t == 0:
            fn += 1
        elif p == 0 and t == 1:
            fp += 1
    precision = tp / (tp + fp)
    recall = tp / (tp + fn)
    return precision, recall
--- tests
assert precision_recall([1, 0, 0, 0], [1, 1, 1, 1]) == (0.25, 1.0), "Всем сказали «1»: precision 0.25, recall 1.0"
assert precision_recall([1, 1, 1, 0], [1, 0, 0, 0]) == (1.0, 1 / 3), "Нашли один из трёх: precision 1.0, recall 1/3"
assert precision_recall([1, 0, 1, 1, 0, 0, 1, 0, 0, 0], [1, 0, 0, 1, 1, 0, 1, 0, 0, 0]) == (0.75, 0.75), "Пример из урока"
assert precision_recall([0, 0], [0, 0]) == (0.0, 0.0), "Единиц нет совсем: обе метрики 0.0"
assert precision_recall([1, 1], [0, 0]) == (0.0, 0.0), "Ничего не нашли: обе метрики 0.0"
--- solution
def precision_recall(y_true, y_pred):
    tp = fp = fn = 0
    for t, p in zip(y_true, y_pred):
        if p == 1 and t == 1:
            tp += 1
        elif p == 1 and t == 0:
            fp += 1
        elif p == 0 and t == 1:
            fn += 1
    precision = tp / (tp + fp) if tp + fp else 0.0
    recall = tp / (tp + fn) if tp + fn else 0.0
    return precision, recall
--- hint
Ложная тревога (FP) — предсказали `1`, а на деле `0`. Пропуск (FN) — наоборот. И перед делением проверь, что знаменатель не нулевой.
```

```exercise
# MAE и MSE
Напиши функции `mae(y_true, y_pred)` и `mse(y_true, y_pred)`, возвращающие среднюю абсолютную и среднюю квадратичную ошибку. Для пустых списков верни `0`.
--- starter
def mae(y_true, y_pred):
    pass

def mse(y_true, y_pred):
    pass
--- tests
assert mae([3, 5, 2.5, 7], [2.5, 5, 4, 8]) == 0.75, "mae для примера из урока → 0.75"
assert mse([3, 5, 2.5, 7], [2.5, 5, 4, 8]) == 0.875, "mse для примера из урока → 0.875"
assert mae([1, 2, 3], [1, 2, 3]) == 0, "Идеальные прогнозы: ошибка 0"
assert mae([10, 10], [14, 6]) == 4, "Знак ошибки не важен: |−4| и |4|"
assert mse([0, 0, 0, 0], [0, 0, 0, 4]) == 4, "mse([0,0,0,0], [0,0,0,4]) → 16 / 4 = 4"
assert mae([], []) == 0 and mse([], []) == 0, "Пустые списки → 0"
assert mae([5], [2]) == 3 and mse([5], [2]) == 9, "Один элемент"
--- solution
def mae(y_true, y_pred):
    if not y_true:
        return 0
    return sum(abs(t - p) for t, p in zip(y_true, y_pred)) / len(y_true)

def mse(y_true, y_pred):
    if not y_true:
        return 0
    return sum((t - p) ** 2 for t, p in zip(y_true, y_pred)) / len(y_true)
--- hint
Пройди парами через `zip(y_true, y_pred)`, сложи `abs(t - p)` или `(t - p) ** 2` и раздели на длину. Для пустого списка сделай ранний `return 0`.
```

```exercise
# Матрица ошибок и метрики
Напиши функцию `confusion(y_true, y_pred)`, которая возвращает кортеж `(tp, tn, fp, fn)` для бинарной классификации (положительный класс — `1`). Затем напиши `precision_recall(y_true, y_pred)`, которая возвращает кортеж `(precision, recall)`. Если знаменатель равен нулю, соответствующая метрика равна `0.0`.
--- starter
def confusion(y_true, y_pred):
    pass

def precision_recall(y_true, y_pred):
    pass
--- tests
yt = [1, 0, 1, 1, 0, 0, 1, 0, 0, 0]
yp = [1, 0, 0, 1, 1, 0, 1, 0, 0, 0]
assert confusion(yt, yp) == (3, 5, 1, 1), "Для примера из урока (TP, TN, FP, FN) = (3, 5, 1, 1)"
assert precision_recall(yt, yp) == (0.75, 0.75), "precision и recall = 0.75"
assert confusion([1, 1, 1], [0, 0, 0]) == (0, 0, 0, 3), "Всё пропущено: FN = 3"
assert precision_recall([1, 1, 1], [0, 0, 0]) == (0.0, 0.0), "Ничего не предсказали положительным: precision = 0.0, recall = 0.0"
assert precision_recall([0, 0], [0, 0]) == (0.0, 0.0), "Положительных нет совсем: обе метрики 0.0"
assert precision_recall([1, 0, 0, 0], [1, 1, 1, 1]) == (0.25, 1.0), "Всех назвали положительными: precision 0.25, recall 1.0"
assert confusion([1, 0], [1, 0]) == (1, 1, 0, 0), "Идеальный случай"
--- solution
def confusion(y_true, y_pred):
    tp = tn = fp = fn = 0
    for t, p in zip(y_true, y_pred):
        if t == 1 and p == 1:
            tp += 1
        elif t == 0 and p == 0:
            tn += 1
        elif t == 0 and p == 1:
            fp += 1
        else:
            fn += 1
    return tp, tn, fp, fn

def precision_recall(y_true, y_pred):
    tp, tn, fp, fn = confusion(y_true, y_pred)
    precision = tp / (tp + fp) if tp + fp else 0.0
    recall = tp / (tp + fn) if tp + fn else 0.0
    return precision, recall
--- hint
В цикле по парам `(t, p)` увеличивай нужный счётчик. Для метрик используй `confusion`, а перед делением проверяй, что знаменатель не равен нулю.
```

```exercise
# F1 и выбор порога
Классификатор выдаёт вероятности. Напиши функцию `f1_at(y_true, probs, threshold)`: объект предсказывается как `1`, если `prob >= threshold`. Верни F1 (`2·P·R / (P + R)`), а если `P + R == 0` — `0.0`. Затем напиши `best_threshold(y_true, probs, thresholds)`, которая возвращает порог из списка с наибольшим F1 (при равенстве — наименьший порог).
--- starter
def f1_at(y_true, probs, threshold):
    pass

def best_threshold(y_true, probs, thresholds):
    pass
--- tests
yt = [1, 1, 0, 1, 0, 0]
pr = [0.9, 0.6, 0.55, 0.4, 0.3, 0.1]
assert round(f1_at(yt, pr, 0.5), 3) == 0.667, "Порог 0.5: TP=2, FP=1, FN=1 → F1 = 0.667"
assert round(f1_at(yt, pr, 0.35), 3) == 0.857, "Порог 0.35: TP=3, FP=1, FN=0 → P = 0.75, R = 1, F1 = 0.857"
assert f1_at(yt, pr, 0.95) == 0.0, "При пороге 0.95 никого не нашли → 0.0"
assert round(f1_at(yt, pr, 0.0), 3) == 0.667, "Порог 0: все предсказаны как 1, P = 0.5, R = 1 → F1 = 0.667"
assert best_threshold(yt, pr, [0.2, 0.35, 0.5, 0.7]) == 0.35, "Лучший порог для примера — 0.35"
assert best_threshold(yt, pr, [0.7, 0.5, 0.35]) == 0.35, "Порядок порогов не важен"
assert best_threshold([1, 0], [0.8, 0.2], [0.1, 0.5, 0.9]) == 0.5, "При равенстве F1 выбираем наименьший из лучших: 0.5 (F1 = 1.0)"
assert best_threshold([1, 0], [0.8, 0.2], [0.3, 0.5]) == 0.3, "0.3 и 0.5 дают F1 = 1.0 — берём наименьший (0.3)"
--- solution
def f1_at(y_true, probs, threshold):
    tp = fp = fn = 0
    for t, p in zip(y_true, probs):
        pred = 1 if p >= threshold else 0
        if pred == 1 and t == 1:
            tp += 1
        elif pred == 1 and t == 0:
            fp += 1
        elif pred == 0 and t == 1:
            fn += 1
    precision = tp / (tp + fp) if tp + fp else 0.0
    recall = tp / (tp + fn) if tp + fn else 0.0
    if precision + recall == 0:
        return 0.0
    return 2 * precision * recall / (precision + recall)

def best_threshold(y_true, probs, thresholds):
    best, best_f1 = None, -1
    for th in sorted(thresholds):
        f1 = f1_at(y_true, probs, th)
        if f1 > best_f1:
            best, best_f1 = th, f1
    return best
--- hint
В `f1_at` сначала превращай вероятности в 0/1, потом считай TP, FP, FN. В `best_threshold` перебирай `sorted(thresholds)` и обновляй лучший только при строго большем F1.
```

```exercise
# Отчёт для мошеннического фильтра
Напиши функцию `report(y_true, y_pred)`, которая возвращает словарь с ключами `"accuracy"`, `"precision"`, `"recall"`, `"f1"` (все значения округли `round(..., 3)`; деление на ноль даёт `0.0`). Также функция должна уметь определить «обманчивую» ситуацию: ключ `"misleading"` равен `True`, если `accuracy >= 0.9`, а `recall < 0.5`, иначе `False`.
--- starter
def report(y_true, y_pred):
    return {}
--- tests
r = report([1, 0, 1, 1, 0, 0, 1, 0, 0, 0], [1, 0, 0, 1, 1, 0, 1, 0, 0, 0])
assert r["accuracy"] == 0.8, "accuracy = 0.8"
assert r["precision"] == 0.75 and r["recall"] == 0.75, "precision = recall = 0.75"
assert r["f1"] == 0.75, "f1 = 0.75"
assert r["misleading"] is False, "Accuracy 0.8 — не «обманчивый» случай"
r = report([1] * 10 + [0] * 990, [0] * 1000)
assert r["accuracy"] == 0.99 and r["recall"] == 0.0, "Модель «всегда 0»: accuracy 0.99, recall 0"
assert r["precision"] == 0.0 and r["f1"] == 0.0, "Нет предсказанных единиц: precision и f1 равны 0.0"
assert r["misleading"] is True, "Accuracy высокая, recall низкий → misleading"
r = report([1, 1, 0, 0, 0, 0, 0, 0, 0, 0], [1, 1, 0, 0, 0, 0, 0, 0, 0, 0])
assert r["f1"] == 1.0 and r["misleading"] is False, "Идеальная модель"
r = report([1, 0, 0], [1, 1, 0])
assert r["precision"] == 0.5 and r["recall"] == 1.0 and r["f1"] == 0.667, "precision 0.5, recall 1.0, f1 0.667"
--- solution
def report(y_true, y_pred):
    tp = tn = fp = fn = 0
    for t, p in zip(y_true, y_pred):
        if t == 1 and p == 1:
            tp += 1
        elif t == 0 and p == 0:
            tn += 1
        elif t == 0 and p == 1:
            fp += 1
        else:
            fn += 1
    total = tp + tn + fp + fn
    accuracy = (tp + tn) / total if total else 0.0
    precision = tp / (tp + fp) if tp + fp else 0.0
    recall = tp / (tp + fn) if tp + fn else 0.0
    f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
    return {
        "accuracy": round(accuracy, 3),
        "precision": round(precision, 3),
        "recall": round(recall, 3),
        "f1": round(f1, 3),
        "misleading": accuracy >= 0.9 and recall < 0.5,
    }
--- hint
Посчитай TP, TN, FP, FN одним циклом, затем каждую метрику с защитой от деления на ноль. Условие `misleading` проверяй на неокруглённых значениях.
```
