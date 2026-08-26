import os
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Annotated, Callable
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
    CreditMemo,
    CreditMemoEnvelope,
    CreditPicture,
    CreditPictureEnvelope,
    Document,
    DocumentEnvelope,
    DocumentStatus,
    DocumentUploadRequest,
    ErrorResponse,
    MemoRecommendation,
    MemoStatus,
    Operation,
    OperationEnvelope,
    OperationKind,
    OperationStatus,
    RiskRating,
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


@dataclass(frozen=True)
class StoredOperation:
    operation: Operation
    ready_at: datetime


class InMemoryStore:
    def __init__(
        self,
        clock: Callable[[], datetime] = lambda: datetime.now(UTC),
        operation_delay: timedelta = timedelta(milliseconds=50),
    ) -> None:
        self.clock = clock
        self.operation_delay = operation_delay
        self._applications: dict[str, Application] = {}
        self._document_contents: dict[str, bytes] = {}
        self._document_ids_by_application: dict[str, list[str]] = {}
        self._operations: dict[str, StoredOperation] = {}

    def create_application(self, borrower_name: str) -> Application:
        application = Application(
            id=f"app_{uuid4().hex}",
            borrower_name=borrower_name,
            status=ApplicationStatus.CREATED,
            created_at=self.clock(),
        )
        self._applications[application.id] = application
        return application

    def read_application(self, id: str) -> Application | None:
        return self._applications.get(id)

    def add_document(
        self,
        application_id: str,
        filename: str,
        content_type: str,
        contents: bytes,
    ) -> Document:
        document = Document(
            id=f"doc_{uuid4().hex}",
            application_id=application_id,
            filename=filename,
            content_type=content_type,
            status=DocumentStatus.UPLOADED,
        )
        self._document_contents[document.id] = contents
        self._document_ids_by_application.setdefault(application_id, []).append(
            document.id
        )
        return document

    def has_document(self, application_id: str) -> bool:
        return bool(self._document_ids_by_application.get(application_id))

    def create_operation(
        self, application_id: str, kind: OperationKind
    ) -> Operation:
        created_at = self.clock()
        operation = Operation(
            id=f"op_{uuid4().hex}",
            application_id=application_id,
            kind=kind,
            status=OperationStatus.PENDING,
            created_at=created_at,
            completion_at=None,
        )
        self._operations[operation.id] = StoredOperation(
            operation=operation,
            ready_at=created_at + self.operation_delay,
        )
        return operation

    def read_operation(self, id: str) -> Operation | None:
        stored = self._operations.get(id)
        if stored is None:
            return None
        if self.clock() < stored.ready_at:
            return stored.operation
        return stored.operation.model_copy(
            update={
                "status": OperationStatus.SUCCEEDED,
                "completion_at": stored.ready_at,
            }
        )

    def succeeded_operation(
        self, application_id: str, kind: OperationKind
    ) -> StoredOperation | None:
        for stored in self._operations.values():
            operation = stored.operation
            observed = self.read_operation(operation.id)
            if (
                operation.application_id == application_id
                and operation.kind == kind
                and observed is not None
                and observed.status == OperationStatus.SUCCEEDED
            ):
                return stored
        return None

    def assessment_succeeded(self, application_id: str) -> bool:
        return (
            self.succeeded_operation(application_id, OperationKind.ASSESSMENT)
            is not None
        )


app.state.store = InMemoryStore()


def get_store(request: Request) -> InMemoryStore:
    return request.app.state.store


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
    store: Annotated[InMemoryStore, Depends(get_store)],
) -> ApplicationEnvelope:
    application = store.create_application(request.borrower_name)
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
    store: Annotated[InMemoryStore, Depends(get_store)],
) -> ApplicationEnvelope:
    application = store.read_application(id)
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
    store: Annotated[InMemoryStore, Depends(get_store)],
) -> DocumentEnvelope:
    if store.read_application(id) is None:
        raise ApiError(status.HTTP_404_NOT_FOUND, "not_found", "Application not found")

    document = store.add_document(
        id,
        request.file.filename or "document",
        request.file.content_type or "application/octet-stream",
        await request.file.read(),
    )
    return DocumentEnvelope(data=document)


@app.post(
    "/api/v1/applications/{id}/assessment/run",
    operation_id="startAssessment",
    tags=["Assessments"],
    summary="Start an underwriting assessment",
    description="Starts a durable assessment for an application with an uploaded document.",
    response_model=OperationEnvelope,
    response_model_by_alias=True,
    status_code=status.HTTP_202_ACCEPTED,
    responses={
        401: {
            "model": ErrorResponse,
            "description": "The bearer credential is missing or invalid.",
        },
        404: {
            "model": ErrorResponse,
            "description": "The application does not exist.",
        },
        409: {
            "model": ErrorResponse,
            "description": "The application has no uploaded financial document.",
        },
        422: {
            "model": ErrorResponse,
            "description": "The application identifier is invalid.",
        },
    },
)
async def start_assessment(
    id: Annotated[str, Path(min_length=1)],
    _authenticated: Annotated[None, Depends(require_api_key)],
    store: Annotated[InMemoryStore, Depends(get_store)],
) -> OperationEnvelope:
    if store.read_application(id) is None:
        raise ApiError(status.HTTP_404_NOT_FOUND, "not_found", "Application not found")
    if not store.has_document(id):
        raise ApiError(
            status.HTTP_409_CONFLICT,
            "not_ready",
            "Application requires an uploaded document",
        )

    operation = store.create_operation(id, OperationKind.ASSESSMENT)
    return OperationEnvelope(data=operation)


