"""Админка блога (шаг 5)."""

from django.contrib import admin


class CommentInline(admin.TabularInline):
    """TODO (шаг 5): model = Comment, extra = 0."""


class PostAdmin(admin.ModelAdmin):
    """TODO (шаг 5): list_display (title, author, created_at), list_filter, search_fields
    (title, body), inlines = [CommentInline]. Зарегистрируйте через @admin.register(Post)."""


class CommentAdmin(admin.ModelAdmin):
    """TODO (шаг 5): list_display (post, author, created_at), search_fields (body).
    Зарегистрируйте через @admin.register(Comment)."""
