"""Шаг 4. Вход, выход, регистрация."""

import pytest

from tests.conftest import PASSWORD

pytestmark = pytest.mark.django_db


def test_login_page(client):
    r = client.get("/accounts/login/")
    assert r.status_code == 200
    html = r.content.decode()
    assert 'name="username"' in html
    assert 'name="password"' in html
    assert "csrfmiddlewaretoken" in html


def test_login_success(client, author):
    r = client.post("/accounts/login/", {"username": "alice", "password": PASSWORD})
    assert r.status_code == 302
    assert r.url == "/"
    assert client.session["_auth_user_id"] == str(author.pk)


def test_login_wrong_password(client, author):
    r = client.post("/accounts/login/", {"username": "alice", "password": "wrong"})
    assert r.status_code == 200
    assert "_auth_user_id" not in client.session


def test_login_respects_next(client, author, post):
    url = f"/accounts/login/?next={post.get_absolute_url()}"
    r = client.post(
        url, {"username": "alice", "password": PASSWORD, "next": post.get_absolute_url()}
    )
    assert r.status_code == 302
    assert r.url == post.get_absolute_url()


def test_navbar_for_guest(client):
    html = client.get("/").content.decode()
    assert 'href="/accounts/login/"' in html
    assert 'href="/accounts/signup/"' in html
    assert 'action="/accounts/logout/"' not in html


def test_navbar_for_user(logged_in):
    html = logged_in.get("/").content.decode()
    assert "alice" in html
    assert 'action="/accounts/logout/"' in html
    assert 'method="post"' in html.lower()
    assert 'href="/accounts/login/"' not in html


def test_logout_post(logged_in):
    r = logged_in.post("/accounts/logout/")
    assert r.status_code == 302
    assert r.url == "/"
    assert "_auth_user_id" not in logged_in.session


def test_logout_get_not_allowed(logged_in):
    assert logged_in.get("/accounts/logout/").status_code == 405


def test_signup_page(client):
    r = client.get("/accounts/signup/")
    assert r.status_code == 200
    html = r.content.decode()
    assert 'name="username"' in html
    assert 'name="password1"' in html
    assert 'name="password2"' in html


def test_signup_creates_user_and_logs_in(client, django_user_model):
    data = {"username": "carol", "password1": PASSWORD, "password2": PASSWORD}
    r = client.post("/accounts/signup/", data)
    assert r.status_code == 302
    assert r.url == "/"
    user = django_user_model.objects.get(username="carol")
    assert user.check_password(PASSWORD)
    assert client.session["_auth_user_id"] == str(user.pk)


def test_signup_password_mismatch(client, django_user_model):
    data = {"username": "dave", "password1": PASSWORD, "password2": PASSWORD + "x"}
    r = client.post("/accounts/signup/", data)
    assert r.status_code == 200
    assert not django_user_model.objects.filter(username="dave").exists()
