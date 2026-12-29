"""Explicit replacement restore of all portable WeekFlow data."""

from sqlalchemy import delete, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.schemas import BackupRestoreResult, WeekFlowBackupImportRequest
from app.services.backup_import import (
    IMPORT_ORDER,
    MODELS,
    BackupImportConflictError,
    import_backup,
)


def restore_backup(
    backup: WeekFlowBackupImportRequest,
    db: Session,
) -> BackupRestoreResult:
    """Replace only backup-owned tables, preserving accounts and configuration.

    Use the same locks and validated relationship mapping as normal imports.
    Delete children before parents and insert parents before children. All
    deletes and inserts share one transaction; a failure restores the old data.
    No TRUNCATE CASCADE, schema changes, or authentication-table writes.
    """
    try:
        table_names = ", ".join(
            f'"{MODELS[name].__tablename__}"' for name in sorted(MODELS)
        )
        db.execute(text(f"LOCK TABLE {table_names} IN SHARE ROW EXCLUSIVE MODE"))

        replaced_count = 0
        for name in reversed(IMPORT_ORDER):
            result = db.execute(delete(MODELS[name]))
            replaced_count += result.rowcount

        imported = import_backup(backup, db, commit=False)
        summary = imported.model_dump()
        summary["database_changed"] = bool(replaced_count or imported.created_count)
        result = BackupRestoreResult(**summary, replaced_count=replaced_count)
        db.commit()
        return result

    except IntegrityError as error:
        db.rollback()
        raise BackupImportConflictError({
            "database": ["Replacement would violate a database constraint. No changes were saved."]
        }) from error
    except Exception:
        db.rollback()
        raise
