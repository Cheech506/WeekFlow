"""Replacement restore regression tests (portable records only)."""
from copy import deepcopy
from unittest.mock import MagicMock

import pytest
from sqlalchemy import select

from app.models import PlanningCycle
from app.schemas import BackupImportCounts, BackupImportResult, WeekFlowBackupImportRequest
from app.services.backup_import import IMPORT_ORDER, MODELS, BackupImportConflictError
from app.services.backup_restore import restore_backup
from test_backup_import_schemas import make_valid_backup
from test_backup_refresh_api import (
    IMPORT_URL, REFRESH_URL, identities, refresh_client,
)

RESTORE_URL = "/api/v1/backups/import/restore"


def with_active_cycle(backup, identity):
    # Portable goal dates are exported at noon UTC to retain calendar dates.
    for goal in backup["data"]["goals"]:
        goal["startDate"] = goal["startDate"].replace("T00:00:00", "T12:00:00")
        goal["endDate"] = goal["endDate"].replace("T00:00:00", "T12:00:00")
    cycle = deepcopy(backup["data"]["planningCycles"][0])
    cycle.update(
        id=identity, active=True, completedAt=None,
        name=f"Active cycle {identity}", startDate="2026-12-14",
        endDate="2027-03-07",
    )
    backup["data"]["planningCycles"].append(cycle)
    return backup


def test_restore_service_deletes_in_reverse_dependency_order_and_commits_once(monkeypatch):
    backup = WeekFlowBackupImportRequest.model_validate(make_valid_backup())
    db = MagicMock()
    db.execute.return_value.rowcount = 2
    counts = BackupImportCounts(**{name: 1 for name in MODELS})
    imported = BackupImportResult(
        format=backup.format, version=backup.version, exported_at=backup.exported_at,
        app_version=backup.metadata.app_version, data_model_version=1,
        total_records=13, created_count=13, already_imported_count=0,
        created_counts=counts, already_imported_counts=BackupImportCounts(**{name: 0 for name in MODELS}),
        database_changed=True,
    )
    importer = MagicMock(return_value=imported)
    monkeypatch.setattr("app.services.backup_restore.import_backup", importer)
    result = restore_backup(backup, db)
    delete_statements = [call.args[0] for call in db.execute.call_args_list[1:]]
    assert [statement.table.name for statement in delete_statements] == [
        MODELS[name].__tablename__ for name in reversed(IMPORT_ORDER)
    ]
    importer.assert_called_once_with(backup, db, commit=False)
    assert result.restore_completed and result.replaced_count == 26
    db.commit.assert_called_once()
    db.rollback.assert_not_called()


def test_restore_service_rolls_back_when_import_fails(monkeypatch):
    backup = WeekFlowBackupImportRequest.model_validate(make_valid_backup())
    db = MagicMock()
    db.execute.return_value.rowcount = 1
    monkeypatch.setattr(
        "app.services.backup_restore.import_backup",
        MagicMock(side_effect=BackupImportConflictError({"database": ["test error"]})),
    )
    with pytest.raises(BackupImportConflictError):
        restore_backup(backup, db)
    db.rollback.assert_called_once()
    db.commit.assert_not_called()


def test_restore_replaces_conflicting_active_cycle_and_preserves_backup_links(refresh_client):
    client, session = refresh_client
    local = with_active_cycle(make_valid_backup(), 90001)
    incoming = with_active_cycle(make_valid_backup(), 90002)
    # Distinct cycle-review IDs for the same cycle reproduce the next real conflict.
    incoming["data"]["cycleReviews"][0]["id"] += 100
    incoming["data"]["cycleGoalOutcomes"][0]["cycleReviewId"] = incoming["data"]["cycleReviews"][0]["id"]
    assert client.post(IMPORT_URL, json=local).status_code == 200
    assert client.post(REFRESH_URL, json=incoming).status_code == 409
    response = client.post(RESTORE_URL, json={"backup": incoming, "confirmation": "REPLACE"})
    assert response.status_code == 200, response.text
    assert response.json()["restore_completed"] is True
    assert response.json()["replaced_count"] == 14
    assert response.json()["created_count"] == 14
    active = session.scalars(select(PlanningCycle).where(PlanningCycle.active.is_(True))).one()
    assert active.source_planning_cycle_id == 90002
    exported = client.post("/api/v1/backups/export")
    assert exported.status_code == 200, exported.text
    actual = WeekFlowBackupImportRequest.model_validate(exported.json())
    expected = WeekFlowBackupImportRequest.model_validate(incoming)
    assert actual.data == expected.data


def test_restore_requires_explicit_confirmation_and_rolls_back_old_records(refresh_client, monkeypatch):
    client, session = refresh_client
    local = with_active_cycle(make_valid_backup(), 90001)
    incoming = with_active_cycle(make_valid_backup(), 90002)
    assert client.post(IMPORT_URL, json=local).status_code == 200
    before = identities(session)
    assert client.post(RESTORE_URL, json={"backup": incoming}).status_code == 422
    assert identities(session) == before
    monkeypatch.setattr(
        "app.services.backup_restore.import_backup",
        MagicMock(side_effect=BackupImportConflictError({"database": ["injected failure"]})),
    )
    response = client.post(RESTORE_URL, json={"backup": incoming, "confirmation": "REPLACE"})
    assert response.status_code == 409, response.text
    assert identities(session) == before
    active = session.scalars(select(PlanningCycle).where(PlanningCycle.active.is_(True))).one()
    assert active.source_planning_cycle_id == 90001
