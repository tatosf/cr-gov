import os
from typing import Any

import psycopg
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

LOCAL = "postgresql://postgres:postgres@127.0.0.1:54322/postgres"


# Prepared statements stay off (prepare_threshold=None): Supabase's transaction pooler does not support them.


def url() -> str:
    return os.environ.get("DATABASE_URL") or LOCAL


def connect() -> psycopg.Connection:
    return psycopg.connect(url(), prepare_threshold=None)


def pool() -> ConnectionPool[psycopg.Connection[dict[str, Any]]]:
    return ConnectionPool(
        url(),
        min_size=1,
        max_size=5,
        open=False,
        check=ConnectionPool.check_connection,
        kwargs={"prepare_threshold": None, "row_factory": dict_row, "autocommit": True},
    )
