import logging
import time
from uuid import uuid4

from sqlalchemy import text

from backend.database.config import engine
from backend.notifications.email_sender import send_saved_jobs_email
from backend.notifications.saved_jobs import INTERVALS, ensure_tables, list_jobs

logger = logging.getLogger(__name__)


def send_due_reminders():
    ensure_tables()
    now = int(time.time())
    with engine.connect() as conn:
        due = conn.execute(text("""
            SELECT r.user_id, r.frequency, r.next_at, u.email
            FROM saved_job_reminders r
            JOIN users u ON u.user_id = r.user_id
            WHERE r.next_at <= :now AND r.claim_until <= :now
        """), {"now": now}).all()

    failures = 0
    for reminder in due:
        claim = {
            "user_id": reminder.user_id,
            "scheduled": reminder.next_at,
            "frequency": reminder.frequency,
            "token": str(uuid4()),
            "now": now,
            "lease": int(time.time()) + 300,
        }
        with engine.begin() as conn:
            claimed = conn.execute(text("""
                UPDATE saved_job_reminders
                SET claim_token = :token, claim_until = :lease
                WHERE user_id = :user_id AND next_at = :scheduled
                AND frequency = :frequency AND claim_until <= :now
            """), claim).rowcount
        if not claimed:
            continue

        try:
            jobs = list_jobs(reminder.user_id)
            with engine.connect() as conn:
                active = conn.execute(text("""
                    SELECT 1 FROM saved_job_reminders
                    WHERE user_id = :user_id AND claim_token = :token
                """), claim).first()
            if not active:
                continue
            if jobs:
                send_saved_jobs_email(reminder.email, jobs)
            interval = INTERVALS[reminder.frequency]
            periods = (int(time.time()) - reminder.next_at) // interval + 1
            next_at = reminder.next_at + periods * interval
        except Exception:
            logger.exception("Saved jobs reminder failed for user %s", reminder.user_id)
            failures += 1
            next_at = reminder.next_at

        with engine.begin() as conn:
            conn.execute(text("""
                UPDATE saved_job_reminders
                SET next_at = :next_at, claim_token = NULL, claim_until = 0
                WHERE user_id = :user_id AND claim_token = :token
            """), {**claim, "next_at": next_at})
    if failures:
        raise RuntimeError(f"{failures} saved jobs reminders failed and will be retried.")


if __name__ == "__main__":
    send_due_reminders()
