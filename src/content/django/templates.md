---
title: "Шаблоны"
xp: 30
minutes: 18
---

Представление собирает данные, но HTML руками из строк склеивать никто не хочет. Для этого есть **шаблон**: обычный HTML-файл с «дырками», в которые Django подставляет данные. Язык шаблонов Django (DTL) намеренно простой: в нём есть переменные, теги и фильтры, но нет произвольного Python. Логика остаётся во view, а шаблон отвечает только за внешний вид.

## Переменные, теги и фильтры

Три вида конструкций:

- `{{ book.title }}` — переменная, вставляет значение;
- `{% for %}`, `{% if %}` — теги, управляют ходом шаблона;
- `{{ title|upper }}` — фильтр, преобразует значение после `|`.

```html
<h1>{{ book.title|upper }}</h1>
<p>Автор: {{ book.author.name }}</p>

<ul>
  {% for b in books %}
    <li>{{ forloop.counter }}. {{ b.title }} ({{ b.year }})</li>
  {% empty %}
    <li>Книг пока нет</li>
  {% endfor %}
</ul>

{% if user.is_authenticated %}
  <p>Привет, {{ user.username }}!</p>
{% else %}
  <p>Войдите, чтобы продолжить.</p>
{% endif %}
```

Точка в `book.author.name` умная: Django сам пробует ключ словаря, атрибут и вызов метода без аргументов. Поэтому в шаблоне не пишут скобки. `{% empty %}` в цикле срабатывает, когда список пуст.

Из view шаблон получает **контекст** — обычный словарь:

```python static
from django.shortcuts import render

def book_list(request):
    books = Book.objects.select_related("author")
    return render(request, "shop/book_list.html", {"books": books, "title": "Каталог"})
```

```flow
View | собирает контекст: `{"books": books, "title": "Каталог"}`
Загрузчик | `render` находит файл `shop/book_list.html` в `templates/`
extends | подтягивается `base.html`, блоки страницы заменяют блоки базы
Теги и фильтры | `for`, `if`, `url`, `static` и фильтры вычисляются по контексту
Автоэкранирование | значения переменных проходят через защиту от XSS
Ответ | готовый HTML уходит в `HttpResponse`
```

## Мини-шаблонизатор: переменные

Устроено всё это проще, чем кажется. Напишем крошечный шаблонизатор на `re`. Сначала подстановка `{{ name }}`:

```python
import re

def render(template, context):
    def replace(m):
        return str(context.get(m.group(1), ""))
    return re.sub(r"\{\{\s*(\w+)\s*\}\}", replace, template)

tpl = "Привет, {{ name }}! Тебе {{ age }} лет. {{ missing }}"
print(render(tpl, {"name": "Аня", "age": 25}))
```

Отсутствующая переменная даёт пустую строку, как и в Django: шаблон не падает из-за опечатки.

## Фильтры

Фильтр — это просто функция, зарегистрированная под именем. После `|` идёт цепочка таких функций:

```python
import re

FILTERS = {
    "upper": str.upper,
    "lower": str.lower,
    "title": str.title,
    "length": len,
    "default": None,
}

def render(template, context):
    def replace(m):
        value = context.get(m.group(1), "")
        for name in filter(None, (m.group(2) or "").split("|")):
            value = FILTERS[name.strip()](value)
        return str(value)
    return re.sub(r"\{\{\s*(\w+)((?:\s*\|\s*\w+)*)\s*\}\}", replace, template)

print(render("{{ name|upper }}", {"name": "анна"}))
print(render("{{ name|title }} ({{ items|length }} шт.)", {"name": "война и мир", "items": [1, 2, 3]}))
```

Самые полезные настоящие фильтры: `date:"d.m.Y"`, `default:"—"`, `truncatewords:20`, `length`, `join:", "`, `floatformat:2`, `pluralize`.

```warn
Django экранирует HTML в переменных автоматически: `<script>` превратится в безопасный текст. Отключать это (`|safe` или `{% autoescape off %}`) можно только для HTML, которому ты полностью доверяешь. Иначе получишь XSS-уязвимость.
```

Автоэкранирование тоже легко смоделировать:

```python
import html

user_input = "<script>alert('hack')</script>"
print(html.escape(user_input))
```

