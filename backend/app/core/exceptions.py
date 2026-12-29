from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field
from starlette.exceptions import HTTPException as StarletteHTTPException


class ErrorDetail(BaseModel):
    """Field-level validation detail without echoing sensitive values."""

    model_config = ConfigDict(extra="forbid")
    field: str
    reason: str


class ErrorBody(BaseModel):
    """Canonical error payload matching docs/architecture/ERROR_HANDLING.md."""

    model_config = ConfigDict(extra="forbid")
    code: str
    message: str
    retryable: bool = False
    request_id: str | None = None
    details: list[ErrorDetail] = Field(default_factory=list)


class ErrorResponse(BaseModel):
    """Top-level canonical API error envelope."""

    model_config = ConfigDict(extra="forbid")
    error: ErrorBody


class AppError(Exception):
    """Typed domain/application exception mapped cleanly to HTTP responses."""

    def __init__(
        self,
        code: str,
        message: str,
        status_code: int = status.HTTP_400_BAD_REQUEST,
        retryable: bool = False,
        details: list[ErrorDetail] | None = None,
    ) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code
        self.retryable = retryable
        self.details = details or []


def _request_id_from(request: Request) -> str | None:
    return getattr(request.state, "request_id", None)


def register_exception_handlers(app: FastAPI) -> None:
    """Attach global handlers producing consistent, leak-free JSON errors."""

    @app.exception_handler(AppError)
    async def handle_app_error(request: Request, exc: AppError) -> JSONResponse:
        body = ErrorResponse(
            error=ErrorBody(
                code=exc.code,
                message=exc.message,
                retryable=exc.retryable,
                request_id=_request_id_from(request),
                details=exc.details,
            )
        )
        return JSONResponse(status_code=exc.status_code, content=body.model_dump())

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(
        request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        details = [
            ErrorDetail(
                field=".".join(str(part) for part in err.get("loc", ())),
                reason=str(err.get("msg", "Invalid input")),
            )
            for err in exc.errors()
        ]
        body = ErrorResponse(
            error=ErrorBody(
                code="VALIDATION_INVALID_INPUT",
                message="Request validation failed.",
                retryable=False,
                request_id=_request_id_from(request),
                details=details,
            )
        )
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content=body.model_dump(),
        )

    @app.exception_handler(StarletteHTTPException)
    async def handle_http_error(
        request: Request, exc: StarletteHTTPException
    ) -> JSONResponse:
        code = "RESOURCE_NOT_FOUND" if exc.status_code == 404 else "HTTP_ERROR"
        body = ErrorResponse(
            error=ErrorBody(
                code=code,
                message=str(exc.detail),
                retryable=exc.status_code >= 500,
                request_id=_request_id_from(request),
            )
        )
        return JSONResponse(status_code=exc.status_code, content=body.model_dump())

    @app.exception_handler(Exception)
    async def handle_unexpected_error(request: Request, _exc: Exception) -> JSONResponse:
        body = ErrorResponse(
            error=ErrorBody(
                code="INTERNAL_UNEXPECTED_ERROR",
                message="An unexpected error occurred.",
                retryable=True,
                request_id=_request_id_from(request),
            )
        )
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content=body.model_dump(),
        )
