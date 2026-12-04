import json
import time
from functools import lru_cache
from typing import Literal

from sqlalchemy import text

from backend.database.config import engine

Frequency = Literal["daily", "weekly", "biweekly"]
INTERVALS = {"daily": 86400, "weekly": 7 * 86400, "biweekly": 14 * 86400}


@lru_cache(maxsize=1)
def ensure_tables():
    with engine.begin() as conn:
        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS saved_jobs (
                user_id VARCHAR(36) NOT NULL,
                job_id VARCHAR(255) NOT NULL,
                snapshot JSON NOT NULL,
                saved_at BIGINT NOT NULL,
                PRIMARY KEY (user_id, job_id)
            )
        """))
        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS saved_job_reminders (
                user_id VARCHAR(36) PRIMARY KEY,
                frequency VARCHAR(10) NOT NULL,
                next_at BIGINT,
                claim_token VARCHAR(36),
                claim_until BIGINT NOT NULL DEFAULT 0
            )
        """))


def list_jobs(user_id: str):
    ensure_tables()
    with engine.connect() as conn:
        rows = conn.execute(text("""
            SELECT snapshot FROM saved_jobs
            WHERE user_id = :user_id ORDER BY saved_at DESC, job_id
        """), {"user_id": user_id})
        return [
            json.loads(row.snapshot) if isinstance(row.snapshot, (str, bytes)) else row.snapshot
            for row in rows
        ]


def save_job(
    user_id: str, job_id: str, *, portal_listing: tuple[str, str] | None = None
) -> bool:
    from backend.recommender.recommendation_storage import get_recommendation_detail

    ensure_tables()
    key = {"user_id": user_id, "job_id": job_id}
    with engine.connect() as conn:
        if conn.execute(text("""
            SELECT 1 FROM saved_jobs WHERE user_id = :user_id AND job_id = :job_id
        """), key).first():
            return True

    if portal_listing is None:
        job = get_recommendation_detail(user_id, job_id)
    else:
        company, title = portal_listing
        with engine.connect() as conn:
            row = conn.execute(text("""
                SELECT job_id, company, title, job_text FROM jobs
                WHERE job_id = :job_id AND company = :company AND title = :title
                ORDER BY id DESC LIMIT 1
            """), {"job_id": job_id, "company": company, "title": title}).first()
        if row is None:
            return False
        details = row.job_text
        if isinstance(details, (str, bytes)):
            details = json.loads(details)
        details = details or {}
        job = {
            "job_id": row.job_id,
            "title": row.title,
            "company": row.company,
            "location": details.get("location"),
            "apply_url": details.get("apply_url"),
        }
    if job is None:
        return False

    fields = ("job_id", "title", "company", "location", "apply_url")
    snapshot = {field: job[field] for field in fields}
    statement = """
        INSERT INTO saved_jobs (user_id, job_id, snapshot, saved_at)
        VALUES (:user_id, :job_id, :snapshot, :saved_at)
    """
    if engine.dialect.name == "sqlite":
        statement += " ON CONFLICT (user_id, job_id) DO NOTHING"
    else:
        statement += " ON DUPLICATE KEY UPDATE saved_at = saved_at"
    with engine.begin() as conn:
        conn.execute(text(statement), {
            **key, "snapshot": json.dumps(snapshot), "saved_at": int(time.time()),
        })
    return True


def remove_job(user_id: str, job_id: str):
    ensure_tables()
    with engine.begin() as conn:
        conn.execute(text("""
            DELETE FROM saved_jobs WHERE user_id = :user_id AND job_id = :job_id
        """), {"user_id": user_id, "job_id": job_id})


def get_settings(user_id: str):
    ensure_tables()
    with engine.connect() as conn:
        row = conn.execute(text("""
            SELECT frequency, next_at FROM saved_job_reminders WHERE user_id = :user_id
        """), {"user_id": user_id}).first()
    return {
        "enabled": row is not None and row.next_at is not None,
        "frequency": row.frequency if row else "weekly",
    }


def set_settings(user_id: str, enabled: bool, frequency: Frequency):
    ensure_tables()
    statement = """
        INSERT INTO saved_job_reminders (user_id, frequency, next_at)
        VALUES (:user_id, :frequency, :next_at)
    """
    statement += (
        " ON CONFLICT (user_id) DO NOTHING"
        if engine.dialect.name == "sqlite" else " ON DUPLICATE KEY UPDATE user_id = user_id"
    )
    params = {
        "user_id": user_id,
        "frequency": frequency,
        "next_at": int(time.time()) + INTERVALS[frequency] if enabled else None,
        "enabled": enabled,
    }
    with engine.begin() as conn:
        conn.execute(text(statement), params)
        conn.execute(text("""
            UPDATE saved_job_reminders
            SET frequency = :frequency, next_at = :next_at, claim_token = NULL, claim_until = 0
            WHERE user_id = :user_id AND (
                frequency <> :frequency OR (next_at IS NOT NULL) <> :enabled
            )
        """), params)
    return {"enabled": enabled, "frequency": frequency}
