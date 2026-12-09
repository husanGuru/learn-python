---
title: Блог на Django
track: django
level: Средний
hours: 6–8
description: Блог с постами, комментариями, админкой, входом, правами автора и JSON API — с тестами и CI.
---

# Блог на Django

## Что получится

Полноценный маленький блог:

- модели `Post` и `Comment`, миграции;
- список постов с пагинацией и страница поста;
- форма комментария (только для вошедших пользователей);
- админка с комментариями прямо на странице поста;
- вход, выход и регистрация;
- права: создавать посты могут вошедшие, **редактировать и удалять — только автор**;
- простой JSON API на `JsonResponse`;
- автоматические тесты (pytest-django) и зелёный CI на GitHub.

Проект опирается на уроки трека «Django»: модели и миграции, ORM, представления и маршруты, шаблоны, формы, админка, авторизация и тесты.

## Что нужно

- Python 3.13
- [uv](https://docs.astral.sh/uv/) — менеджер пакетов и окружений
- Git и аккаунт на GitHub (для последнего раздела)

## Установка

Распакуйте архив, перейдите в папку проекта и выполните:

```bash
uv sync
uv run pytest
```

`uv sync` создаст виртуальное окружение `.venv` и поставит зависимости. Сразу после установки большинство тестов **падают** — это нормально: ваша задача — шаг за шагом сделать их зелёными. `tests/test_smoke.py` проходит с самого начала: он проверяет, что каркас проекта запускается.

Структура проекта:

```text
config/            настройки и корневые маршруты проекта
blog/
  models.py        Post, Comment                          <- шаг 1
  views.py         страницы блога                         <- шаги 2, 3, 4, 6
  forms.py         формы                                  <- шаги 3, 6
  admin.py         админка                                <- шаг 5
  api.py           JSON API                               <- шаг 7
  urls.py, api_urls.py   маршруты (уже готовы)
templates/         base.html, blog/*.html, registration/*.html
tests/             по файлу тестов на шаг
```

Везде, где надо писать код, оставлены комментарии `TODO` и подсказки в докстрингах. Файлы в `tests/` менять не нужно. Пока представления — заглушки, при открытии страниц вы увидите «TODO: шаг N».

## Шаг 1. Модели и миграции

**Файл:** `blog/models.py`

Опишите поля `Post` и `Comment` (список — в докстрингах). Обратите внимание на `related_name`: через него вы будете писать `post.comments` и `user.posts`. Добавьте `Meta.ordering` и `__str__`. Затем создайте и примените миграции:

```bash
uv run python manage.py makemigrations blog
uv run python manage.py migrate
```

Файл миграции (`blog/migrations/0001_initial.py`) нужно закоммитить — он понадобится CI.

Тесты: `uv run pytest tests/test_step1.py`

- [ ] `Post`: автор, заголовок (до 200 символов), текст, даты создания и изменения; новые посты сверху
- [ ] `Comment`: пост, автор, текст, дата; старые комментарии сверху
- [ ] при удалении поста удаляются его комментарии
- [ ] миграция создана и соответствует моделям
- [ ] тесты шага 1 зелёные

## Шаг 2. Список постов и страница поста

**Файлы:** `blog/views.py`, `blog/models.py` (метод `get_absolute_url`), `templates/blog/post_list.html`, `templates/blog/post_detail.html`

1. Добавьте `Post.get_absolute_url()` через `reverse("blog:post_detail", args=[self.pk])`.
2. `post_list`: возьмите посты с `select_related("author")` (иначе на каждый пост будет лишний запрос за автором), разбейте на страницы по 5 штук через `Paginator`, положите `page_obj` в контекст.
3. `post_detail`: `get_object_or_404`, передайте в шаблон пост и его комментарии.
4. Заполните шаблоны: заголовок-ссылка, автор, дата, начало текста (`truncatewords`), ссылки «Назад»/«Вперёд» с `?page=N`.

Тесты: `uv run pytest tests/test_step2.py`

- [ ] `/` показывает посты, новые сверху, по 5 на странице
- [ ] страница списка делает не больше 3 SQL-запросов
- [ ] `/post/<id>/` показывает пост и комментарии, для несуществующего — 404
- [ ] тесты шага 2 зелёные

## Шаг 3. Форма комментария

**Файлы:** `blog/forms.py`, `blog/views.py`, `templates/blog/post_detail.html`

1. `CommentForm` — `ModelForm` по `Comment` с единственным полем `body`. В `clean_body` обрежьте пробелы и потребуйте минимум 3 символа.
2. В `post_detail` обработайте `POST`: если пользователь не вошёл — `redirect_to_login(request.get_full_path())`; если форма валидна — сохраните комментарий (`form.save(commit=False)`, затем `author` и `post`) и сделайте `redirect(post)` — шаблон «Post/Redirect/Get», чтобы обновление страницы не отправляло форму повторно; если невалидна — покажите страницу с ошибками.
3. В шаблоне: вошедшему — форма (`{% csrf_token %}`!), гостю — ссылка `{% url 'login' %}?next={{ request.path }}`.

Тесты: `uv run pytest tests/test_step3.py`

- [ ] валидация и очистка текста комментария
- [ ] вошедший пользователь добавляет комментарий, автор подставляется автоматически
- [ ] гость при попытке отправить форму попадает на страницу входа
- [ ] тесты шага 3 зелёные

## Шаг 4. Вход, выход, регистрация

**Файлы:** `templates/base.html`, `templates/registration/login.html`, `templates/registration/signup.html`, `blog/views.py`

Маршруты `/accounts/login/` и `/accounts/logout/` уже подключены через `django.contrib.auth.urls`, нужны только шаблоны. Поэтому часть тестов этого шага зелёная с самого начала — это нормально.

1. `login.html`: форма с `csrf_token`, `form.as_p` и скрытым полем `next`.
2. В `base.html` добавьте блок для гостя (ссылки на вход и регистрацию) и для вошедшего (имя пользователя и форма-кнопка «Выйти»). Выход в Django — только `POST`, поэтому это именно `<form method="post">` на `{% url 'logout' %}`.
3. `signup`: `UserCreationForm`; при успехе — `login(request, user)` и редирект на главную. Шаблон `signup.html`.

Тесты: `uv run pytest tests/test_step4.py`

- [ ] можно войти и выйти; после входа редирект на `next` или на главную
- [ ] в шапке гость видит «Войти» и «Регистрация», пользователь — своё имя и «Выйти»
- [ ] регистрация создаёт пользователя и сразу авторизует его
- [ ] тесты шага 4 зелёные

## Шаг 5. Админка

**Файл:** `blog/admin.py`

Зарегистрируйте модели через `@admin.register`:

- `PostAdmin`: `list_display` (`title`, `author`, `created_at`), `list_filter`, `search_fields` (`title`, `body`), `inlines = [CommentInline]`;
- `CommentInline` (`TabularInline`, `extra = 0`) — комментарии на странице поста;
- `CommentAdmin`: `list_display` (`post`, `author`, `created_at`), `search_fields`.

Создайте суперпользователя и посмотрите результат на <http://127.0.0.1:8000/admin/>:

```bash
uv run python manage.py createsuperuser
```

Тесты: `uv run pytest tests/test_step5.py`

- [ ] `Post` и `Comment` видны в админке
- [ ] поиск по заголовку работает
- [ ] на странице поста в админке видны его комментарии
- [ ] тесты шага 5 зелёные

## Шаг 6. Создание, редактирование, удаление и права

**Файлы:** `blog/forms.py`, `blog/views.py`, `templates/blog/*.html`

1. `PostForm` — `ModelForm` по `Post` с полями `title` и `body`. Поле `author` в форму **не включайте**: автор — всегда `request.user`, иначе его можно подделать.
2. `post_create`: `@login_required`, при успехе — сохранить с автором и перейти на страницу поста.
3. `post_edit` и `post_delete`: `@login_required` + проверка, что `post.author == request.user`, иначе `raise PermissionDenied` (ответ 403). `post_delete` по `GET` показывает подтверждение, по `POST` удаляет и ведёт на список.
4. Шаблоны `post_form.html` (общий для создания и правки) и `post_confirm_delete.html`.
5. Ссылки «Редактировать» и «Удалить» на странице поста показывайте только автору, ссылку «Новый пост» в списке — только вошедшим. Прятать ссылку недостаточно — именно поэтому права проверяются ещё и во view.

Тесты: `uv run pytest tests/test_step6.py`

- [ ] гость при попытке создать/изменить/удалить попадает на страницу входа
- [ ] не-автор получает 403 и не может изменить пост ни `GET`, ни `POST`-запросом
- [ ] автор редактирует и удаляет свои посты
- [ ] ссылки в интерфейсе видны только тем, кому действия разрешены
- [ ] тесты шага 6 зелёные

## Шаг 7. JSON API

**Файлы:** `blog/api.py` (маршруты в `blog/api_urls.py` уже готовы)

Реализуйте три эндпоинта на `JsonResponse` и декораторах `require_GET` / `require_POST`:

| Запрос | Ответ |
|---|---|
| `GET /api/posts/?page=N` | `{"count", "page", "num_pages", "results": [{"id", "title", "author", "created_at", "comments_count"}]}`, по 5 на страницу, новые сверху |
| `GET /api/posts/<id>/` | `{"id", "title", "body", "author", "created_at", "comments": [{"id", "author", "body", "created_at"}]}` |
| `POST /api/posts/<id>/comments/` | тело JSON `{"body": "..."}`; для гостя 401, ошибка в данных — 400, успех — 201 и созданный комментарий |

Правила:

- `author` — это имя пользователя (строка), даты — в ISO (`.isoformat()`).
- Все ошибки — тоже JSON: `{"detail": "..."}`; для ошибок валидации — `{"errors": {...}}` (`form.errors.get_json_data()`). Несуществующая или неверная страница/пост — 404.
- Для `comments_count` используйте `annotate(Count("comments"))` — так список обходится без запроса на каждый пост. Внимание: после `annotate` с агрегатом `Meta.ordering` не применяется, поэтому добавьте `.order_by("-created_at")` явно.
- Валидацию комментария не дублируйте — используйте `CommentForm` из шага 3. Некорректный JSON и JSON не в виде объекта — 400.

Тесты: `uv run pytest tests/test_step7.py`, затем весь набор: `uv run pytest`

- [ ] список и детали отдают JSON нужного формата
- [ ] комментарий через API требует входа и возвращает 401 JSON, а не редирект
- [ ] ошибки валидации и некорректный JSON дают 400
- [ ] `uv run pytest`, `uv run ruff check .` и `uv run python manage.py makemigrations blog --check --dry-run` — без ошибок

## Как запустить сервер

```bash
uv run python manage.py migrate
uv run python manage.py runserver
```

Откройте <http://127.0.0.1:8000/>. API: <http://127.0.0.1:8000/api/posts/>. База `db.sqlite3` создаётся в папке проекта и находится в `.gitignore`.

## Как залить на GitHub и увидеть зелёный CI

1. Создайте на GitHub пустой репозиторий (без README и `.gitignore`).
2. В папке проекта:

   ```bash
   git init
   git add .
   git commit -m "Блог на Django"
   git branch -M main
   git remote add origin https://github.com/<ваш-логин>/<репозиторий>.git
   git push -u origin main
   ```

3. Откройте вкладку **Actions** репозитория: workflow «CI» установит Python 3.13 и зависимости, проверит, что миграции актуальны, запустит `ruff check` и `pytest`. Зелёная галочка означает, что всё в порядке; красный крестик — откройте лог и посмотрите, какой тест или правило линтера не прошли.
4. По желанию добавьте в README значок статуса workflow (меню «⋯» на странице workflow → Create status badge).

## Что дальше

- Перепишите API на Django REST Framework (см. урок «Django REST Framework»): сериализаторы, `ModelViewSet`, права доступа.
- Добавьте теги и категории (`ManyToManyField`), поиск по постам.
- Загрузка картинок к постам (`ImageField`, `MEDIA_ROOT`).
- Черновики: поле `is_published`, видимое только автору.
- Подготовьте проект к деплою — см. урок «Деплой Django»: переменные окружения, `ALLOWED_HOSTS`, PostgreSQL, статика.
