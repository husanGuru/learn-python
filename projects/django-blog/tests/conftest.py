"""Общие фикстуры. Менять этот файл не нужно."""

import pytest

PASSWORD = "pass-12345-Word"


@pytest.fixture
def author(django_user_model):
    return django_user_model.objects.create_user("alice", password=PASSWORD)


@pytest.fixture
def other(django_user_model):
    return django_user_model.objects.create_user("bob", password=PASSWORD)


@pytest.fixture
def post(author):
    from blog.models import Post

    return Post.objects.create(author=author, title="Первый пост", body="Текст первого поста")


@pytest.fixture
def make_posts(author):
    """Создаёт n постов; чем больше номер, тем новее пост."""
    from datetime import timedelta

    from django.utils import timezone

    from blog.models import Post

    def _make(n: int, user=None):
        user = user or author
        now = timezone.now()
        posts = []
        for i in range(n):
            p = Post.objects.create(author=user, title=f"Пост {i:02d}", body=f"Текст {i}")
            Post.objects.filter(pk=p.pk).update(created_at=now - timedelta(minutes=n - i))
            posts.append(p)
        return posts

    return _make


@pytest.fixture
def logged_in(client, author):
    client.force_login(author)
    return client
