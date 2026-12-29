"""Pydantic schemas for the WeekFlow API."""

from app.schemas.backup_core import (
    BackupBrainDumpItem,
    BackupGoalItem,
    BackupGoalMilestoneItem,
    BackupPlanningCycleItem,
    BackupRecurringExceptionItem,
    BackupRecurringRuleItem,
    BackupTaskTemplateItem,
)
from app.schemas.backup_history import (
    BackupCycleGoalOutcomeItem,
    BackupCycleReviewItem,
    BackupWeeklyCommitmentItem,
    BackupWeeklyReviewItem,
    BackupWeeklyTaskDecisionItem,
)
from app.schemas.backup_import import (
    BackupImportCounts,
    BackupImportPreviewResult,
    BackupImportResult,
    WeekFlowBackupData,
    WeekFlowBackupImportRequest,
    WeekFlowBackupMetadata,
    BackupRefreshResult,
    BackupRestoreRequest,
    BackupRestoreResult,
)
from app.schemas.planning_cycle import (
    PlanningCycleCreate,
    PlanningCycleRead,
    PlanningCycleUpdate,
)
from app.schemas.goal import (
    GoalComplete,
    GoalCreate,
    GoalRead,
    GoalUpdate,
)
from app.schemas.goal_milestone import (
    GoalMilestoneCreate,
    GoalMilestoneRead,
    GoalMilestoneUpdate,
)
from app.schemas.recurrence_generation import (
    RecurrenceGenerationRead,
    RecurrenceGenerationRequest,
)
from app.schemas.recurring_exception import (
    RecurringExceptionCreate,
    RecurringExceptionRead,
)
from app.schemas.recurring_rule import (
    RecurringRuleCreate,
    RecurringRuleRead,
    RecurringRuleUpdate,
)
from app.schemas.task import TaskCreate, TaskRead, TaskUpdate
from app.schemas.task_import import (
    TaskImportItem,
    TaskImportMapping,
    TaskImportPreviewResult,
    TaskImportRequest,
    TaskImportResult,
)
from app.schemas.weekly_commitment import (
    WeeklyCommitmentCreate,
    WeeklyCommitmentRead,
    WeeklyCommitmentUpdate,
)

from app.schemas.weekly_review import (
    WeeklyReviewCreate,
    WeeklyReviewRead,
    WeeklyReviewSnapshot,
    WeeklyReviewUpdate,
)

from app.schemas.weekly_task_decision import (
    WeeklyTaskDecisionCreate,
    WeeklyTaskDecisionRead,
)

from app.schemas.cycle_goal_outcome import (
    CycleGoalOutcomeInput,
    CycleGoalOutcomeRead,
)
from app.schemas.cycle_review import (
    CycleReviewSnapshot,
    CycleReviewReflection,
    NextCyclePlan,
    CycleReviewDraftSave,
    CycleReviewRead,
    CycleReviewDetail,
    CycleReviewFinalizeResult,
)

from app.schemas.brain_dump import (
    BrainDumpCreate,
    BrainDumpUpdate,
    BrainDumpRead,
)

from app.schemas.task_template import (
    TaskTemplateCreate,
    TaskTemplateUpdate,
    TaskTemplateRead,
)

from app.schemas.recurring_task_workflow import (
    TaskConvertToRecurringRequest,
    RecurringEditFromOccurrenceRequest,
    RecurringTaskWorkflowRead,
)

__all__ = [
    "BackupImportCounts",
    "BackupImportPreviewResult",
    "BackupImportResult",
    "BackupBrainDumpItem",
    "BackupCycleGoalOutcomeItem",
    "BackupCycleReviewItem",
    "BackupGoalItem",
    "BackupGoalMilestoneItem",
    "BackupPlanningCycleItem",
    "BackupRecurringExceptionItem",
    "BackupRefreshResult",
    "BackupRestoreRequest",
    "BackupRestoreResult",
    "BackupRecurringRuleItem",
    "BackupTaskTemplateItem",
    "BackupWeeklyCommitmentItem",
    "BackupWeeklyReviewItem",
    "BackupWeeklyTaskDecisionItem",
    "BrainDumpCreate",
    "BrainDumpUpdate",
    "BrainDumpRead",
    "CycleGoalOutcomeInput",
    "CycleGoalOutcomeRead",
    "CycleReviewSnapshot",
    "CycleReviewReflection",
    "NextCyclePlan",
    "CycleReviewDraftSave",
    "CycleReviewRead",
    "CycleReviewDetail",
    "CycleReviewFinalizeResult",
    "GoalComplete",
    "GoalCreate",
    "GoalMilestoneCreate",
    "GoalMilestoneRead",
    "GoalMilestoneUpdate",
    "GoalRead",
    "GoalUpdate",
    "PlanningCycleCreate",
    "PlanningCycleRead",
    "PlanningCycleUpdate",
    "RecurrenceGenerationRead",
    "RecurrenceGenerationRequest",
    "RecurringExceptionCreate",
    "RecurringExceptionRead",
    "RecurringRuleCreate",
    "RecurringRuleRead",
    "RecurringRuleUpdate",
    "RecurringEditFromOccurrenceRequest",
    "RecurringTaskWorkflowRead",
    "TaskConvertToRecurringRequest",
    "TaskCreate",
    "TaskImportItem",
    "TaskImportMapping",
    "TaskImportPreviewResult",
    "TaskImportRequest",
    "TaskImportResult",
    "TaskTemplateCreate",
    "TaskTemplateUpdate",
    "TaskTemplateRead",
    "TaskRead",
    "TaskUpdate",
    "WeekFlowBackupData",
    "WeekFlowBackupImportRequest",
    "WeekFlowBackupMetadata",
    "WeeklyCommitmentCreate",
    "WeeklyCommitmentRead",
    "WeeklyCommitmentUpdate",
    "WeeklyReviewCreate",
    "WeeklyReviewRead",
    "WeeklyReviewSnapshot",
    "WeeklyReviewUpdate",
    "WeeklyTaskDecisionCreate",
    "WeeklyTaskDecisionRead",
]
