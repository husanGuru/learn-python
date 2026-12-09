"""Простой JSON API на JsonResponse (шаг 7). Без DRF."""

from django.http import JsonResponse


def _todo() -> JsonResponse:
    return JsonResponse({"detail": "TODO: шаг 7"}, status=501)


def post_list(request):
    """GET /api/posts/ — список постов с пагинацией (см. README, шаг 7)."""
    return _todo()


def post_detail(request, pk):
    """GET /api/posts/<pk>/ — один пост с комментариями."""
    return _todo()


def comment_create(request, pk):
    """POST /api/posts/<pk>/comments/ — добавить комментарий (JSON-тело)."""
    return _todo()
