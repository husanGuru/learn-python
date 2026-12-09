---
title: "Проект: «Угадай число»"
xp: 40
minutes: 25
---

Пора собрать настоящую программу. Мы напишем игру «Угадай число»: компьютер загадывает число от 1 до 100, а игрок пытается его угадать, получая подсказки «больше» или «меньше». В конце игра считает очки: чем меньше попыток, тем лучше результат.

Мы не будем писать всё одним куском. Профессионалы разбивают программу на маленькие функции, каждую проверяют отдельно и только потом склеивают. Так и сделаем:

1. `check(guess, secret)` — сравнивает одну попытку с секретом;
2. `play(secret, guesses)` — прогоняет список попыток и говорит, на какой угадали;
3. `score(attempts)` — превращает число попыток в очки;
4. финальная версия — игра с `input()` и случайным числом.

```tip
Главная идея: логику (что считать) отделяем от ввода-вывода (как спрашивать). Функции без `input()` и `print()` легко тестировать, а потом к ним подключается любой интерфейс.
```

## Шаг 1. Одна попытка

Сердце игры — сравнение. Посмотрим, как оно может выглядеть:

```python
secret = 42
for guess in [10, 80, 42]:
    if guess < secret:
        print(guess, "— мало, загаданное число больше")
    elif guess > secret:
        print(guess, "— много, загаданное число меньше")
    else:
        print(guess, "— угадал!")
```

Обрати внимание: подсказка описывает **загаданное число**. Если попытка меньше секрета, секрет «больше».

```exercise
# Шаг 1: check
Напиши функцию `check(guess, secret)`. Она возвращает строку: `"больше"`, если загаданное число больше попытки, `"меньше"`, если загаданное число меньше попытки, и `"угадал"`, если числа равны. Ничего не печатай — только возвращай.
--- starter
def check(guess, secret):
    pass
--- tests
assert check(50, 50) == "угадал", "check(50, 50) → 'угадал'"
assert check(10, 42) == "больше", "Попытка 10 меньше секрета 42, значит секрет больше"
assert check(80, 42) == "меньше", "Попытка 80 больше секрета 42, значит секрет меньше"
assert check(1, 2) == "больше", "Соседние числа: check(1, 2) → 'больше'"
assert check(100, 99) == "меньше", "Соседние числа: check(100, 99) → 'меньше'"
assert check(-5, -5) == "угадал", "Отрицательные числа тоже сравниваются"
assert "print(" not in _code, "Функция должна возвращать результат, а не печатать"
--- solution
def check(guess, secret):
    if guess < secret:
        return "больше"
    if guess > secret:
        return "меньше"
    return "угадал"
--- hint
Три случая: `guess < secret`, `guess > secret` и всё остальное. Используй ранние `return`.
```

## Шаг 2. Серия попыток

Теперь нужна функция, которая проигрывает целую партию. Пока без `input()`: попытки заранее лежат в списке. Благодаря этому мы сможем проверить игру тестами, ведь живого игрока тестами не проверишь.

`play(secret, guesses)` должна идти по попыткам по порядку и остановиться на первой удачной. Результат — номер этой попытки (считая с 1). Если угадать не удалось — `None`.

```python
def first_hit(secret, guesses):
    for number, guess in enumerate(guesses, start=1):
        if guess == secret:
            return number
    return None

print(first_hit(7, [3, 9, 7, 7]))
print(first_hit(7, [1, 2]))
```

```exercise
# Шаг 2: play
Напиши функцию `play(secret, guesses)`. Она перебирает попытки из списка `guesses` по порядку и возвращает номер первой попытки (счёт с 1), которая равна `secret`. Если ни одна не подошла или список пуст, верни `None`. Используй функцию `check` из шага 1 (она уже определена ниже).
--- starter
def check(guess, secret):
    if guess < secret:
        return "больше"
    if guess > secret:
        return "меньше"
    return "угадал"

def play(secret, guesses):
    pass
--- tests
assert play(50, [10, 75, 50]) == 3, "Угадали с третьей попытки"
assert play(50, [50]) == 1, "Угадали с первой попытки"
assert play(50, [50, 50, 50]) == 1, "Считается первая удачная попытка, остальные не важны"
assert play(50, [1, 2, 3]) is None, "Не угадали ни разу → None"
assert play(50, []) is None, "Пустой список попыток → None"
assert play(7, [3, 9, 7, 8]) == 3, "Попытки после победы игнорируются"
assert "check(" in _code.split("def play")[1], "В play нужно использовать функцию check"
--- solution
def check(guess, secret):
    if guess < secret:
        return "больше"
    if guess > secret:
        return "меньше"
    return "угадал"

def play(secret, guesses):
    for number, guess in enumerate(guesses, start=1):
        if check(guess, secret) == "угадал":
            return number
    return None
--- hint
`for number, guess in enumerate(guesses, start=1):` даёт номер и попытку. Как только `check(guess, secret) == "угадал"` — сразу `return number`. После цикла верни `None`.
```

