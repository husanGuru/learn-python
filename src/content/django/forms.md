---
title: "Формы и валидация"
xp: 30
minutes: 18
---

Всё, что приходит от пользователя, нужно проверить: пустое поле, email без `@`, возраст «-5», строка вместо числа. Писать такие проверки руками в каждом view утомительно и легко что-то забыть. Django решает это **формами**: класс описывает поля и правила, а форма сама достаёт данные из запроса, проверяет их и собирает ошибки.

## Класс Form

```python static
# shop/forms.py
from django import forms

class FeedbackForm(forms.Form):
    name = forms.CharField(max_length=50, label="Имя")
    email = forms.EmailField(label="Email")
    message = forms.CharField(widget=forms.Textarea, min_length=10, label="Сообщение")
```

Поля — как колонки в модели, только для данных формы. Каждое поле знает свой тип и базовые правила: `EmailField` проверит формат адреса, `IntegerField` приведёт строку к числу, `required=True` стоит по умолчанию.

## Жизненный цикл формы

Работа с формой во view почти всегда одинакова: на GET показать пустую, на POST — проверить, при успехе перейти дальше, при ошибке показать форму снова вместе с ошибками.

```python static
from django.shortcuts import render, redirect
from .forms import FeedbackForm

def feedback(request):
    if request.method == "POST":
        form = FeedbackForm(request.POST)
        if form.is_valid():
            data = form.cleaned_data       # уже очищенные и приведённые данные
            send_to_support(data["email"], data["message"])
            return redirect("shop:thanks")
    else:
        form = FeedbackForm()
    return render(request, "shop/feedback.html", {"form": form})
```

```flow
GET | пользователь открывает страницу, view отдаёт пустую `FeedbackForm()`
Браузер | заполняет поля и отправляет `POST` вместе с `csrf_token`
CSRF middleware | сверяет токен, без него отвечает `403`
Form | `FeedbackForm(request.POST)` читает данные, `is_valid()` вызывает проверки полей, `clean_<поле>` и `clean()`
Ошибки | при неудаче view снова рисует форму с `form.errors`
Успех | view использует `cleaned_data` и делает `redirect`
Браузер (GET) | открывает страницу «Спасибо», обновление не повторяет отправку
```

- `form.is_valid()` запускает проверку и возвращает `True` или `False`;
- `form.cleaned_data` — словарь проверенных данных (появляется после `is_valid()`);
- `form.errors` — словарь «поле → список сообщений об ошибках»;
- после успешного POST делают `redirect`, а не `render`: иначе обновление страницы отправит форму повторно.

## Модель формы: мини-класс на Python

Чтобы понять устройство, соберём свою форму. Поля описываются проверяющими функциями, а `is_valid` собирает ошибки в словарь:

```python
class Form:
    fields = {}

    def __init__(self, data):
        self.data = data
        self.cleaned_data = {}
        self.errors = {}

    def is_valid(self):
        self.cleaned_data = {}
        self.errors = {}
        for name, check in self.fields.items():
            try:
                self.cleaned_data[name] = check(self.data.get(name, ""))
            except ValueError as e:
                self.errors[name] = str(e)
        return not self.errors

def required_text(value):
    value = value.strip()
    if not value:
        raise ValueError("Обязательное поле")
    return value

def positive_int(value):
    try:
        number = int(value)
    except ValueError:
        raise ValueError("Введите целое число")
    if number <= 0:
        raise ValueError("Число должно быть больше нуля")
    return number

class OrderForm(Form):
    fields = {"title": required_text, "qty": positive_int}

good = OrderForm({"title": "  Чай ", "qty": "3"})
print(good.is_valid(), good.cleaned_data)

bad = OrderForm({"title": "", "qty": "abc"})
print(bad.is_valid(), bad.errors)
```

Обрати внимание: `qty` пришло строкой `"3"`, а в `cleaned_data` лежит число `3`. Данные из формы всегда приходят строками, и форма их приводит к нужным типам.

## clean_<поле> и clean()

Базовых правил полей часто не хватает. Для проверки одного поля пишут метод `clean_<имя>()`, для проверки связей между полями — `clean()`:

```python static
from django import forms
from django.core.exceptions import ValidationError

class RegisterForm(forms.Form):
    username = forms.CharField(max_length=30)
    password = forms.CharField(widget=forms.PasswordInput, min_length=8)
    password2 = forms.CharField(widget=forms.PasswordInput)

    def clean_username(self):
        username = self.cleaned_data["username"].strip().lower()
        if username in {"admin", "root"}:
            raise ValidationError("Это имя зарезервировано")
        return username                      # обязательно вернуть значение!

    def clean(self):
        cleaned = super().clean()
        if cleaned.get("password") != cleaned.get("password2"):
            self.add_error("password2", "Пароли не совпадают")
        return cleaned
```

