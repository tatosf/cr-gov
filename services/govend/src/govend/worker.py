"""Temporal worker. Two ways to run it:

python -m govend.worker                  stays running against TEMPORAL_ADDRESS
python -m govend.worker once [source…]   updates the data and exits

Without TEMPORAL_ADDRESS, `once` starts a temporary Temporal server, so a scheduled CI job needs no hosting.
With it, `once` asks the permanent worker to do the update and waits.
"""

import asyncio
import os
import sys
import uuid
from concurrent.futures import ThreadPoolExecutor

from temporalio.client import Client
from temporalio.testing import WorkflowEnvironment
from temporalio.worker import Worker

from .activities import UPDATES, record_failure, update_source
from .workflows import TASK_QUEUE, UpdateData


def build(client: Client) -> Worker:
    return Worker(
        client,
        task_queue=TASK_QUEUE,
        workflows=[UpdateData],
        activities=[update_source, record_failure],
        activity_executor=ThreadPoolExecutor(len(UPDATES)),
    )


async def connect(address: str) -> Client:
    return await Client.connect(
        address,
        namespace=os.environ.get("TEMPORAL_NAMESPACE") or "default",
        api_key=os.environ.get("TEMPORAL_API_KEY") or None,
    )


async def update(client: Client, sources: list[str]) -> dict[str, str | None]:
    return await client.execute_workflow(
        UpdateData.run, sources, id=f"update-data-{uuid.uuid4()}", task_queue=TASK_QUEUE
    )


async def once(sources: list[str]) -> int:
    if unknown := set(sources) - UPDATES.keys():
        print(f"Unknown source: {', '.join(unknown)}. Available: {', '.join(UPDATES)}")
        return 2
    sources = sources or list(UPDATES)
    if address := os.environ.get("TEMPORAL_ADDRESS"):
        results = await update(await connect(address), sources)
    else:
        async with await WorkflowEnvironment.start_local() as env, build(env.client):
            results = await update(env.client, sources)
    for source, error in results.items():
        print(f"✗ {source}: {error}" if error else f"✓ {source}")
    return 1 if any(results.values()) else 0


async def forever() -> None:
    address = os.environ.get("TEMPORAL_ADDRESS")
    if not address:
        sys.exit("Set TEMPORAL_ADDRESS, or use `python -m govend.worker once`")
    print(f"Worker listening on {address}, queue {TASK_QUEUE}")
    await build(await connect(address)).run()


if __name__ == "__main__":
    match sys.argv[1:]:
        case ["once", *names]:
            sys.exit(asyncio.run(once(names)))
        case []:
            asyncio.run(forever())
        case _:
            sys.exit(__doc__)
