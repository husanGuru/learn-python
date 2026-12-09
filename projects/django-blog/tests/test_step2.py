"""Шаг 2. Список постов и страница поста."""

import pytest
from django.urls import reverse

from blog.models import Comment, Post

pytestmark = pytest.mark.django_db


def template_names(response):
    return [t.name for t in response.templates]


def test_get_absolute_url(post):
    assert post.get_absolute_url() == f"/post/{post.pk}/"
    assert post.get_absolute_url() == reverse("blog:post_detail", args=[post.pk])


def test_list_ok_and_template(client, post):
    r = client.get("/")
    assert r.status_code == 200
    assert "blog/post_list.html" in template_names(r)
    html = r.content.decode()
    assert "Первый пост" in html
    assert "alice" in html
    assert f'href="/post/{post.pk}/"' in html


def test_list_newest_first(client, make_posts):
    make_posts(3)
    html = client.get("/").content.decode()
    assert html.index("Пост 02") < html.index("Пост 01") < html.index("Пост 00")


def test_list_paginated_by_5(client, make_posts):
    make_posts(7)
    r = client.get("/")
    assert len(r.context["page_obj"]) == 5
    html = r.content.decode()
    assert "Пост 06" in html and "Пост 02" in html
    assert "Пост 01" not in html
    assert "?page=2" in html

    r2 = client.get("/?page=2")
    assert r2.status_code == 200
    assert len(r2.context["page_obj"]) == 2
    html2 = r2.content.decode()
    assert "Пост 01" in html2 and "Пост 00" in html2
    assert "Пост 06" not in html2


def test_list_has_no_n_plus_one(client, django_user_model, django_assert_max_num_queries):
    for i in range(5):
        user = django_user_model.objects.create_user(f"user{i}", password="x")
        Post.objects.create(author=user, title=f"P{i}", body="b")
    with django_assert_max_num_queries(3):
        assert client.get("/").status_code == 200


def test_detail_ok(client, post, other):
    Comment.objects.create(post=post, author=other, body="Первый комментарий")
    Comment.objects.create(post=post, author=other, body="Второй комментарий")
    r = client.get(f"/post/{post.pk}/")
    assert r.status_code == 200
    assert "blog/post_detail.html" in template_names(r)
    assert r.context["post"] == post
    html = r.content.decode()
    assert "Первый пост" in html
    assert "Текст первого поста" in html
    assert "alice" in html
    assert "bob" in html
    assert html.index("Первый комментарий") < html.index("Второй комментарий")


def test_detail_404(client):
    assert client.get("/post/999/").status_code == 404