Метод `clean_<поле>` получает уже очищенное значение, может его изменить и **обязан вернуть**. Если что-то не так — `raise ValidationError`. Смоделируем эту схему:

```python
class Form:
    fields = ("username", "password", "password2")

    def __init__(self, data):
        self.data = data
        self.errors = {}
        self.cleaned_data = {}

    def is_valid(self):
        self.errors = {}
        self.cleaned_data = {}
        for name in self.fields:
            self.cleaned_data[name] = self.data.get(name, "").strip()
            method = getattr(self, f"clean_{name}", None)
            if method:
                try:
                    self.cleaned_data[name] = method(self.cleaned_data[name])
                except ValueError as e:
                    self.errors[name] = str(e)
        if not self.errors:
            try:
                self.clean()
            except ValueError as e:
                self.errors["__all__"] = str(e)
        return not self.errors

    def clean(self):
        pass

class RegisterForm(Form):
    def clean_username(self, value):
        if value.lower() in {"admin", "root"}:
            raise ValueError("Это имя зарезервировано")
        return value.lower()

    def clean_password(self, value):
        if len(value) < 8:
            raise ValueError("Минимум 8 символов")
        return value

    def clean(self):
        if self.cleaned_data["password"] != self.cleaned_data["password2"]:
            raise ValueError("Пароли не совпадают")

for data in [
    {"username": "Anna", "password": "secret123", "password2": "secret123"},
    {"username": "ADMIN", "password": "123", "password2": "123"},
    {"username": "bob", "password": "secret123", "password2": "other999"},
]:
    f = RegisterForm(data)
    print(f.is_valid(), f.cleaned_data.get("username"), f.errors)
```

```predict
class F:
    def clean_name(self, v):
        v = v.strip().title()

cleaned = {}
cleaned["name"] = F().clean_name("  аня ")
print(cleaned)
--- explain
Метод очистил строку, но ничего не вернул, поэтому Python отдал `None`. В Django это значит, что в `cleaned_data` попадёт `None`: `clean_<поле>` обязан делать `return`.
```

```info
Порядок в Django такой: сначала проверяется тип поля, потом вызывается `clean_<поле>`, и только после всех полей запускается общий `clean()`. Поэтому в `clean()` нужно использовать `.get()`: поле, не прошедшее проверку, в `cleaned_data` уже не попадёт.
```

## ModelForm: форма по модели

Если форма создаёт или редактирует объект модели, поля описывать второй раз не надо. `ModelForm` строит их по модели, а `save()` сам создаёт запись:

```python static
from django import forms
from .models import Book

class BookForm(forms.ModelForm):
    class Meta:
        model = Book
        fields = ["title", "author", "year", "price"]

    def clean_year(self):
        year = self.cleaned_data["year"]
        if year > 2100:
            raise forms.ValidationError("Год из будущего")
        return year

# во view:
form = BookForm(request.POST)
if form.is_valid():
    book = form.save()          # INSERT в базу
```

Для редактирования передают существующий объект: `BookForm(request.POST, instance=book)`.

```warn
В `Meta.fields` перечисляй поля явно. Значение `"__all__"` удобно, но после добавления в модель нового поля (например, `is_staff`) оно тихо появится в форме, и пользователь сможет его подменить.
```

## Вывод формы и CSRF

В шаблоне форма выводится одной строкой, а ошибки пользователю показываются автоматически:

```html
<form method="post">
  {% csrf_token %}
  {{ form.as_p }}
  <button type="submit">Отправить</button>
</form>
```

`{% csrf_token %}` обязателен для POST-форм. Это скрытое поле со случайным значением, которое Django проверяет при получении запроса. Так сторонний сайт не сможет отправить форму от твоего имени, пока ты залогинен. Без токена Django вернёт ошибку 403. Идею легко представить так:

```python
import secrets

session = {"csrf": secrets.token_hex(8)}

def post_view(session, form_data):
    if form_data.get("csrf") != session["csrf"]:
        return 403, "CSRF проверка не пройдена"
    return 200, "Принято"

print(post_view(session, {"csrf": session["csrf"], "text": "привет"}))
print(post_view(session, {"text": "запрос с чужого сайта"}))
```

```quiz
? Когда становится доступен `form.cleaned_data`?
- Сразу после создания формы
+ После вызова `form.is_valid()`
- Только после `form.save()`
> Данные очищаются и приводятся к типам в процессе `is_valid()`. До него обращение к `cleaned_data` даст ошибку.
```

