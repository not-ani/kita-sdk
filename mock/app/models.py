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


class ErrorResponse(WireModel):
    code: str
    message: str
