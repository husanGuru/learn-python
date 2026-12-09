"""Шаг 1. Модели Post и Comment, миграции."""

from datetime import timedelta

import pytest
from django.conf import settings
from django.core.management import call_command
from django.utils import timezone

from blog.models import Comment, Post

pytestmark = pytest.mark.django_db


def test_post_fields_and_str(author):
    post = Post.objects.create(author=author, title="Привет", body="Мир")
    assert str(post) == "Привет"
    assert post.created_at is not None
    assert post.updated_at is not None
    assert Post._meta.get_field("title").max_length == 200


def test_updated_at_changes_on_save(post):
    before = post.updated_at
    post.title = "Новое название"
    post.save()
    post.refresh_from_db()
    assert post.updated_at > before


def test_posts_newest_first(author):
    old = Post.objects.create(author=author, title="старый", body="-")
    new = Post.objects.create(author=author, title="новый", body="-")
    Post.objects.filter(pk=old.pk).update(created_at=timezone.now() - timedelta(days=1))
    assert list(Post.objects.all()) == [new, old]


def test_comment_basics(post, other):
    comment = Comment.objects.create(post=post, author=other, body="Отличный пост!")
    assert comment.created_at is not None
    assert post.comments.count() == 1
    assert other.comments.get() == comment
    assert "bob" in str(comment)


def test_comments_oldest_first(post, other):
    first = Comment.objects.create(post=post, author=other, body="первый")
    second = Comment.objects.create(post=post, author=other, body="второй")
    Comment.objects.filter(pk=first.pk).update(created_at=timezone.now() - timedelta(hours=1))
    assert list(post.comments.all()) == [first, second]


def test_user_has_posts(author, post):
    assert list(author.posts.all()) == [post]


def test_cascade_delete(post, other):
    Comment.objects.create(post=post, author=other, body="текст")
    post.delete()
    assert Comment.objects.count() == 0


def test_author_delete_removes_posts(author, post):
    author.delete()
    assert Post.objects.count() == 0


def test_migration_file_exists():
    migrations = settings.BASE_DIR / "blog" / "migrations"
    assert list(migrations.glob("0001_*.py")), (
        "Выполните: uv run python manage.py makemigrations blog"
    )


def test_models_match_migrations():
    # Падает (SystemExit), если модели изменились, а миграция не создана
    call_command("makemigrations", "blog", "--check", "--dry-run", verbosity=0)
