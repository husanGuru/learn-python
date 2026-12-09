"""Модели блога."""

from django.db import models


class Post(models.Model):
    """Пост блога.

    TODO (шаг 1): добавьте поля
      author      — ForeignKey на settings.AUTH_USER_MODEL (CASCADE), related_name="posts"
      title       — CharField, max_length=200
      body        — TextField
      created_at  — DateTimeField(auto_now_add=True)
      updated_at  — DateTimeField(auto_now=True)
    Meta: ordering = ["-created_at"] (новые сверху).
    Методы: __str__ (заголовок) и get_absolute_url (шаг 2) — reverse("blog:post_detail", ...).
    Не забудьте импортировать settings и reverse.
    """


class Comment(models.Model):
    """Комментарий к посту.

    TODO (шаг 1): добавьте поля
      post        — ForeignKey на Post (CASCADE), related_name="comments"
      author      — ForeignKey на settings.AUTH_USER_MODEL (CASCADE), related_name="comments"
      body        — TextField
      created_at  — DateTimeField(auto_now_add=True)
    Meta: ordering = ["created_at"] (старые сверху). __str__ — «автор: начало текста».
    Затем создайте миграцию: uv run python manage.py makemigrations blog
    """