```quiz
? Что обязан сделать метод `clean_email()` в случае успеха?
- Ничего: Django сам возьмёт исходное значение
+ Вернуть (возможно, изменённое) значение поля
- Вернуть `True`
> То, что вернёт `clean_<поле>`, и попадёт в `cleaned_data`. Если забыть `return`, в поле окажется `None`.
```

```quiz
? Почему после успешного POST рекомендуют `redirect`, а не `render`?
- `render` не умеет работать с формами
- Так быстрее
+ Чтобы обновление страницы не отправило форму повторно
> Это шаблон Post/Redirect/Get: пользователь после отправки оказывается на обычной GET-странице.
```

```exercise
# Проверка возраста
Напиши функцию `clean_age(value)`. Она принимает строку из формы и возвращает целое число. Строку нужно обрезать по краям. Если это не целое число, выбрось `ValueError("Введите число")`. Если число меньше 0 или больше 150, выбрось `ValueError("Недопустимый возраст")`.
--- starter
def clean_age(value):
    return value
--- tests
assert clean_age("25") == 25, "'25' → 25"
assert clean_age("  40 ") == 40, "Пробелы обрезаются"
assert clean_age("0") == 0, "0 допустим"
assert clean_age("150") == 150, "150 допустим"
for bad, msg in [("abc", "Введите число"), ("", "Введите число"), ("2.5", "Введите число"), ("-1", "Недопустимый возраст"), ("151", "Недопустимый возраст")]:
    try:
        clean_age(bad)
        assert False, f"{bad!r} должен вызывать ValueError"
    except ValueError as e:
        assert str(e) == msg, f"Для {bad!r} ожидалось сообщение {msg!r}"
--- solution
def clean_age(value):
    try:
        age = int(value.strip())
    except ValueError:
        raise ValueError("Введите число")
    if age < 0 or age > 150:
        raise ValueError("Недопустимый возраст")
    return age
--- hint
Оберни `int(value.strip())` в `try/except ValueError`, а границы проверь отдельными ранними `raise`.
```

```order
# Жизненный цикл формы
Собери view: на POST с непустым именем — редирект, на POST с пустым — форма с ошибкой, иначе — пустая форма.
--- lines
def feedback(method, data):
    if method == "POST":
        name = data.get("name", "").strip()
        if name:
            return "redirect"
        return "form with errors"
    return "empty form"
print(feedback("POST", {"name": "Аня"}))
--- explain
Сначала проверяем метод. Внутри POST-ветки нужно сперва получить и очистить имя, и только затем проверить его. Ветка для GET идёт последней, а вызов `print` — после определения функции.
```

```exercise
# Форма с errors
Напиши класс `ContactForm(data)` с методом `is_valid()`, словарями `cleaned_data` и `errors`. Поля: `name` (обязательное, после обрезания пробелов не пусто, иначе ошибка `"Укажите имя"`), `email` (обязательное; должен содержать ровно один `@` и точку после него, иначе `"Некорректный email"`; в `cleaned_data` кладётся в нижнем регистре), `message` (минимум 10 символов после обрезания, иначе `"Слишком коротко"`). Ошибки записываются как `errors[поле] = текст`, а метод возвращает `True` только если ошибок нет. Отсутствующие в `data` поля считаются пустыми.
--- starter
class ContactForm:
    def __init__(self, data):
        self.data = data
        self.cleaned_data = {}
        self.errors = {}

    def is_valid(self):
        return False
--- tests
ok = ContactForm({"name": " Аня ", "email": "Anna@Mail.ru", "message": "Здравствуйте, у меня вопрос"})
assert ok.is_valid() is True, "Корректные данные должны проходить"
assert ok.cleaned_data == {"name": "Аня", "email": "anna@mail.ru", "message": "Здравствуйте, у меня вопрос"}, "cleaned_data очищен"
assert ok.errors == {}, "Ошибок нет"
bad = ContactForm({"name": "  ", "email": "abc", "message": "коротко"})
assert bad.is_valid() is False, "Некорректные данные не проходят"
assert bad.errors == {"name": "Укажите имя", "email": "Некорректный email", "message": "Слишком коротко"}, "Ошибки по всем трём полям"
partial = ContactForm({"name": "Боб", "email": "bob@site.org"})
assert partial.is_valid() is False and list(partial.errors) == ["message"], "Пропущенное поле считается пустым"
for e in ["a@b", "a@@b.ru", "@b.ru", "ab.ru", "a@."]:
    f = ContactForm({"name": "x", "email": e, "message": "1234567890"})
    f.is_valid()
    assert "email" in f.errors, f"Email {e!r} некорректен"
f2 = ContactForm({"name": "x", "email": "a@b.ru", "message": "1234567890"})
assert f2.is_valid() and f2.is_valid(), "Повторный вызов даёт тот же результат"
--- solution
class ContactForm:
    def __init__(self, data):
        self.data = data
        self.cleaned_data = {}
        self.errors = {}

    def is_valid(self):
        self.cleaned_data = {}
        self.errors = {}
        name = self.data.get("name", "").strip()
        email = self.data.get("email", "").strip().lower()
        message = self.data.get("message", "").strip()
        if not name:
            self.errors["name"] = "Укажите имя"
        else:
            self.cleaned_data["name"] = name
        local, sep, domain = email.partition("@")
        if not (local and sep and "@" not in domain and "." in domain and not domain.startswith(".") and not domain.endswith(".")):
            self.errors["email"] = "Некорректный email"
        else:
            self.cleaned_data["email"] = email
        if len(message) < 10:
            self.errors["message"] = "Слишком коротко"
        else:
            self.cleaned_data["message"] = message
        return not self.errors
--- hint
В начале `is_valid` сбрасывай `errors` и `cleaned_data`. Email удобно разобрать через `email.partition("@")`: локальная часть, разделитель, домен. Домен должен содержать точку, но не в начале и не в конце.
```

