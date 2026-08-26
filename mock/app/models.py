from datetime import datetime
from enum import StrEnum

from fastapi import UploadFile
from pydantic import BaseModel, ConfigDict, Field


def to_camel(value: str) -> str:
    head, *tail = value.split("_")
    return head + "".join(part.capitalize() for part in tail)


class WireModel(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        extra="forbid",
    )


class ApplicationStatus(StrEnum):
    CREATED = "created"


class DocumentStatus(StrEnum):
    UPLOADED = "uploaded"


class OperationKind(StrEnum):
    ASSESSMENT = "assessment"
    MEMO = "memo"


class OperationStatus(StrEnum):
    PENDING = "pending"
    SUCCEEDED = "succeeded"


class RiskRating(StrEnum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"


class MemoStatus(StrEnum):
    COMPLETED = "completed"


class MemoRecommendation(StrEnum):
    APPROVE = "approve"
    DECLINE = "decline"
    REVIEW = "review"


class ApplicationCreateRequest(WireModel):
    borrower_name: str = Field(min_length=1)


class Application(WireModel):
    id: str
    borrower_name: str
    status: ApplicationStatus
    created_at: datetime


class ApplicationEnvelope(WireModel):
    data: Application


class Document(WireModel):
    id: str
    application_id: str
    filename: str
    content_type: str
    status: DocumentStatus


class DocumentEnvelope(WireModel):
    data: Document


class DocumentUploadRequest(WireModel):
    file: UploadFile


class Operation(WireModel):
    id: str
    application_id: str
    kind: OperationKind
    status: OperationStatus
    created_at: datetime
    completion_at: datetime | None


class OperationEnvelope(WireModel):
    data: Operation


class CreditPicture(WireModel):
    application_id: str
    annual_revenue: float
    ebitda: float
    total_debt: float
    debt_service_coverage_ratio: float
    risk_rating: RiskRating


class CreditPictureEnvelope(WireModel):
    data: CreditPicture


class CreditMemo(WireModel):
    id: str
    application_id: str
    status: MemoStatus
    summary: str
    recommendation: MemoRecommendation
    generated_at: datetime


class CreditMemoEnvelope(WireModel):
    data: CreditMemo


class ErrorResponse(WireModel):
    code: str
    message: str
