"""Корневые маршруты проекта."""

from django.contrib import admin
from django.urls import include, path

from blog import views

urlpatterns = [
    path("admin/", admin.site.urls),
    # signup идёт раньше include(...), чтобы адрес не перехватили стандартные маршруты auth
    path("accounts/signup/", views.signup, name="signup"),
    path("accounts/", include("django.contrib.auth.urls")),  # login, logout, password_change...
    path("api/", include("blog.api_urls")),
    path("", include("blog.urls")),
]
