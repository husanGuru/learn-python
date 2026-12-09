"""Шаг 7. JSON API."""

import json

import pytest

from blog.models import Comment, Post

pytestmark = pytest.mark.django_db


def post_json(client, url, payload):
    return client.post(url, data=json.dumps(payload), content_type="application/json")


# ---- GET /api/posts/ ---------------------------------------------------------------


def test_list_format(client, post, other):
    Comment.objects.create(post=post, author=other, body="комментарий")
    r = client.get("/api/posts/")
    assert r.status_code == 200
    assert r["Content-Type"].startswith("application/json")
    data = r.json()
    assert data["count"] == 1
    assert data["page"] == 1
    assert data["num_pages"] == 1
    item = data["results"][0]
    assert item["id"] == post.pk
    assert item["title"] == "Первый пост"
    assert item["author"] == "alice"
    assert item["comments_count"] == 1
    assert "created_at" in item
    assert "body" not in item  # в списке тело поста не нужно


def test_list_pagination_and_order(client, make_posts):
    make_posts(7)
    page1 = client.get("/api/posts/").json()
    assert page1["count"] == 7
    assert page1["num_pages"] == 2
    assert [p["title"] for p in page1["results"]] == [f"Пост {i:02d}" for i in (6, 5, 4, 3, 2)]
    page2 = client.get("/api/posts/?page=2").json()
    assert page2["page"] == 2
    assert [p["title"] for p in page2["results"]] == ["Пост 01", "Пост 00"]


def test_list_bad_page_is_404(client, post):
    for page in ("2", "0", "abc"):
        r = client.get(f"/api/posts/?page={page}")
        assert r.status_code == 404
        assert "detail" in r.json()


def test_list_query_count(client, django_user_model, django_assert_max_num_queries):
    for i in range(5):
        user = django_user_model.objects.create_user(f"user{i}", password="x")
        post = Post.objects.create(author=user, title=f"P{i}", body="b")
        Comment.objects.create(post=post, author=user, body="text")
    with django_assert_max_num_queries(3):
        assert client.get("/api/posts/").status_code == 200


# ---- GET /api/posts/<id>/ ----------------------------------------------------------


def test_detail_format(client, post, other):
    Comment.objects.create(post=post, author=other, body="Первый")
    Comment.objects.create(post=post, author=other, body="Второй")
    r = client.get(f"/api/posts/{post.pk}/")
    assert r.status_code == 200
    data = r.json()
    assert data["id"] == post.pk
    assert data["title"] == "Первый пост"
    assert data["body"] == "Текст первого поста"
    assert data["author"] == "alice"
    assert [c["body"] for c in data["comments"]] == ["Первый", "Второй"]
    assert data["comments"][0]["author"] == "bob"
    assert {"id", "created_at"} <= set(data["comments"][0])


def test_detail_404_json(client):
    r = client.get("/api/posts/999/")
    assert r.status_code == 404
    assert r["Content-Type"].startswith("application/json")
    assert "detail" in r.json()


def test_read_endpoints_reject_other_methods(client, post):
    assert client.post("/api/posts/", data="{}", content_type="application/json").status_code == 405
    assert client.delete(f"/api/posts/{post.pk}/").status_code == 405
    assert client.get(f"/api/posts/{post.pk}/comments/").status_code == 405


# ---- POST /api/posts/<id>/comments/ ------------------------------------------------


def test_comment_requires_auth_returns_json_401(client, post):
    r = post_json(client, f"/api/posts/{post.pk}/comments/", {"body": "Привет!"})
    assert r.status_code == 401  # не редирект на страницу входа
    assert "detail" in r.json()
    assert Comment.objects.count() == 0


def test_comment_created(client, post, other):
    client.force_login(other)
    r = post_json(client, f"/api/posts/{post.pk}/comments/", {"body": "  Через API  "})
    assert r.status_code == 201
    data = r.json()
    assert data["body"] == "Через API"
    assert data["author"] == "bob"
    comment = Comment.objects.get()
    assert (comment.post, comment.author, comment.body) == (post, other, "Через API")
    assert data["id"] == comment.pk


def test_comment_validation_errors(client, post, other):
    client.force_login(other)
    r = post_json(client, f"/api/posts/{post.pk}/comments/", {"body": "ab"})
    assert r.status_code == 400
    assert "body" in r.json()["errors"]
    r = post_json(client, f"/api/posts/{post.pk}/comments/", {})
    assert r.status_code == 400
    assert Comment.objects.count() == 0


def test_comment_broken_json(client, post, other):
    client.force_login(other)
    r = client.post(
        f"/api/posts/{post.pk}/comments/", data="{не json", content_type="application/json"
    )
    assert r.status_code == 400
    assert "detail" in r.json()


def test_comment_json_must_be_object(client, post, other):
    client.force_login(other)
    r = post_json(client, f"/api/posts/{post.pk}/comments/", ["не", "объект"])
    assert r.status_code == 400


def test_comment_on_missing_post(client, other):
    client.force_login(other)
    r = post_json(client, "/api/posts/999/comments/", {"body": "Привет!"})
    assert r.status_code == 404
    assert "detail" in r.json()
