import os
from pathlib import Path

from fastapi.testclient import TestClient

from app.main import app
from export_openapi import render_openapi


API_KEY = "ticket-02-test-key"


def client() -> TestClient:
    os.environ["KITA_MOCK_API_KEY"] = API_KEY
    return TestClient(app)


def test_create_application_uses_the_public_wire_contract() -> None:
    response = client().post(
        "/api/v1/applications",
        headers={"Authorization": f"Bearer {API_KEY}"},
        json={"borrowerName": "Northstar Coffee"},
    )

    assert response.status_code == 201
    application = response.json()["data"]
    assert application["id"].startswith("app_")
    assert application["borrowerName"] == "Northstar Coffee"
    assert application["status"] == "created"
    assert application["createdAt"].endswith("Z")
    assert set(application) == {"id", "borrowerName", "status", "createdAt"}


def test_create_application_requires_bearer_authentication() -> None:
    response = client().post(
        "/api/v1/applications", json={"borrowerName": "Northstar Coffee"}
    )

    assert response.status_code == 401
    assert response.json() == {"code": "unauthorized", "message": "Invalid API key"}


def test_create_application_normalizes_validation_errors() -> None:
    response = client().post(
        "/api/v1/applications",
        headers={"Authorization": f"Bearer {API_KEY}"},
        json={},
    )

    assert response.status_code == 422
    assert response.json() == {
        "code": "invalid_request",
        "message": "Request validation failed",
    }


def test_get_application_returns_the_created_application() -> None:
    http = client()
    created = http.post(
        "/api/v1/applications",
        headers={"Authorization": f"Bearer {API_KEY}"},
        json={"borrowerName": "Northstar Coffee"},
    ).json()["data"]

    response = http.get(
        f"/api/v1/applications/{created['id']}",
        headers={"Authorization": f"Bearer {API_KEY}"},
    )

    assert response.status_code == 200
    assert response.json() == {"data": created}


def test_get_application_normalizes_missing_resources() -> None:
    response = client().get(
        "/api/v1/applications/app_missing",
        headers={"Authorization": f"Bearer {API_KEY}"},
    )

    assert response.status_code == 404
    assert response.json() == {
        "code": "not_found",
        "message": "Application not found",
    }


def test_get_application_requires_bearer_authentication() -> None:
    response = client().get("/api/v1/applications/app_missing")

    assert response.status_code == 401
    assert response.json() == {"code": "unauthorized", "message": "Invalid API key"}


def test_openapi_snapshot_is_current() -> None:
    snapshot = Path(__file__).parents[2] / "contracts" / "golden.openapi.json"
    assert snapshot.read_text() == render_openapi()