```quiz
? Почему `play` возвращает `None`, а не `0`, когда секрет не угадан?
- Потому что `0` нельзя вернуть из функции
+ Потому что `0` выглядел бы как настоящее число попыток, а `None` честно говорит «ничего нет»
- Разницы нет, это дело вкуса
> Отсутствие результата лучше выражать значением `None`: его нельзя случайно спутать с числом, и вызывающий код обязан явно проверить `is None`.
```

## Шаг 3. Очки

Игра интереснее, когда есть счёт. Договоримся: за победу с первой попытки — 100 очков, за каждую следующую попытку на 10 очков меньше, но не меньше 10 (победа всегда чего-то стоит). Если не угадали — 0 очков.

| Попытки | Очки |
|---------|------|
| 1 | 100 |
| 2 | 90 |
| 5 | 60 |
| 10 и больше | 10 |
| `None` | 0 |

```exercise
# Шаг 3: score
Напиши функцию `score(attempts)`. Аргумент — число попыток (результат `play`) или `None`. Верни `0`, если `attempts` равно `None`; иначе `100 - 10 * (attempts - 1)`, но не меньше `10`.
--- starter
def score(attempts):
    pass
--- tests
assert score(1) == 100, "score(1) → 100"
assert score(2) == 90, "score(2) → 90"
assert score(5) == 60, "score(5) → 60"
assert score(10) == 10, "score(10) → 10: нижняя граница"
assert score(11) == 10, "score(11) → 10: меньше 10 очков не бывает"
assert score(50) == 10, "Даже при 50 попытках победа даёт 10 очков"
assert score(None) == 0, "Не угадал → 0 очков"
--- solution
def score(attempts):
    if attempts is None:
        return 0
    return max(10, 100 - 10 * (attempts - 1))
--- hint
Сначала обработай `None` ранним `return`. Потом посчитай формулу и ограничь снизу через `max(10, ...)`.
```

Вот как три функции работают вместе:

```python
def check(guess, secret):
    if guess < secret:
        return "больше"
    if guess > secret:
        return "меньше"
    return "угадал"

def play(secret, guesses):
    for number, guess in enumerate(guesses, start=1):
        if check(guess, secret) == "угадал":
            return number
    return None

def score(attempts):
    if attempts is None:
        return 0
    return max(10, 100 - 10 * (attempts - 1))

attempts = play(34, [50, 25, 37, 31, 34])
print("Попыток:", attempts)
print("Очков:", score(attempts))
print("Без победы:", score(play(34, [1, 2, 3])))
```

```predict
def play(secret, guesses):
    for n, g in enumerate(guesses, start=1):
        if g == secret:
            return n

a = play(34, [50, 25, 34, 10])
print(a, 100 - 10 * (a - 1))
print(play(34, [1, 2]))
--- explain
Угадали с третьей попытки: `a = 3`, очки `100 - 10 * 2 = 80`. Попытка `10` после победы не рассматривается: функция вышла по `return`. Во втором случае цикл закончился без `return`, и функция вернула `None`, хотя мы его не писали явно.
```

```order
# Подсчёт попыток
Расставь строки так, чтобы программа посчитала попытки до первого попадания в секрет и напечатала `3`. После победы цикл должен остановиться.
--- lines
secret = 7
attempts = 0
for guess in [3, 9, 7, 5]:
    attempts += 1
    if guess == secret:
        break
print(attempts)
--- explain
Счётчик увеличивается на каждой попытке, ещё до проверки; после совпадения `break` прерывает цикл, и `5` не рассматривается.
```

## Шаг 4. Живая игра

Теперь добавим то, что делает программу программой: общение с человеком. Секрет выбираем через модуль `random`. Чтобы результат был воспроизводимым (особенно в учебных примерах и тестах), перед выбором вызываем `random.seed(число)`: с одним и тем же зерном получается одно и то же «случайное» число. Для зерна `13` секрет равен `34`.