@app.get(
    "/api/v1/operations/{id}",
    operation_id="getOperation",
    tags=["Operations"],
    summary="Get a durable operation",
    description="Retrieves the current state of a durable operation.",
    response_model=OperationEnvelope,
    response_model_by_alias=True,
    responses={
        401: {
            "model": ErrorResponse,
            "description": "The bearer credential is missing or invalid.",
        },
        404: {
            "model": ErrorResponse,
            "description": "The operation does not exist.",
        },
        422: {
            "model": ErrorResponse,
            "description": "The operation identifier is invalid.",
        },
    },
)
async def get_operation(
    id: Annotated[str, Path(min_length=1)],
    _authenticated: Annotated[None, Depends(require_api_key)],
    store: Annotated[InMemoryStore, Depends(get_store)],
) -> OperationEnvelope:
    operation = store.read_operation(id)
    if operation is None:
        raise ApiError(status.HTTP_404_NOT_FOUND, "not_found", "Operation not found")
    return OperationEnvelope(data=operation)


@app.get(
    "/api/v1/applications/{id}/credit",
    operation_id="getCreditPicture",
    tags=["Assessments"],
    summary="Get the completed credit picture",
    description="Retrieves the deterministic credit picture after assessment succeeds.",
    response_model=CreditPictureEnvelope,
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
        409: {
            "model": ErrorResponse,
            "description": "The application assessment has not succeeded.",
        },
        422: {
            "model": ErrorResponse,
            "description": "The application identifier is invalid.",
        },
    },
)
async def get_credit_picture(
    id: Annotated[str, Path(min_length=1)],
    _authenticated: Annotated[None, Depends(require_api_key)],
    store: Annotated[InMemoryStore, Depends(get_store)],
) -> CreditPictureEnvelope:
    if store.read_application(id) is None:
        raise ApiError(status.HTTP_404_NOT_FOUND, "not_found", "Application not found")
    if not store.assessment_succeeded(id):
        raise ApiError(
            status.HTTP_409_CONFLICT,
            "not_ready",
            "Credit picture is not ready",
        )
    return CreditPictureEnvelope(
        data=CreditPicture(
            application_id=id,
            annual_revenue=1_250_000,
            ebitda=250_000,
            total_debt=400_000,
            debt_service_coverage_ratio=1.75,
            risk_rating=RiskRating.MEDIUM,
        )
    )


@app.post(
    "/api/v1/applications/{id}/memo/generate",
    operation_id="generateMemo",
    tags=["Memos"],
    summary="Generate a credit memo",
    description="Starts durable memo generation after the credit picture is ready.",
    response_model=OperationEnvelope,
    response_model_by_alias=True,
    status_code=status.HTTP_202_ACCEPTED,
    responses={
        401: {
            "model": ErrorResponse,
            "description": "The bearer credential is missing or invalid.",
        },
        404: {
            "model": ErrorResponse,
            "description": "The application does not exist.",
        },
        409: {
            "model": ErrorResponse,
            "description": "The application credit picture is not ready.",
        },
        422: {
            "model": ErrorResponse,
            "description": "The application identifier is invalid.",
        },
    },
)
async def generate_memo(
    id: Annotated[str, Path(min_length=1)],
    _authenticated: Annotated[None, Depends(require_api_key)],
    store: Annotated[InMemoryStore, Depends(get_store)],
) -> OperationEnvelope:
    if store.read_application(id) is None:
        raise ApiError(status.HTTP_404_NOT_FOUND, "not_found", "Application not found")
    if not store.assessment_succeeded(id):
        raise ApiError(
            status.HTTP_409_CONFLICT,
            "not_ready",
            "Credit picture is not ready",
        )

    operation = store.create_operation(id, OperationKind.MEMO)
    return OperationEnvelope(data=operation)


@app.get(
    "/api/v1/applications/{id}/memo",
    operation_id="getMemo",
    tags=["Memos"],
    summary="Get the completed credit memo",
    description="Retrieves the deterministic credit memo after generation succeeds.",
    response_model=CreditMemoEnvelope,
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
        409: {
            "model": ErrorResponse,
            "description": "Memo generation has not succeeded.",
        },
        422: {
            "model": ErrorResponse,
            "description": "The application identifier is invalid.",
        },
    },
)
async def get_memo(
    id: Annotated[str, Path(min_length=1)],
    _authenticated: Annotated[None, Depends(require_api_key)],
    store: Annotated[InMemoryStore, Depends(get_store)],
) -> CreditMemoEnvelope:
    if store.read_application(id) is None:
        raise ApiError(status.HTTP_404_NOT_FOUND, "not_found", "Application not found")
    stored = store.succeeded_operation(id, OperationKind.MEMO)
    if stored is None:
        raise ApiError(
            status.HTTP_409_CONFLICT,
            "not_ready",
            "Credit memo is not ready",
        )
    return CreditMemoEnvelope(
        data=CreditMemo(
            id=f"memo_{stored.operation.id.removeprefix('op_')}",
            application_id=id,
            status=MemoStatus.COMPLETED,
            summary="Stable cash flow and moderate leverage require lender review.",
            recommendation=MemoRecommendation.REVIEW,
            generated_at=stored.ready_at,
        )
    )
