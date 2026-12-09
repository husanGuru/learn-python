"""Шаг 6. Создание, редактирование и удаление постов: права доступа."""

import pytest

from blog.models import Post

pytestmark = pytest.mark.django_db


# ---- создание ----------------------------------------------------------------------


def test_create_requires_login(client):
    r = client.get("/post/new/")
    assert r.status_code == 302
    assert r.url.startswith("/accounts/login/")
    r = client.post("/post/new/", {"title": "x", "body": "y"})
    assert r.status_code == 302
    assert Post.objects.count() == 0


def test_create_form_page(logged_in):
    r = logged_in.get("/post/new/")
    assert r.status_code == 200
    html = r.content.decode()
    assert 'name="title"' in html and 'name="body"' in html


def test_create_post(logged_in, author):
    r = logged_in.post("/post/new/", {"title": "Новый", "body": "Содержимое"})
    post = Post.objects.get()
    assert (post.author, post.title, post.body) == (author, "Новый", "Содержимое")
    assert r.status_code == 302
    assert r.url == post.get_absolute_url()


def test_create_invalid(logged_in):
    r = logged_in.post("/post/new/", {"title": "", "body": "Содержимое"})
    assert r.status_code == 200
    assert Post.objects.count() == 0


def test_author_cannot_be_forged(logged_in, author, other):
    logged_in.post("/post/new/", {"title": "T", "body": "B", "author": other.pk})
    assert Post.objects.get().author == author


# ---- редактирование ----------------------------------------------------------------


def test_edit_requires_login(client, post):
    r = client.get(f"/post/{post.pk}/edit/")
    assert r.status_code == 302
    assert r.url.startswith("/accounts/login/")


def test_edit_by_non_author_forbidden(client, post, other):
    client.force_login(other)
    assert client.get(f"/post/{post.pk}/edit/").status_code == 403
    r = client.post(f"/post/{post.pk}/edit/", {"title": "Взлом", "body": "!"})
    assert r.status_code == 403
    post.refresh_from_db()
    assert post.title == "Первый пост"


def test_edit_form_prefilled(logged_in, post):
    r = logged_in.get(f"/post/{post.pk}/edit/")
    assert r.status_code == 200
    assert "Первый пост" in r.content.decode()


def test_edit_by_author(logged_in, post):
    r = logged_in.post(f"/post/{post.pk}/edit/", {"title": "Обновлено", "body": "Новый текст"})
    assert r.status_code == 302
    assert r.url == post.get_absolute_url()
    post.refresh_from_db()
    assert (post.title, post.body) == ("Обновлено", "Новый текст")


def test_edit_missing_post_404(logged_in):
    assert logged_in.get("/post/999/edit/").status_code == 404


# ---- удаление ----------------------------------------------------------------------


def test_delete_requires_login(client, post):
    r = client.post(f"/post/{post.pk}/delete/")
    assert r.status_code == 302
    assert r.url.startswith("/accounts/login/")
    assert Post.objects.count() == 1


def test_delete_by_non_author_forbidden(client, post, other):
    client.force_login(other)
    assert client.get(f"/post/{post.pk}/delete/").status_code == 403
    assert client.post(f"/post/{post.pk}/delete/").status_code == 403
    assert Post.objects.count() == 1


def test_delete_confirmation_page(logged_in, post):
    r = logged_in.get(f"/post/{post.pk}/delete/")
    assert r.status_code == 200
    assert "Первый пост" in r.content.decode()
    assert Post.objects.count() == 1  # GET ничего не удаляет


def test_delete_by_author(logged_in, post):
    r = logged_in.post(f"/post/{post.pk}/delete/")
    assert r.status_code == 302
    assert r.url == "/"
    assert Post.objects.count() == 0


# ---- ссылки в интерфейсе -----------------------------------------------------------


def test_detail_links_only_for_author(client, post, author, other):
    edit = f'href="/post/{post.pk}/edit/"'
    delete = f'href="/post/{post.pk}/delete/"'

    guest_html = client.get(post.get_absolute_url()).content.decode()
    assert edit not in guest_html and delete not in guest_html

    client.force_login(other)
    other_html = client.get(post.get_absolute_url()).content.decode()
    assert edit not in other_html and delete not in other_html

    client.force_login(author)
    author_html = client.get(post.get_absolute_url()).content.decode()
    assert edit in author_html and delete in author_html


def test_new_post_link_only_for_logged_in(client, author):
    assert 'href="/post/new/"' not in client.get("/").content.decode()
    client.force_login(author)
    assert 'href="/post/new/"' in client.get("/").content.decode()