Ответы игрока подставляются в `input()` из флага `input="..."` — как будто человек вводит их с клавиатуры. Запусти пример и посмотри на ход игры:

```python input="50|25|37|31|34"
import random

def check(guess, secret):
    if guess < secret:
        return "больше"
    if guess > secret:
        return "меньше"
    return "угадал"

def score(attempts):
    if attempts is None:
        return 0
    return max(10, 100 - 10 * (attempts - 1))

random.seed(13)          # убери эту строку, и число будет каждый раз новым
secret = random.randint(1, 100)

print("Я загадал число от 1 до 100. Попробуй угадать!")
attempts = 0
while True:
    guess = int(input("Твоя попытка: "))
    attempts += 1
    answer = check(guess, secret)
    if answer == "угадал":
        print(f"Верно! Это {secret}. Попыток: {attempts}")
        break
    print(f"Загаданное число {answer}")

print("Очков:", score(attempts))
```

Заметь: цикл `while True` с `break` — естественный выбор, когда заранее неизвестно, сколько попыток понадобится. А `check` и `score` остались ровно такими, как мы их писали и тестировали раньше. Именно ради этого мы делили программу на функции.

```warn
В настоящей игре стоит защититься от ввода не числа: `int("abc")` вызовет `ValueError`. Оберни ввод в `try/except ValueError` и попроси игрока повторить.
```

```quiz
? Зачем в примере вызывается `random.seed(13)`?
- Чтобы число было как можно более случайным
+ Чтобы при каждом запуске «случайное» число получалось одним и тем же
- Чтобы число точно оказалось больше 13
> Генератор случайных чисел детерминирован: одно и то же зерно даёт одну и ту же последовательность. Это удобно для отладки и тестов.
```

```exercise
# Шаг 4: вся партия одной функцией
Объедини всё: напиши функцию `run_game(secret, guesses)`, которая возвращает словарь с тремя ключами: `"attempts"` — число попыток до победы (или `None`), `"score"` — очки, `"won"` — `True`, если угадали, иначе `False`. Функции `check`, `play` и `score` уже определены.
--- starter
def check(guess, secret):
    if guess < secret:
        return "больше"
    if guess > secret:
        return "меньше"
    return "угадал"

def play(secret, guesses):
    for number, guess in enumerate(guesses, start=1):
        if check(guess, secret) == "угадал":
            return number
    return None

def score(attempts):
    if attempts is None:
        return 0
    return max(10, 100 - 10 * (attempts - 1))

def run_game(secret, guesses):
    pass
--- tests
assert run_game(34, [50, 25, 37, 31, 34]) == {"attempts": 5, "score": 60, "won": True}, "Победа с пятой попытки: 60 очков"
assert run_game(34, [34]) == {"attempts": 1, "score": 100, "won": True}, "Победа с первой попытки: 100 очков"
assert run_game(34, [1, 2]) == {"attempts": None, "score": 0, "won": False}, "Проигрыш: attempts None, 0 очков"
assert run_game(34, []) == {"attempts": None, "score": 0, "won": False}, "Без попыток тоже проигрыш"
assert run_game(5, list(range(1, 20)))["score"] == 60, "Угадали пятым числом из range: 60 очков"
--- solution
def check(guess, secret):
    if guess < secret:
        return "больше"
    if guess > secret:
        return "меньше"
    return "угадал"

def play(secret, guesses):
    for number, guess in enumerate(guesses, start=1):
        if check(guess, secret) == "угадал":
            return number
    return None

def score(attempts):
    if attempts is None:
        return 0
    return max(10, 100 - 10 * (attempts - 1))

def run_game(secret, guesses):
    attempts = play(secret, guesses)
    return {"attempts": attempts, "score": score(attempts), "won": attempts is not None}
--- hint
Вызови `play`, сохрани результат в переменную, передай её в `score`, а `won` — это `attempts is not None`.
```

## Что можно добавить самому

- Ограничение числа попыток (например, 7): после этого игра заканчивается проигрышем. Подумай, сколько попыток нужно, чтобы **гарантированно** угадать число от 1 до 100 (подсказка: бинарный поиск).
- Выбор уровня сложности: диапазон 1–10, 1–100, 1–1000 и разные очки за них.
- Защита от ошибок ввода: не число, число вне диапазона.
- Таблица рекордов: сохраняй лучшие результаты в файл (пригодится урок про файлы).
- Подсказка «горячо/холодно» в зависимости от того, насколько близко попытка.
- Режим наоборот: загадываешь ты, а компьютер угадывает методом деления пополам.