```predict
import re
def render(tpl, ctx):
    return re.sub(r"\{\{\s*(\w+)\s*\}\}", lambda m: str(ctx.get(m.group(1), "")), tpl)
ctx = {"count": 0, "items": []}
print("[" + render("{{ price }}", ctx) + "]", render("{{ count }}", ctx), bool(ctx["items"]))
--- explain
Неизвестная переменная `price` превращается в пустую строку, поэтому остаются только скобки. Число `0` — это значение, а не «нет значения», и выводится как `0`. Пустой список ложен, поэтому в шаблоне сработал бы `{% empty %}`.
```

## Теги: циклы и условия

Добавим в модель `{% for %}`. Блок между тегами повторяется для каждого элемента, а переменные цикла видны внутри:

```python
import re

def render_vars(text, context):
    return re.sub(r"\{\{\s*(\w+)\s*\}\}", lambda m: str(context.get(m.group(1), "")), text)

def render(template, context):
    pattern = r"\{%\s*for (\w+) in (\w+)\s*%\}(.*?)\{%\s*endfor\s*%\}"
    def loop(m):
        var, seq, body = m.groups()
        return "".join(render_vars(body, {**context, var: item}) for item in context.get(seq, []))
    template = re.sub(pattern, loop, template, flags=re.S)
    return render_vars(template, context)

tpl = "Список:\n{% for x in items %}- {{ x }}\n{% endfor %}Всего ждём гостей."
print(render(tpl, {"items": ["чай", "кофе", "какао"]}))
```

Условие `{% if %}` делается так же: вырезаем блок, если переменная ложна.

```python
import re

def render_if(template, context):
    def check(m):
        name, body = m.groups()
        return body if context.get(name) else ""
    return re.sub(r"\{%\s*if (\w+)\s*%\}(.*?)\{%\s*endif\s*%\}", check, template, flags=re.S)

tpl = "Баланс: 100.{% if vip %} Вы VIP!{% endif %}"
print(render_if(tpl, {"vip": True}))
print(render_if(tpl, {"vip": False}))
```

## Наследование шаблонов: extends и block

Шапка, меню и подвал одинаковы на всех страницах. Их выносят в **базовый** шаблон, а страницы наследуют его и заполняют только блоки:

```html
<!-- templates/base.html -->
{% load static %}
<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <title>{% block title %}Мой магазин{% endblock %}</title>
  <link rel="stylesheet" href="{% static 'css/site.css' %}">
</head>
<body>
  <nav><a href="{% url 'shop:book_list' %}">Каталог</a></nav>
  {% block content %}{% endblock %}
</body>
</html>
```

```html
<!-- shop/templates/shop/book_list.html -->
{% extends "base.html" %}

{% block title %}Каталог{% endblock %}

{% block content %}
  <h1>Книги</h1>
  {% for b in books %}
    <p><a href="{% url 'shop:book_detail' b.pk %}">{{ b.title }}</a></p>
  {% endfor %}
{% endblock %}
```

`{% extends %}` должен быть первым тегом файла. `{% url 'имя' аргументы %}` строит адрес через `reverse`. А `{% load static %}` и `{% static 'путь' %}` подставляют адрес статического файла (CSS, картинок, JS), лежащего в папке `static/` приложения.

Модель наследования: берём базу и подменяем в ней блоки:

```python
import re

def extend(base, child):
    blocks = dict(re.findall(r"\{%\s*block (\w+)\s*%\}(.*?)\{%\s*endblock\s*%\}", child, flags=re.S))
    def fill(m):
        return blocks.get(m.group(1), m.group(2))
    return re.sub(r"\{%\s*block (\w+)\s*%\}(.*?)\{%\s*endblock\s*%\}", fill, base, flags=re.S)

base = "<title>{% block title %}Сайт{% endblock %}</title><main>{% block content %}{% endblock %}</main>"
page = "{% block content %}Каталог книг{% endblock %}"
print(extend(base, page))
```

Блок `title` в странице не задан, поэтому остался значением по умолчанию из базы: так же работает Django.

```tip
Настрой проект так, чтобы общий `base.html` лежал в `templates/` в корне проекта (`DIRS` в `TEMPLATES`), а шаблоны приложения — в `app/templates/app/`. Дублирование имени приложения в пути защищает от конфликтов между приложениями.
```

```quiz
? Что произойдёт, если в шаблоне написать `{{ book.price }}`, а у книги нет `price`?
- Шаблон упадёт с `AttributeError`
+ Вставится пустая строка (так сделано, чтобы опечатка не ломала страницу)
- Вставится слово `None` или `price`
> Переменная, которую Django не смог найти, молча превращается в пустую строку. Для отладки пользуются настройкой `string_if_invalid`.
```

