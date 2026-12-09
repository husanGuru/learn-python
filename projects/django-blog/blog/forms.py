"""Формы блога."""

from django import forms


class CommentForm(forms.Form):
    """TODO (шаг 3): сделайте ModelForm для Comment с единственным полем body.

    Добавьте clean_body: после strip() текст должен быть не короче 3 символов,
    иначе ValidationError. Возвращайте очищенное значение.
    """


class PostForm(forms.Form):
    """TODO (шаг 6): ModelForm для Post с полями title и body."""
