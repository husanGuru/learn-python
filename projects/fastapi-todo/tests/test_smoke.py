"""Каркас проекта должен запускаться (этот тест зелёный с самого начала)."""


def test_health(client):
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json() == {"status": "ok"}


def test_openapi_available(client):
    assert client.get("/openapi.json").status_code == 200