```quiz
? Для чего нужен `{% block content %}{% endblock %}` в `base.html`?
- Чтобы подключить CSS
+ Чтобы дочерние шаблоны могли подставить в это место свой контент
- Чтобы скрыть часть страницы от пользователя
> Блок — это точка расширения. Дочерний шаблон через `{% extends %}` переопределяет нужные блоки.
```

```quiz
? Как правильно подключить файл `css/site.css` из папки `static`?
- `<link href="/static/css/site.css">`, и всё
+ `{% load static %}` и `<link href="{% static 'css/site.css' %}">`
- `{% include 'css/site.css' %}`
> Тег `static` учитывает настройку `STATIC_URL` и при деплое подставит правильный адрес, а жёстко вписанный путь сломается.
```

```order
# Подстановка переменных
Собери мини-шаблонизатор, который подставляет `{{ name }}` из контекста, и напечатай результат.
--- lines
import re
def render(template, context):
    def replace(m):
        return str(context.get(m.group(1), ""))
    return re.sub(r"\{\{\s*(\w+)\s*\}\}", replace, template)
print(render("Привет, {{ name }}!", {"name": "Аня"}))
--- explain
Сначала импорт, затем функция: внутри неё вложенная `replace`, потом `re.sub`. Вызов `print` стоит последним, когда функция уже определена.
```

```exercise
# Фильтры шаблона
Напиши функцию `apply_filters(value, filters)`. `filters` — список имён фильтров, которые применяются по порядку. Поддержи: `"upper"`, `"lower"`, `"title"`, `"strip"`, `"length"` (длина значения). Если имя фильтра неизвестно, выбрось `ValueError`.
--- starter
def apply_filters(value, filters):
    return value
--- tests
assert apply_filters("hello", ["upper"]) == "HELLO", "upper"
assert apply_filters("  Hi  ", ["strip", "lower"]) == "hi", "Цепочка strip и lower"
assert apply_filters("война и мир", ["title"]) == "Война И Мир", "title"
assert apply_filters("abc", ["upper", "length"]) == 3, "length возвращает число"
assert apply_filters([1, 2, 3, 4], ["length"]) == 4, "length для списка"
assert apply_filters("x", []) == "x", "Без фильтров значение не меняется"
try:
    apply_filters("x", ["nope"])
    assert False, "Неизвестный фильтр должен давать ValueError"
except ValueError:
    pass
--- solution
def apply_filters(value, filters):
    table = {
        "upper": lambda v: v.upper(),
        "lower": lambda v: v.lower(),
        "title": lambda v: v.title(),
        "strip": lambda v: v.strip(),
        "length": len,
    }
    for name in filters:
        if name not in table:
            raise ValueError(f"Неизвестный фильтр: {name}")
        value = table[name](value)
    return value
--- hint
Заведи словарь «имя → функция» и в цикле заменяй `value` на результат очередного фильтра. Проверку имени делай до вызова.
```

```exercise
# Мини-шаблонизатор
Напиши функцию `render(template, context)`. Она подставляет `{{ имя }}` из словаря (пробелы внутри скобок могут быть любыми или отсутствовать). Если имени нет в контексте, подставь пустую строку. Значения приводи к `str`. Поддержи также точку для словарей: `{{ user.name }}` берёт `context["user"]["name"]`, а если что-то на пути не найдено — пустая строка.
--- starter
def render(template, context):
    return template
--- tests
assert render("Привет, {{ name }}!", {"name": "Аня"}) == "Привет, Аня!", "Простая подстановка"
assert render("{{name}}-{{  name  }}", {"name": "x"}) == "x-x", "Пробелы внутри скобок необязательны"
assert render("{{ a }}{{ b }}", {"a": 1, "b": 2.5}) == "12.5", "Числа приводятся к строке"
assert render("[{{ nope }}]", {}) == "[]", "Нет переменной — пустая строка"
assert render("{{ user.name }}", {"user": {"name": "Боб"}}) == "Боб", "Точка для вложенных словарей"
assert render("{{ user.age }}|{{ x.y.z }}", {"user": {"name": "Боб"}}) == "|", "Нет ключа на пути — пусто"
assert render("без переменных", {"a": 1}) == "без переменных", "Текст без переменных не меняется"
--- solution
import re

def render(template, context):
    def replace(m):
        value = context
        for part in m.group(1).split("."):
            if isinstance(value, dict) and part in value:
                value = value[part]
            else:
                return ""
        return str(value)
    return re.sub(r"\{\{\s*([\w.]+)\s*\}\}", replace, template)
--- hint
`re.sub` с функцией. Внутри разбей имя по точке и иди вглубь словаря; как только ключа нет, верни пустую строку.
```

