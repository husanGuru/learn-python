"""Шаг 3. Форма комментария."""

import pytest
from django import forms

from blog.forms import CommentForm
from blog.models import Comment

pytestmark = pytest.mark.django_db


def test_comment_form_is_model_form_with_body_only():
    assert issubclass(CommentForm, forms.ModelForm)
    assert list(CommentForm().fields) == ["body"]
    assert CommentForm._meta.model is Comment


@pytest.mark.parametrize("text", ["", "   ", "ab", "  a  "])
def test_comment_form_rejects_short(text):
    form = CommentForm({"body": text})
    assert not form.is_valid()
    assert "body" in form.errors


def test_comment_form_strips():
    form = CommentForm({"body": "   Отлично!  "})
    assert form.is_valid()
    assert form.cleaned_data["body"] == "Отлично!"


def test_detail_shows_form_to_logged_in(logged_in, post):
    r = logged_in.get(post.get_absolute_url())
    assert isinstance(r.context["form"], CommentForm)
    assert 'name="body"' in r.content.decode()


def test_detail_guest_sees_login_link_instead_of_form(client, post):
    html = client.get(post.get_absolute_url()).content.decode()
    assert 'name="body"' not in html
    assert f"/accounts/login/?next={post.get_absolute_url()}" in html


def test_add_comment(logged_in, author, post):
    url = post.get_absolute_url()
    r = logged_in.post(url, {"body": "Мой комментарий"})
    assert r.status_code == 302
    assert r.url == url  # Post/Redirect/Get: после успеха — редирект на страницу поста
    comment = Comment.objects.get()
    assert (comment.post, comment.author, comment.body) == (post, author, "Мой комментарий")
    assert "Мой комментарий" in logged_in.get(url).content.decode()


def test_invalid_comment_rerenders_with_errors(logged_in, post):
    r = logged_in.post(post.get_absolute_url(), {"body": "ab"})
    assert r.status_code == 200
    assert "body" in r.context["form"].errors
    assert Comment.objects.count() == 0


def test_guest_cannot_comment(client, post):
    url = post.get_absolute_url()
    r = client.post(url, {"body": "Спам-комментарий"})
    assert r.status_code == 302
    assert r.url.startswith("/accounts/login/")
    assert "next=" in r.url
    assert Comment.objects.count() == 0
