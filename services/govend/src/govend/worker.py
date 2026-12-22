"""Updates the data and exits: `python -m govend.worker [source…]`. Starts its own temporary Temporal server."""

import asyncio
import logging
import sys
import uuid
from concurrent.futures import ThreadPoolExecutor

from temporalio.client import Client
from temporalio.testing import WorkflowEnvironment
from temporalio.worker import Worker

from .activities import UPDATES, record_failure, update_source
from .workflows import TASK_QUEUE, UpdateData

log = logging.getLogger(__name__)


def build(client: Client) -> Worker:
    return Worker(
        client,
        task_queue=TASK_QUEUE,
        workflows=[UpdateData],
        activities=[update_source, record_failure],
        activity_executor=ThreadPoolExecutor(len(UPDATES)),
    )


async def update(client: Client, sources: list[str]) -> dict[str, str | None]:
    return await client.execute_workflow(
        UpdateData.run, sources, id=f"update-data-{uuid.uuid4()}", task_queue=TASK_QUEUE
    )


async def main(sources: list[str]) -> int:
    """Returns the exit code: 0 when every source worked."""
    if unknown := set(sources) - UPDATES.keys():
        log.error("Unknown source: %s. Available: %s", ", ".join(unknown), ", ".join(UPDATES))
        return 2
    async with await WorkflowEnvironment.start_local() as env, build(env.client):
        results = await update(env.client, sources or list(UPDATES))
    for source, error in results.items():
        if error:
            log.error("%s failed: %s", source, error)
        else:
            log.info("%s updated", source)
    return 1 if any(results.values()) else 0


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    logging.getLogger("httpx").setLevel(logging.WARNING)
    sys.exit(asyncio.run(main(sys.argv[1:])))
