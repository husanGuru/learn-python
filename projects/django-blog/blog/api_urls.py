from django.urls import path

from . import api

app_name = "api"

urlpatterns = [
    path("posts/", api.post_list, name="post_list"),
    path("posts/<int:pk>/", api.post_detail, name="post_detail"),
    path("posts/<int:pk>/comments/", api.comment_create, name="comment_create"),
]
