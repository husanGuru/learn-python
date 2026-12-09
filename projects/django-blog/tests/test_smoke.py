"""Каркас проекта должен запускаться (этот тест зелёный с самого начала)."""

from django.urls import reverse


def test_urls_resolve():
    assert reverse("blog:post_list") == "/"
    assert reverse("blog:post_detail", args=[1]) == "/post/1/"
    assert reverse("login") == "/accounts/login/"
    assert reverse("api:post_list") == "/api/posts/"


def test_admin_login_page(client):
    assert client.get("/admin/login/").status_code == 200