```exercise
# Цикл и «пусто»
Напиши функцию `render_list(items, empty_text)`, которая моделирует `{% for %}...{% empty %}`. Для каждого элемента словаря-товара в списке `items` (ключи `name` и `price`) сгенерируй строку `<li>N. имя — цена руб.</li>`, где N — номер с единицы (как `forloop.counter`). Строки соедини переводом строки и оберни в `<ul>` и `</ul>` (каждый тег на своей строке). Если список пуст, верни `<p>` + `empty_text` + `</p>`. Имена экранируй функцией `html.escape`.
--- starter
import html

def render_list(items, empty_text):
    return ""
--- tests
r = render_list([{"name": "Чай", "price": 100}, {"name": "Кофе", "price": 250}], "Пусто")
assert r == "<ul>\n<li>1. Чай — 100 руб.</li>\n<li>2. Кофе — 250 руб.</li>\n</ul>", "Нумерация с единицы и формат строки"
assert render_list([], "Товаров нет") == "<p>Товаров нет</p>", "Пустой список — текст empty"
assert render_list([], "Ничего") == "<p>Ничего</p>", "Текст empty берётся из аргумента"
r2 = render_list([{"name": "<b>Хак</b>", "price": 1}], "x")
assert "<b>" not in r2 and "&lt;b&gt;" in r2, "Имя нужно экранировать"
assert r2.count("<li>") == 1, "Один товар — один <li>"
--- solution
import html

def render_list(items, empty_text):
    if not items:
        return f"<p>{empty_text}</p>"
    lines = ["<ul>"]
    for i, item in enumerate(items, 1):
        lines.append(f"<li>{i}. {html.escape(item['name'])} — {item['price']} руб.</li>")
    lines.append("</ul>")
    return "\n".join(lines)
--- hint
Ранний `return` для пустого списка. Для нумерации с единицы используй `enumerate(items, 1)`. Собирай строки в список и склей через `"\n".join(...)`.
```

```exercise
# Наследование шаблонов
Напиши функцию `extends(base, child)`. В `base` встречаются блоки вида `{% block имя %}по умолчанию{% endblock %}`. В `child` — блоки с теми же именами и своим содержимым. Верни `base`, где каждый блок заменён содержимым из `child` (если он там есть) или остался значением по умолчанию. Сами теги `{% block %}` и `{% endblock %}` в результате должны исчезнуть. Пробелы между тегом и текстом не выбрасывай.
--- starter
import re

def extends(base, child):
    return base
--- tests
base = "<h1>{% block title %}Сайт{% endblock %}</h1><main>{% block content %}пусто{% endblock %}</main>"
child = "{% extends 'base.html' %}{% block content %}Привет{% endblock %}"
assert extends(base, child) == "<h1>Сайт</h1><main>Привет</main>", "title остаётся по умолчанию, content заменён"
child2 = "{% block title %}Каталог{% endblock %}{% block content %}Книги{% endblock %}"
assert extends(base, child2) == "<h1>Каталог</h1><main>Книги</main>", "Оба блока заменены"
assert extends(base, "") == "<h1>Сайт</h1><main>пусто</main>", "Без блоков в child — всё по умолчанию"
assert "{%" not in extends(base, child2), "Теги block не должны остаться"
multi = "A{% block x %}\nстрока1\nстрока2\n{% endblock %}B"
assert extends(multi, "{% block x %}\nНОВОЕ\n{% endblock %}") == "A\nНОВОЕ\nB", "Многострочные блоки"
assert extends("{% block a %}1{% endblock %}", "{% block zzz %}2{% endblock %}") == "1", "Лишние блоки child игнорируются"
--- solution
import re

def extends(base, child):
    pattern = r"\{%\s*block (\w+)\s*%\}(.*?)\{%\s*endblock\s*%\}"
    blocks = {name: body for name, body in re.findall(pattern, child, flags=re.S)}
    return re.sub(pattern, lambda m: blocks.get(m.group(1), m.group(2)), base, flags=re.S)
--- hint
Один и тот же шаблон-регулярка с `re.S` (чтобы `.` захватывала переводы строк) и нежадным `.*?` нужен дважды: собрать блоки из `child` и подменить их в `base` через `re.sub` с функцией.
```