```exercise
# clean_<поле> по соглашению
Напиши базовый класс `Form`, который работает как в Django. В `__init__(self, data)` сохраняет `data`. Атрибут класса `fields` — список имён полей. Метод `is_valid()` для каждого поля берёт `data.get(имя, "")`, обрезает пробелы, затем, если у объекта есть метод `clean_<имя>`, вызывает его со значением и кладёт результат в `cleaned_data`. Если метод выбросил `ValueError`, текст ошибки идёт в `errors[имя]`, а поле в `cleaned_data` не попадает. После всех полей вызывается `clean()` (по умолчанию ничего не делает), и его `ValueError` записывается в `errors["__all__"]`, но только если до этого ошибок не было. Возвращает `True`, если `errors` пуст.
--- starter
class Form:
    fields = []

    def __init__(self, data):
        self.data = data
        self.cleaned_data = {}
        self.errors = {}

    def clean(self):
        pass

    def is_valid(self):
        return False
--- tests
class SignupForm(Form):
    fields = ["username", "password", "password2"]

    def clean_username(self, value):
        if len(value) < 3:
            raise ValueError("Короткое имя")
        return value.lower()

    def clean_password(self, value):
        if len(value) < 6:
            raise ValueError("Короткий пароль")
        return value

    def clean(self):
        if self.cleaned_data["password"] != self.cleaned_data["password2"]:
            raise ValueError("Пароли не совпадают")

f = SignupForm({"username": " Anna ", "password": "abcdef", "password2": "abcdef"})
assert f.is_valid() is True, "Всё корректно"
assert f.cleaned_data == {"username": "anna", "password": "abcdef", "password2": "abcdef"}, "clean_username привёл имя к нижнему регистру, password2 без метода остался как есть"
f = SignupForm({"username": "ab", "password": "123", "password2": "123"})
assert f.is_valid() is False, "Есть ошибки полей"
assert f.errors == {"username": "Короткое имя", "password": "Короткий пароль"}, "Ошибки по полям, __all__ нет"
assert "username" not in f.cleaned_data, "Невалидное поле не попадает в cleaned_data"
f = SignupForm({"username": "bob", "password": "abcdef", "password2": "zzzzzz"})
assert f.is_valid() is False and f.errors == {"__all__": "Пароли не совпадают"}, "Ошибка из clean() идёт в __all__"
class Plain(Form):
    fields = ["a"]
p = Plain({"a": "  x "})
assert p.is_valid() and p.cleaned_data == {"a": "x"}, "Без clean_-методов значение просто обрезается"
assert Plain({}).is_valid() is True, "Отсутствующее поле — пустая строка, ошибки нет"
--- solution
class Form:
    fields = []

    def __init__(self, data):
        self.data = data
        self.cleaned_data = {}
        self.errors = {}

    def clean(self):
        pass

    def is_valid(self):
        self.cleaned_data = {}
        self.errors = {}
        for name in self.fields:
            value = self.data.get(name, "").strip()
            method = getattr(self, f"clean_{name}", None)
            try:
                if method:
                    value = method(value)
                self.cleaned_data[name] = value
            except ValueError as e:
                self.errors[name] = str(e)
        if not self.errors:
            try:
                self.clean()
            except ValueError as e:
                self.errors["__all__"] = str(e)
        return not self.errors
--- hint
Метод ищи через `getattr(self, f"clean_{name}", None)`. Вызов `self.clean()` делай только если словарь `errors` после цикла пуст, иначе в нём может не хватать полей.
```
