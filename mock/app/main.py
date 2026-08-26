import os
from datetime import UTC, datetime
from typing import Annotated
from uuid import uuid4

from fastapi import Depends, FastAPI, File, Path, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from .models import (
    Application,
    ApplicationCreateRequest,
    ApplicationEnvelope,
    ApplicationStatus,
    Document,
    DocumentEnvelope,
    DocumentStatus,
    DocumentUploadRequest,
    ErrorResponse,
)


class ApiError(Exception):
    def __init__(self, status_code: int, code: str, message: str) -> None:
        self.status_code = status_code
        self.body = ErrorResponse(code=code, message=message)


bearer = HTTPBearer(
    auto_error=False,
    bearerFormat="API key",
    description="Kita Underwriter SDK Lab mock API key.",
    scheme_name="KitaBearer",
)


def require_api_key(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> None:
    configured_key = os.environ.get("KITA_MOCK_API_KEY")
    if (
        configured_key is None
        or credentials is None
        or credentials.scheme.lower() != "bearer"
        or credentials.credentials != configured_key
    ):
        raise ApiError(status.HTTP_401_UNAUTHORIZED, "unauthorized", "Invalid API key")


app = FastAPI(
    title="Kita Underwriter SDK Lab Mock API",
    version="0.0.0",
    description=(
        "An unofficial executable contract for the Kita Underwriter SDK Lab. "
        "It is not an authoritative Kita API."
    ),
)

applications: dict[str, Application] = {}
document_contents: dict[str, bytes] = {}


@app.exception_handler(ApiError)
async def handle_api_error(_request: Request, error: ApiError) -> JSONResponse:
    return JSONResponse(
        status_code=error.status_code,
        content=error.body.model_dump(by_alias=True),
    )


@app.exception_handler(RequestValidationError)
async def handle_validation_error(
    _request: Request, _error: RequestValidationError
) -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={"code": "invalid_request", "message": "Request validation failed"},
    )


@app.post(
    "/api/v1/applications",
    operation_id="createApplication",
    tags=["Applications"],
    summary="Create an underwriting application",
    description="Creates an application for a named borrower.",
    response_model=ApplicationEnvelope,
    response_model_by_alias=True,
    status_code=status.HTTP_201_CREATED,
    responses={
        401: {
            "model": ErrorResponse,
            "description": "The bearer credential is missing or invalid.",
        },
        422: {
            "model": ErrorResponse,
            "description": "The request body is invalid.",
        },
    },
)
async def create_application(
    request: ApplicationCreateRequest,
    _authenticated: Annotated[None, Depends(require_api_key)],
) -> ApplicationEnvelope:
    application = Application(
        id=f"app_{uuid4().hex}",
        borrower_name=request.borrower_name,
        status=ApplicationStatus.CREATED,
        created_at=datetime.now(UTC),
    )
    applications[application.id] = application
    return ApplicationEnvelope(data=application)


@app.get(
    "/api/v1/applications/{id}",
    operation_id="getApplication",
    tags=["Applications"],
    summary="Get an underwriting application",
    description="Retrieves an application by identifier.",
    response_model=ApplicationEnvelope,
    response_model_by_alias=True,
    responses={
        401: {
            "model": ErrorResponse,
            "description": "The bearer credential is missing or invalid.",
        },
        404: {
            "model": ErrorResponse,
            "description": "The application does not exist.",
        },
        422: {
            "model": ErrorResponse,
            "description": "The application identifier is invalid.",
        },
    },
)
async def get_application(
    id: Annotated[str, Path(min_length=1)],
    _authenticated: Annotated[None, Depends(require_api_key)],
) -> ApplicationEnvelope:
    application = applications.get(id)
    if application is None:
        raise ApiError(status.HTTP_404_NOT_FOUND, "not_found", "Application not found")
    return ApplicationEnvelope(data=application)


@app.post(
    "/api/v1/applications/{id}/documents",
    operation_id="uploadDocument",
    tags=["Documents"],
    summary="Upload a financial document",
    description="Attaches one financial document to an existing application.",
    response_model=DocumentEnvelope,
    response_model_by_alias=True,
    status_code=status.HTTP_201_CREATED,
    responses={
        401: {
            "model": ErrorResponse,
            "description": "The bearer credential is missing or invalid.",
        },
        404: {
            "model": ErrorResponse,
            "description": "The application does not exist.",
        },
        422: {
            "model": ErrorResponse,
            "description": "The multipart request is invalid.",
        },
    },
)
async def upload_document(
    id: str,
    request: Annotated[DocumentUploadRequest, File()],
    _authenticated: Annotated[None, Depends(require_api_key)],
) -> DocumentEnvelope:
    if id not in applications:
        raise ApiError(status.HTTP_404_NOT_FOUND, "not_found", "Application not found")

    document = Document(
        id=f"doc_{uuid4().hex}",
        application_id=id,
        filename=request.file.filename or "document",
        content_type=request.file.content_type or "application/octet-stream",
        status=DocumentStatus.UPLOADED,
    )
    document_contents[document.id] = await request.file.read()
    return DocumentEnvelope(data=document)
