import os

import psycopg
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

LOCAL = "postgresql://postgres:postgres@127.0.0.1:54322/postgres"
# Supabase's transaction pooler does not support prepared statements.
_OPTIONS = {"prepare_threshold": None}


def url() -> str:
    return os.environ.get("DATABASE_URL") or LOCAL


def connect() -> psycopg.Connection:
    return psycopg.connect(url(), **_OPTIONS)


def pool() -> ConnectionPool:
    return ConnectionPool(
        url(),
        min_size=1,
        max_size=5,
        open=False,
        check=ConnectionPool.check_connection,
        kwargs={**_OPTIONS, "row_factory": dict_row, "autocommit": True},
    )
