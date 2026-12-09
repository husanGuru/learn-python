---
title: "Графики в matplotlib"
xp: 30
minutes: 15
---

Таблицу из тысячи строк глазами не прочитать, а на графике рост, провал или странный выброс видно сразу. **matplotlib** — самая известная библиотека графиков в Python; на ней построены и многие другие.

```info
Редактор на этом сайте показывает только текст, поэтому картинку ты здесь не увидишь. Зато график — это обычный объект Python: мы будем строить его и «расспрашивать» о содержимом. Чтобы посмотреть на результат, запусти тот же код на своём компьютере и добавь в конце `plt.show()`.

Строка `matplotlib.use("Agg")` включает режим рисования без окна.
```

## Figure и Axes

- **Figure** — весь лист;
- **Axes** — одна область с осями, на которой и рисуют.

Обе вещи создаёт `plt.subplots()`:

```python
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

fig, ax = plt.subplots()
ax.plot([1, 2, 3, 4], [10, 20, 15, 30])
print(type(fig).__name__)
print(type(ax).__name__)
print("Линий на графике:", len(ax.lines))
```

`ax.plot(x, y)` соединяет точки линией: первый список — по горизонтали, второй — по вертикали.

Построение графика — всегда одна и та же цепочка шагов:

```flow
Данные | списки, `Series` или столбцы `DataFrame`
Figure и Axes | `fig, ax = plt.subplots()`
Рисунок | `ax.plot`, `ax.bar`, `ax.hist`, `ax.scatter`
Подписи | `set_title`, `set_xlabel`, `set_ylabel`, `legend`
Результат | `plt.show()` на компьютере или `fig.savefig("файл.png")`
```

## Подписи

График без подписей бесполезен: непонятно, что отложено по осям. Всегда задавай заголовок и названия осей, а если линий несколько — легенду.

```python
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

months = [1, 2, 3, 4]
fig, ax = plt.subplots()
ax.plot(months, [10, 14, 13, 20], label="Ташкент", marker="o")
ax.plot(months, [7, 9, 12, 11], label="Самарканд", linestyle="--")
ax.set_title("Продажи")
ax.set_xlabel("Месяц")
ax.set_ylabel("Млн сум")
ax.legend()

print(ax.get_title(), "|", ax.get_xlabel(), "|", ax.get_ylabel())
for line in ax.lines:
    print(line.get_label(), line.get_ydata().tolist())
```

## Столбцы: сравнить категории

Линия показывает изменение во времени. Для сравнения категорий (города, товары) берут столбчатую диаграмму `bar`:

```python
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

fig, ax = plt.subplots()
ax.bar(["чай", "кофе", "сок"], [40, 25, 10])
ax.set_title("Чашек за день")

for bar in ax.patches:
    print("высота столбца:", bar.get_height())
```

Подписи и значения для столбцов должны идти парами. Если отсортировать только значения, пары разъедутся. Подумай, что получится:

```predict
scores = {"Али": 70, "Вера": 95, "Нур": 80}
names = list(scores)
values = sorted(scores.values(), reverse=True)
print(list(zip(names, values)))
--- explain
Имена остались в исходном порядке, а числа отсортировались отдельно, поэтому пары перепутались: у `Али` оказалось `95`, хотя на самом деле у него `70`. Сортировать нужно сами пары: `sorted(scores.items(), key=..., reverse=True)` — как в задаче про рейтинг.
```

## Гистограмма и точки

`hist` показывает, как распределены значения: делит диапазон на интервалы (bins) и считает, сколько чисел попало в каждый. `scatter` рисует точки и помогает увидеть связь двух величин.

```python
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

ages = [18, 19, 21, 22, 22, 25, 31, 34, 47]
fig, (left, right) = plt.subplots(1, 2, figsize=(10, 4))

counts, edges, _ = left.hist(ages, bins=3)
left.set_title("Возраст")
print("в интервалах:", counts.tolist())
print("границы:", [round(float(e), 1) for e in edges])

right.scatter([1, 2, 3, 4], [52, 61, 70, 85])
right.set_title("Часы учёбы и балл")
print("точек:", len(right.collections[0].get_offsets()))
```

`plt.subplots(1, 2)` создаёт одну строку из двух графиков; каждый настраивается отдельно.

## График прямо из pandas

У `Series` и `DataFrame` есть метод `plot`, который вызывает matplotlib за тебя и берёт подписи из индекса:

```python
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd

sales = pd.Series({"Ташкент": 120, "Бухара": 45, "Самарканд": 80})
fig, ax = plt.subplots()
sales.sort_values(ascending=False).plot(kind="bar", ax=ax)
ax.set_ylabel("Заказы")

print([t.get_text() for t in ax.get_xticklabels()])
print([int(p.get_height()) for p in ax.patches])
```

## Сохранить в файл

На своём компьютере готовый лист сохраняют так:

```python static
fig.tight_layout()           # чтобы подписи не обрезались
fig.savefig("sales.png", dpi=150)
plt.close(fig)               # освободить память
```

```tip
Ось значений у столбчатой диаграммы начинай с нуля. Если обрезать её снизу, разница в 2% будет выглядеть как разница в разы.
```

```quiz
? Что такое `Axes` в matplotlib?
- Только горизонтальная и вертикальная линии
+ Область построения со своими осями, данными и подписями
- Файл с картинкой
> `Figure` — весь лист, а `Axes` — один график на нём. На листе их может быть несколько.
```

```quiz
? Какой график подойдёт, чтобы увидеть распределение зарплат 500 сотрудников?
- Линейный `plot`
+ Гистограмма `hist`
- График из двух столбцов
> Гистограмма показывает, сколько значений попадает в каждый интервал.
```

