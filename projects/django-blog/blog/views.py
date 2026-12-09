"""Представления блога. Пока все они — заглушки с кодом 501."""

from django.http import HttpResponse


def _todo(step: int) -> HttpResponse:
    return HttpResponse(f"TODO: шаг {step}", status=501)


def post_list(request):
    """Шаг 2: список постов, по 5 на страницу (Paginator), шаблон blog/post_list.html.

    В контекст положите page_obj. Чтобы не получить N+1 запросов, берите посты
    через select_related("author").
    """
    return _todo(2)


def post_detail(request, pk):
    """Шаги 2-3: страница поста (get_object_or_404), шаблон blog/post_detail.html.

    Шаг 3: на POST — обработка CommentForm (только для вошедших пользователей).
    """
    return _todo(2)


def signup(request):
    """Шаг 4: регистрация через UserCreationForm, шаблон registration/signup.html.

    После успешной регистрации — login(request, user) и redirect на главную.
    """
    return _todo(4)


def post_create(request):
    """Шаг 6: создание поста (только для вошедших), автор — request.user."""
    return _todo(6)


def post_edit(request, pk):
    """Шаг 6: редактирование поста. Только автор; остальным — 403 (PermissionDenied)."""
    return _todo(6)


def post_delete(request, pk):
    """Шаг 6: удаление поста: GET — подтверждение, POST — удаление. Только автор."""
    return _todo(6)
