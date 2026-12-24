import os
import urllib.parse
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import create_engine, text

load_dotenv()

# Support both TIDB_CONNECTION_STRING and separate env vars
conn_string = os.getenv("TIDB_CONNECTION_STRING")
if conn_string:
    parsed = urllib.parse.urlparse(conn_string)
    user = parsed.username or os.getenv("TIDB_USER")
    password = parsed.password or os.getenv("TIDB_PASSWORD")
    host = parsed.hostname or os.getenv("TIDB_HOST")
    port = parsed.port or int(os.getenv("TIDB_PORT", 4000))
    database = parsed.path.lstrip("/") or os.getenv("TIDB_DATABASE", "roleradar")
else:
    user = os.getenv("TIDB_USER")
    password = os.getenv("TIDB_PASSWORD")
    host = os.getenv("TIDB_HOST")
    port = int(os.getenv("TIDB_PORT", 4000)) if os.getenv("TIDB_PORT") else 4000
    database = os.getenv("TIDB_DATABASE", "roleradar")

import os
import urllib.parse
from pathlib import Path
import json
import math
from datetime import datetime, timezone

from dotenv import load_dotenv
from sqlalchemy import create_engine, text, event

load_dotenv()

# Support both TIDB_CONNECTION_STRING and separate env vars
conn_string = os.getenv("TIDB_CONNECTION_STRING")
if conn_string:
    parsed = urllib.parse.urlparse(conn_string)
    user = parsed.username or os.getenv("TIDB_USER")
    password = parsed.password or os.getenv("TIDB_PASSWORD")
    host = parsed.hostname or os.getenv("TIDB_HOST")
    port = parsed.port or int(os.getenv("TIDB_PORT", 4000))
    database = parsed.path.lstrip("/") or os.getenv("TIDB_DATABASE", "roleradar")
else:
    user = os.getenv("TIDB_USER")
    password = os.getenv("TIDB_PASSWORD")
    host = os.getenv("TIDB_HOST")
    port = int(os.getenv("TIDB_PORT", 4000)) if os.getenv("TIDB_PORT") else 4000
    database = os.getenv("TIDB_DATABASE", "roleradar")

# Check if SQLite fallback is explicitly requested or if TiDB credentials are placeholder
use_sqlite = os.getenv("USE_SQLITE", "").lower() in ("true", "1", "yes")
if not use_sqlite and (not password or "<PASSWORD>" in str(password) or not host):
    print("[Info] TiDB credentials missing or placeholder. Using local SQLite database (roleradar.db)...")
    use_sqlite = True


def cosine_distance(vec1, vec2):
    try:
        v1 = json.loads(vec1) if isinstance(vec1, str) else vec1
        v2 = json.loads(vec2) if isinstance(vec2, str) else vec2
        if not v1 or not v2:
            return 1.0
        dot = sum(a * b for a, b in zip(v1, v2))
        norm1 = math.sqrt(sum(a * a for a in v1))
        norm2 = math.sqrt(sum(b * b for b in v2))
        if norm1 == 0 or norm2 == 0:
            return 1.0
        return 1.0 - (dot / (norm1 * norm2))
    except Exception:
        return 1.0


if use_sqlite:
    sqlite_path = Path(__file__).resolve().parent.parent / "roleradar.db"
    engine = create_engine(
        f"sqlite:///{sqlite_path}",
        connect_args={"check_same_thread": False},
        pool_pre_ping=True,
    )

    @event.listens_for(engine, "connect")
    def set_sqlite_functions(dbapi_connection, connection_record):
        dbapi_connection.create_function(
            "NOW", 0, lambda: datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")
        )
        dbapi_connection.create_function(
            "CURDATE", 0, lambda: datetime.now(timezone.utc).strftime("%Y-%m-%d")
        )
        dbapi_connection.create_function(
            "DATE", 1, lambda val: str(val)[:10] if val else None
        )
        dbapi_connection.create_function(
            "VEC_COSINE_DISTANCE", 2, cosine_distance
        )

    # Initialize SQLite tables
    with engine.begin() as conn:
        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS users (
                user_id TEXT PRIMARY KEY,
                email TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                email_notifications INTEGER DEFAULT 1,
                preferences TEXT DEFAULT '{}',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        """))
        try:
            conn.execute(text("ALTER TABLE users ADD COLUMN preferences TEXT DEFAULT '{}';"))
        except Exception:
            pass
        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS resumes (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                name TEXT,
                resume_data TEXT,
                search_queries TEXT,
                embedding_text TEXT,
                embedding TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        """))
        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS jobs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                job_id TEXT,
                title TEXT,
                company TEXT,
                job_text TEXT,
                parsed BOOLEAN DEFAULT 0,
                embedding_text TEXT,
                embedding TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        """))
        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS recommendations (
                recommendation_id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id TEXT NOT NULL,
                job_id TEXT NOT NULL,
                score REAL,
                match_details TEXT,
                tailored_resume TEXT,
                recommended_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        """))
        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS pipeline_runs (
                run_id INTEGER PRIMARY KEY AUTOINCREMENT,
                started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                finished_at TIMESTAMP,
                jobs_fetched INTEGER DEFAULT 0,
                jobs_parsed INTEGER DEFAULT 0,
                users_processed INTEGER DEFAULT 0,
                recommendations_created INTEGER DEFAULT 0,
                emails_sent INTEGER DEFAULT 0
            );
        """))
        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS activity_log (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id TEXT NOT NULL,
                event_type TEXT NOT NULL,
                detail TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        """))
        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS api_usage (
                provider TEXT NOT NULL,
                usage_date DATE NOT NULL,
                requests_used INTEGER DEFAULT 0,
                tokens_used INTEGER DEFAULT 0,
                PRIMARY KEY (provider, usage_date)
            );
        """))
    print("[Success] Connected to local SQLite database and initialized tables.")

else:
    # Locate SSL CA cert if not explicitly configured
    ca_cert = os.getenv("TIDB_CA")
    if not ca_cert:
        candidate_paths = [
            Path(__file__).resolve().parent.parent / "certs" / "isrgrootx1.pem",
            Path("backend/certs/isrgrootx1.pem"),
            Path("certs/isrgrootx1.pem"),
        ]
        for p in candidate_paths:
            if p.exists():
                ca_cert = str(p)
                break

    connect_args = {
        "ssl_verify_cert": True,
        "ssl_verify_identity": True,
    }
    if ca_cert:
        connect_args["ssl_ca"] = ca_cert

    engine = create_engine(
        f"mysql+pymysql://{user}:{password}@{host}:{port}/{database}",
        connect_args=connect_args,
        pool_pre_ping=True,
    )

    try:
        with engine.connect() as conn:
            result = conn.execute(text("SELECT NOW();"))
            print("Connected to TiDB:", result.fetchone())
    except Exception as e:
        print(f"[Warning] Could not connect to TiDB database: {e}")

