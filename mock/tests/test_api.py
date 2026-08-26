import os
from datetime import UTC, datetime, timedelta
from pathlib import Path

from fastapi.testclient import TestClient

from app.main import InMemoryStore, app
from export_openapi import render_openapi


API_KEY = "ticket-02-test-key"


class MutableClock:
    def __init__(self) -> None:
        self.current = datetime(2026, 1, 2, 3, 4, 5, tzinfo=UTC)

    def __call__(self) -> datetime:
        return self.current

    def advance(self, delta: timedelta) -> None:
        self.current += delta


def client(store: InMemoryStore | None = None) -> TestClient:
    os.environ["KITA_MOCK_API_KEY"] = API_KEY
    app.state.store = store or InMemoryStore()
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


def test_upload_document_accepts_exactly_one_required_file() -> None:
    test_client = client()
    created = test_client.post(
        "/api/v1/applications",
        headers={"Authorization": f"Bearer {API_KEY}"},
        json={"borrowerName": "Northstar Coffee"},
    ).json()["data"]

    response = test_client.post(
        f"/api/v1/applications/{created['id']}/documents",
        headers={"Authorization": f"Bearer {API_KEY}"},
        files={"file": ("statements.pdf", b"%PDF-financials", "application/pdf")},
    )

    assert response.status_code == 201
    document = response.json()["data"]
    assert document["id"].startswith("doc_")
    assert document == {
        "id": document["id"],
        "applicationId": created["id"],
        "filename": "statements.pdf",
        "contentType": "application/pdf",
        "status": "uploaded",
    }


def test_upload_document_requires_the_file_field() -> None:
    test_client = client()
    created = test_client.post(
        "/api/v1/applications",
        headers={"Authorization": f"Bearer {API_KEY}"},
        json={"borrowerName": "Northstar Coffee"},
    ).json()["data"]

    response = test_client.post(
        f"/api/v1/applications/{created['id']}/documents",
        headers={"Authorization": f"Bearer {API_KEY}"},
    )

    assert response.status_code == 422
    assert response.json() == {
        "code": "invalid_request",
        "message": "Request validation failed",
    }

    extra_file_response = test_client.post(
        f"/api/v1/applications/{created['id']}/documents",
        headers={"Authorization": f"Bearer {API_KEY}"},
        files=[
            ("file", ("statements.pdf", b"%PDF-financials", "application/pdf")),
            ("other", ("notes.txt", b"notes", "text/plain")),
        ],
    )

    assert extra_file_response.status_code == 422
    assert extra_file_response.json() == {
        "code": "invalid_request",
        "message": "Request validation failed",
    }


def test_upload_document_rejects_a_missing_application() -> None:
    response = client().post(
        "/api/v1/applications/app_missing/documents",
        headers={"Authorization": f"Bearer {API_KEY}"},
        files={"file": ("statements.pdf", b"%PDF-financials", "application/pdf")},
    )

    assert response.status_code == 404
    assert response.json() == {"code": "not_found", "message": "Application not found"}


def test_start_assessment_requires_an_existing_ready_application() -> None:
    test_client = client()
    headers = {"Authorization": f"Bearer {API_KEY}"}

    unauthorized = test_client.post(
        "/api/v1/applications/app_missing/assessment/run"
    )
    assert unauthorized.status_code == 401
    assert unauthorized.json() == {
        "code": "unauthorized",
        "message": "Invalid API key",
    }

    missing = test_client.post(
        "/api/v1/applications/app_missing/assessment/run",
        headers=headers,
    )
    assert missing.status_code == 404
    assert missing.json() == {"code": "not_found", "message": "Application not found"}

    application = test_client.post(
        "/api/v1/applications",
        headers=headers,
        json={"borrowerName": "Northstar Coffee"},
    ).json()["data"]
    not_ready = test_client.post(
        f"/api/v1/applications/{application['id']}/assessment/run",
        headers=headers,
    )
    assert not_ready.status_code == 409
    assert not_ready.json() == {
        "code": "not_ready",
        "message": "Application requires an uploaded document",
    }


def test_assessment_operation_transitions_at_its_readiness_timestamp() -> None:
    clock = MutableClock()
    test_client = client(InMemoryStore(clock=clock))
    headers = {"Authorization": f"Bearer {API_KEY}"}
    application = test_client.post(
        "/api/v1/applications",
        headers=headers,
        json={"borrowerName": "Northstar Coffee"},
    ).json()["data"]
    test_client.post(
        f"/api/v1/applications/{application['id']}/documents",
        headers=headers,
        files={"file": ("statements.pdf", b"%PDF-financials", "application/pdf")},
    )

    started = test_client.post(
        f"/api/v1/applications/{application['id']}/assessment/run",
        headers=headers,
    )
    assert started.status_code == 202
    pending = started.json()["data"]
    assert pending == {
        "id": pending["id"],
        "applicationId": application["id"],
        "kind": "assessment",
        "status": "pending",
        "createdAt": "2026-01-02T03:04:05Z",
        "completionAt": None,
    }

    before_ready = test_client.get(
        f"/api/v1/operations/{pending['id']}", headers=headers
    )
    assert before_ready.status_code == 200
    assert before_ready.json() == {"data": pending}

    clock.advance(timedelta(milliseconds=49))
    still_pending = test_client.get(
        f"/api/v1/operations/{pending['id']}", headers=headers
    )
    assert still_pending.json() == {"data": pending}

    clock.advance(timedelta(milliseconds=1))
    succeeded = test_client.get(
        f"/api/v1/operations/{pending['id']}", headers=headers
    )
    assert succeeded.status_code == 200
    assert succeeded.json()["data"] == {
        **pending,
        "status": "succeeded",
        "completionAt": "2026-01-02T03:04:05.050000Z",
    }


def test_get_operation_normalizes_missing_resources_and_authentication() -> None:
    test_client = client()
    unauthorized = test_client.get("/api/v1/operations/op_missing")
    assert unauthorized.status_code == 401
    assert unauthorized.json() == {
        "code": "unauthorized",
        "message": "Invalid API key",
    }

    missing = test_client.get(
        "/api/v1/operations/op_missing",
        headers={"Authorization": f"Bearer {API_KEY}"},
    )
    assert missing.status_code == 404
    assert missing.json() == {"code": "not_found", "message": "Operation not found"}


def test_openapi_snapshot_is_current() -> None:
    snapshot = Path(__file__).parents[2] / "contracts" / "golden.openapi.json"
    assert snapshot.read_text() == render_openapi()