```order
# Считаем гистограмму вручную
Расставь строки так, чтобы программа посчитала, сколько возрастов попало в каждый интервал `[18, 25)`, `[25, 35)`, `[35, 48)`, и напечатала `[5, 3, 1]`.
--- lines
ages = [18, 19, 21, 22, 22, 25, 31, 34, 47]
edges = [18, 25, 35, 48]
counts = []
for lo, hi in zip(edges, edges[1:]):
    counts.append(sum(1 for a in ages if lo <= a < hi))
print(counts)
--- explain
Данные и границы интервалов нужны до цикла, как и пустой список для ответа. Цикл идёт по парам соседних границ, а печатать результат можно после цикла. Именно так `hist` решает, сколько значений попало в каждую «корзину».
```

```exercise
# Первый график
Напиши функцию `temperature_chart(days, temps)`: она создаёт график, рисует линию температуры, ставит заголовок `Температура`, подписи осей `День` и `°C` и возвращает `fig`.
--- starter
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

def temperature_chart(days, temps):
    pass
--- tests
fig = temperature_chart([1, 2, 3], [20, 25, 22])
ax = fig.axes[0]
assert ax.get_title() == "Температура", "Заголовок «Температура»"
assert ax.get_xlabel() == "День" and ax.get_ylabel() == "°C", "Оси подписаны «День» и «°C»"
assert len(ax.lines) == 1, "На графике одна линия"
assert list(ax.lines[0].get_xdata()) == [1, 2, 3], "По горизонтали дни"
assert list(ax.lines[0].get_ydata()) == [20, 25, 22], "По вертикали температуры"
plt.close("all")
other = temperature_chart([5, 6], [-1, -4]).axes[0]
assert list(other.lines[0].get_ydata()) == [-1, -4], "Функция рисует переданные данные"
plt.close("all")
--- solution
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

def temperature_chart(days, temps):
    fig, ax = plt.subplots()
    ax.plot(days, temps)
    ax.set_title("Температура")
    ax.set_xlabel("День")
    ax.set_ylabel("°C")
    return fig
--- hint
Начни с `fig, ax = plt.subplots()`, дальше `ax.plot` и три метода `set_...`. Не забудь `return fig`.
```

```exercise
# Рейтинг столбцами
Напиши функцию `rating_chart(scores)`: `scores` — словарь `имя: балл`. Построй столбчатую диаграмму, где столбцы идут от большего балла к меньшему, поставь заголовок `Рейтинг` и верни `fig`.
--- starter
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

def rating_chart(scores):
    fig, ax = plt.subplots()
    return fig
--- tests
fig = rating_chart({"Али": 70, "Вера": 95, "Нур": 80})
fig.canvas.draw()
ax = fig.axes[0]
assert ax.get_title() == "Рейтинг", "Заголовок «Рейтинг»"
assert [p.get_height() for p in ax.patches] == [95, 80, 70], "Столбцы по убыванию балла"
assert [t.get_text() for t in ax.get_xticklabels()] == ["Вера", "Нур", "Али"], "Имена подписаны под своими столбцами"
plt.close("all")
fig2 = rating_chart({"a": 1, "b": 3})
fig2.canvas.draw()
assert [p.get_height() for p in fig2.axes[0].patches] == [3, 1], "Работает на других данных"
plt.close("all")
--- solution
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

def rating_chart(scores):
    ordered = sorted(scores.items(), key=lambda pair: pair[1], reverse=True)
    names = [name for name, _ in ordered]
    values = [value for _, value in ordered]
    fig, ax = plt.subplots()
    ax.bar(names, values)
    ax.set_title("Рейтинг")
    return fig
--- hint
Отсортируй `scores.items()` по второму элементу с `reverse=True`, раздели на два списка и передай в `ax.bar`.
```

```exercise
# Отчёт из двух графиков
Директору нужен один лист с двумя графиками рядом. Напиши функцию `dashboard(df)`: в таблице колонки `month`, `income`, `expense`. Слева (заголовок `Деньги`) — две линии с метками `Доход` и `Расход` и легенда. Справа (заголовок `Прибыль`) — столбцы прибыли `income - expense` по месяцам. Верни `fig`.
--- starter
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd

def dashboard(df):
    pass
--- tests
d = pd.DataFrame({"month": [1, 2, 3], "income": [100, 120, 90], "expense": [70, 80, 110]})
fig = dashboard(d)
assert len(fig.axes) == 2, "На листе два графика"
left, right = fig.axes
assert left.get_title() == "Деньги" and right.get_title() == "Прибыль", "Заголовки «Деньги» и «Прибыль»"
data = {line.get_label(): list(line.get_ydata()) for line in left.lines}
assert data == {"Доход": [100, 120, 90], "Расход": [70, 80, 110]}, "Две линии с метками «Доход» и «Расход»"
assert left.get_legend() is not None, "У левого графика есть легенда"
assert [p.get_height() for p in right.patches] == [30, 40, -20], "Столбцы показывают прибыль, в том числе убыток"
plt.close("all")
d2 = pd.DataFrame({"month": [7], "income": [5], "expense": [5]})
assert [p.get_height() for p in dashboard(d2).axes[1].patches] == [0], "Работает с одним месяцем"
plt.close("all")
--- solution
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd

def dashboard(df):
    fig, (left, right) = plt.subplots(1, 2, figsize=(10, 4))
    left.plot(df["month"], df["income"], label="Доход")
    left.plot(df["month"], df["expense"], label="Расход")
    left.set_title("Деньги")
    left.legend()
    right.bar(df["month"], df["income"] - df["expense"])
    right.set_title("Прибыль")
    return fig
--- hint
`plt.subplots(1, 2)` вернёт лист и пару областей. Метку линии задаёт `label=`, а легенду включает `legend()`.
```
