"""API routes for server JSON backup export and migration imports."""

from datetime import UTC

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Response,
    status,
)
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.config import API_PREFIX
from app.database import get_db
from app.schemas import (
    BackupImportPreviewResult,
    BackupImportResult,
    BackupRefreshResult,
    BackupRestoreRequest,
    BackupRestoreResult,
    WeekFlowBackupImportRequest,
)
from app.services import (
    BackupImportConflictError,
    import_backup,
    preview_backup_import,
    refresh_backup,
)

from app.services.backup_export import BackupExportError, export_backup
from app.services.backup_restore import restore_backup


router = APIRouter(
    prefix=f"{API_PREFIX}/backups",
    tags=["backups"],
)


@router.post(
    "/export",
    response_model=WeekFlowBackupImportRequest,
    response_model_by_alias=True,
    summary="Export WeekFlow JSON backup",
    responses={
        409: {"description": "Stored records could not form a complete valid backup."},
        503: {"description": "The database could not complete the export."},
    },
)
def export_complete_backup(
    response: Response,
    db: Session = Depends(get_db),
) -> WeekFlowBackupImportRequest:
    """Export all thirteen server collections in the portable JSON format.

    The first export may assign missing backup identities in existing metadata
    columns, which is why this is POST. PostgreSQL primary keys, user content,
    and relationships stay unchanged. The service validates the entire backup
    before committing those identities. This does not export device SQLite.
    """

    try:
        backup = export_backup(db)
    except BackupExportError as error:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"The JSON backup could not be created. {error}",
            headers={"Cache-Control": "no-store"},
        ) from error
    except SQLAlchemyError as error:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="The database could not complete the JSON export. Try again when the server is available.",
            headers={"Cache-Control": "no-store"},
        ) from error

    stamp = backup.exported_at.astimezone(UTC).strftime("%Y-%m-%dT%H-%M-%S-%fZ")
    response.headers["Content-Disposition"] = (
        f'attachment; filename="weekflow-backup-{stamp}.json"'
    )
    response.headers["Cache-Control"] = "no-store"
    return backup


@router.post(
    "/import/preview",
    response_model=BackupImportPreviewResult,
)
def preview_complete_backup(
    backup: WeekFlowBackupImportRequest,
    db: Session = Depends(get_db),
) -> BackupImportPreviewResult:
    """
    Validate and inventory one complete WeekFlow backup.

    This endpoint never inserts, updates, or deletes database rows.
    """

    return preview_backup_import(
        backup=backup,
        db=db,
    )


@router.post(
    "/import",
    response_model=BackupImportResult,
)
def import_complete_backup(
    backup: WeekFlowBackupImportRequest,
    db: Session = Depends(get_db),
) -> BackupImportResult:
    """Import one complete validated backup in one transaction."""

    try:
        return import_backup(
            backup=backup,
            db=db,
        )

    except BackupImportConflictError as error:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "message": (
                    "The backup conflicts with data already "
                    "stored in PostgreSQL."
                ),
                "conflicts": error.conflict_identities,
            },
        ) from error

def refresh_conflict_message(error: BackupImportConflictError) -> str:
    """Report the failed rule without exposing SQL or backup contents."""

    message = (
        "The backup refresh could not be applied safely. "
        "No changes were saved."
    )

    if error.conflict_identities.get("skipped_recurring_tasks"):
        return message + (
            " The file contains unfinished recurring tasks for occurrences"
            " already marked skipped. Restore those occurrences explicitly"
            " before importing them, or use a backup made after deletion."
        )

    # The service chains the SQLAlchemy IntegrityError after rollback.
    database_error = getattr(error.__cause__, "orig", None)
    diagnostics = getattr(database_error, "diag", None)
    table_name = getattr(diagnostics, "table_name", None)
    constraint_name = getattr(diagnostics, "constraint_name", None)
    sqlstate = getattr(database_error, "sqlstate", None)

    reasons = {
        "23505": "Another record already uses a value that must be unique.",
        "23503": "A record references a missing parent record.",
        "23514": "A record failed a database validation rule.",
        "23502": "A required field is missing.",
    }
    reason = reasons.get(sqlstate)
    if reason:
        message += f" {reason}"
    if table_name:
        message += f" Table: {table_name}."
    if constraint_name:
        message += f" Rule: {constraint_name}."

    return message


@router.post(
    "/import/refresh",
    response_model=BackupRefreshResult,
)
def refresh_complete_backup(
    backup: WeekFlowBackupImportRequest,
    db: Session = Depends(get_db),
) -> BackupRefreshResult:
    """Refresh imported records while preserving PostgreSQL IDs."""

    try:
        return refresh_backup(
            backup=backup,
            db=db,
        )

    except BackupImportConflictError as error:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "message": refresh_conflict_message(error),
                "conflicts": error.conflict_identities,
            },
        ) from error


@router.post(
    "/import/restore",
    response_model=BackupRestoreResult,
    summary="Replace all WeekFlow data with a confirmed JSON backup",
)
def restore_complete_backup(
    request: BackupRestoreRequest,
    db: Session = Depends(get_db),
) -> BackupRestoreResult:
    """Replace portable data only; authentication and server settings remain."""
    try:
        return restore_backup(backup=request.backup, db=db)
    except BackupImportConflictError as error:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "message": refresh_conflict_message(error).replace(
                    "backup refresh", "backup restore", 1
                ),
                "conflicts": error.conflict_identities,
            },
        ) from error
    except SQLAlchemyError as error:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="The database could not complete the replacement restore. Check the server before retrying.",
        ) from error
