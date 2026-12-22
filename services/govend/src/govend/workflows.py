import asyncio
from datetime import timedelta

from temporalio import workflow
from temporalio.common import RetryPolicy
from temporalio.exceptions import ActivityError

with workflow.unsafe.imports_passed_through():
    from .activities import record_failure, update_source

TASK_QUEUE = "cr-gov"


@workflow.defn
class UpdateData:
    """Updates every source in parallel. One failing source does not affect the others."""

    @workflow.run
    async def run(self, sources: list[str]) -> dict[str, str | None]:
        """Returns the error of each source, or None when it worked."""
        return dict(zip(sources, await asyncio.gather(*map(self._update, sources)), strict=True))

    async def _update(self, source: str) -> str | None:
        try:
            await workflow.execute_activity(
                update_source,
                source,
                start_to_close_timeout=timedelta(minutes=8),
                retry_policy=RetryPolicy(maximum_attempts=3, initial_interval=timedelta(seconds=10)),
            )
            return None
        except ActivityError as e:
            error = str(e.cause or e)
            await workflow.execute_activity(
                record_failure,
                args=[source, error],
                start_to_close_timeout=timedelta(seconds=30),
                retry_policy=RetryPolicy(maximum_attempts=5),
            )
            return error
