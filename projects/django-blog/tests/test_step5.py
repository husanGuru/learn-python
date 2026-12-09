"""Шаг 5. Админка."""

import pytest
from django.contrib import admin

from blog.admin import CommentAdmin, CommentInline, PostAdmin
from blog.models import Comment, Post

pytestmark = pytest.mark.django_db


def test_models_registered():
    assert admin.site.is_registered(Post)
    assert admin.site.is_registered(Comment)
    assert isinstance(admin.site._registry[Post], PostAdmin)
    assert isinstance(admin.site._registry[Comment], CommentAdmin)


def test_post_admin_config():
    assert {"title", "author", "created_at"} <= set(PostAdmin.list_display)
    assert "title" in PostAdmin.search_fields
    assert PostAdmin.list_filter
    assert CommentInline in PostAdmin.inlines
    assert CommentInline.model is Comment
    assert CommentInline.extra == 0


def test_comment_admin_config():
    assert {"post", "author", "created_at"} <= set(CommentAdmin.list_display)
    assert "body" in CommentAdmin.search_fields


def test_guest_redirected_to_admin_login(client):
    r = client.get("/admin/blog/post/")
    assert r.status_code == 302
    assert r.url.startswith("/admin/login/")


def test_post_changelist(admin_client, post):
    r = admin_client.get("/admin/blog/post/")
    assert r.status_code == 200
    assert "Первый пост" in r.content.decode()


def test_post_search(admin_client, author):
    Post.objects.create(author=author, title="Про Django", body="-")
    Post.objects.create(author=author, title="Про FastAPI", body="-")
    html = admin_client.get("/admin/blog/post/?q=Django").content.decode()
    assert "Про Django" in html
    assert "Про FastAPI" not in html


def test_post_change_page_has_comments_inline(admin_client, post, other):
    Comment.objects.create(post=post, author=other, body="Видно в инлайне")
    r = admin_client.get(f"/admin/blog/post/{post.pk}/change/")
    assert r.status_code == 200
    assert "Видно в инлайне" in r.content.decode()


def test_comment_changelist(admin_client, post, other):
    Comment.objects.create(post=post, author=other, body="комментарий")
    assert admin_client.get("/admin/blog/comment/").status_code == 200
