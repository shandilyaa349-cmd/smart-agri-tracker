from __future__ import annotations

from fastapi import HTTPException, status


def api_error(status_code: int, detail: str, code: str | None = None) -> HTTPException:
    payload = {"detail": detail}
    if code:
        # FastAPI serializes string detail nicely; include structured error header
        return HTTPException(
            status_code=status_code,
            detail=detail,
            headers={"X-Error-Code": code},
        )
    return HTTPException(status_code=status_code, detail=detail)


def not_found(detail: str = "Resource not found.") -> HTTPException:
    return api_error(status.HTTP_404_NOT_FOUND, detail, "not_found")


def forbidden(detail: str = "You do not have permission to access this resource.") -> HTTPException:
    return api_error(status.HTTP_403_FORBIDDEN, detail, "forbidden")


def conflict(detail: str) -> HTTPException:
    return api_error(status.HTTP_409_CONFLICT, detail, "conflict")


def bad_request(detail: str) -> HTTPException:
    return api_error(status.HTTP_400_BAD_REQUEST, detail, "bad_request")
