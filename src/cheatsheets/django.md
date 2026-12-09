---
title: Шпаргалка по Django
---

## Проект и приложения

```bash static
pip install django
django-admin startproject config .
python manage.py startapp blog
python manage.py runserver
```

- Проект — весь сайт, приложение — его самостоятельная часть.
- Новое приложение нужно добавить в `INSTALLED_APPS`, иначе Django его не увидит.
- Секреты (`SECRET_KEY`, пароли БД) читай из переменных окружения, не коммить их.
- `manage.py` — точка входа для команд: `runserver`, `migrate`, `shell`, `createsuperuser`.

## Модели и миграции

```python static
class Post(models.Model):
    title = models.CharField(max_length=200)
    author = models.ForeignKey(Author, on_delete=models.CASCADE, related_name="posts")
    tags = models.ManyToManyField(Tag, blank=True)

    def __str__(self):
        return self.title
```

- Изменил модель: `makemigrations` пишет файл миграции, `migrate` применяет его к базе.
- `null=True` про базу, `blank=True` про проверку форм; `on_delete` обязателен у `ForeignKey`.
- Изменяемые значения по умолчанию задавай вызываемым объектом: `default=list`.
- Применённые и закоммиченные миграции не редактируй, создавай новые.

## ORM-запросы

```python static
Post.objects.filter(views__gte=100).exclude(is_published=False).order_by("-created_at")[:5]
Post.objects.select_related("author")         # JOIN для ForeignKey
Post.objects.prefetch_related("tags")         # второй запрос для многие-ко-многим
```

- QuerySet ленивый: SQL уходит при переборе, `list()`, `len()`, индексе.
- `get()` даёт ровно один объект или исключение, `filter().first()` вернёт объект или `None`.
- N+1 лечится через `select_related` и `prefetch_related`; считать запросы помогает `assertNumQueries`.
- Условия OR и NOT пишут через `Q`; `count()` и `exists()` дешевле, чем `len()`.

## Маршруты и представления

```python static
urlpatterns = [
    path("", views.post_list, name="post_list"),
    path("posts/<int:pk>/", views.post_detail, name="post_detail"),
]

def post_detail(request, pk):
    post = get_object_or_404(Post, pk=pk)
    return render(request, "blog/post_detail.html", {"post": post})
```

- Маршруты проверяются сверху вниз, побеждает первый подошедший: конкретные ставь выше общих.
- Давай маршрутам `name` и строй адреса через `reverse()` и `{% url %}`.
- `get_object_or_404` вместо `get()`: клиент получит 404, а не 500.
- Для типовых страниц есть `ListView` и `DetailView`.

## Шаблоны

```html
{% extends "base.html" %}
{% block content %}
  {% for post in posts %}
    <h2>{{ post.title|upper }}</h2>
  {% empty %}
    <p>Пусто</p>
  {% endfor %}
{% endblock %}
```

- `{{ }}` вставляет значение, `{% %}` управляет ходом шаблона, `|` применяет фильтр.
- Неизвестная переменная даёт пустую строку, а не ошибку.
- HTML в переменных экранируется автоматически; `|safe` только для доверенного HTML.
- `{% extends %}` должен быть первым тегом файла, `{% static %}` подставляет путь к статике.

## Формы

```python static
class FeedbackForm(forms.Form):
    email = forms.EmailField()
    message = forms.CharField(min_length=10)

    def clean_message(self):
        return self.cleaned_data["message"].strip()   # обязательно вернуть значение
```

- Цикл: на GET пустая форма, на POST `is_valid()`, при успехе `redirect`, при ошибке показать форму с `errors`.
- `cleaned_data` доступен только после `is_valid()`.
- `clean_<поле>` проверяет одно поле, `clean()` — связи между полями.
- В POST-форме обязателен `{% csrf_token %}`; в `ModelForm` перечисляй `fields` явно.

## Админка

```python static
@admin.register(Post)
class PostAdmin(admin.ModelAdmin):
    list_display = ("title", "author", "created_at")
    search_fields = ("title", "author__name")
    list_filter = ("is_published",)
```

- Первого пользователя создаёт `createsuperuser`; модель нужно зарегистрировать в `admin.py`.
- `list_display`, `list_filter`, `search_fields` превращают список в рабочий инструмент.
- `inlines` позволяют править связанные объекты на одной странице.
- Админка для доверенных сотрудников: выдавай права, а не `is_superuser`.

## Пользователи и права

```python static
user = authenticate(request, username=name, password=pwd)
if user is not None:
    login(request, user)

@login_required
def profile(request): ...
```

- Пользователей создавай через `create_user()`: он хеширует пароль.
- `authenticate` только проверяет пароль, `login` создаёт сессию.
- Права вида `app.change_model` выдавай группам, а не людям по одному.
- `@login_required` и `LoginRequiredMixin` перенаправляют гостей на `LOGIN_URL`.

## Django REST Framework

```python static
class BookSerializer(serializers.ModelSerializer):
    class Meta:
        model = Book
        fields = ["id", "title", "year"]

class BookViewSet(viewsets.ModelViewSet):
    queryset = Book.objects.all()
    serializer_class = BookSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]
```

- Сериализатор превращает объекты в JSON и проверяет входные данные через `is_valid()`.
- Работай с `validated_data`, а не с сырым `request.data`.
- `ModelViewSet` плюс `DefaultRouter` дают весь CRUD; статусы: `201` создано, `400` ошибка данных, `404` нет объекта.
- Права по умолчанию открытые (`AllowAny`): задай `DEFAULT_PERMISSION_CLASSES`.

## Тесты

```python static
class PostViewTest(TestCase):
    def test_list(self):
        response = self.client.get(reverse("post_list"))
        self.assertEqual(response.status_code, 200)
```

- `TestCase` работает в отдельной тестовой базе и откатывает каждый тест; запуск: `python manage.py test`.
- `self.client` вызывает представление без сети; `force_login(user)` быстрее `login()`.
- Для данных удобны фабрики (`factory_boy`), а не громоздкие JSON-фикстуры.
- Проверяй не только счастливый путь: гость, чужой пользователь, неверные данные, 404.

## Деплой

```bash static
python manage.py check --deploy
python manage.py collectstatic --noinput
gunicorn config.wsgi:application --workers 3
```

- В продакшене `DEBUG = False`, задан `ALLOWED_HOSTS`, `SECRET_KEY` приходит из окружения.
- Цепочка: nginx (HTTPS и статика) → gunicorn → Django → PostgreSQL.
- Включи `SECURE_SSL_REDIRECT`, `SESSION_COOKIE_SECURE`, `CSRF_COOKIE_SECURE`, HSTS.
- Выкладка: `git pull`, установка зависимостей, `migrate`, `collectstatic`, перезапуск gunicorn.
