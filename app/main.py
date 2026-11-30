from __future__ import annotations

import json
import os
import sqlite3
import uuid
from contextlib import contextmanager
from collections.abc import Iterator
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator

ROOT = Path(__file__).resolve().parent.parent
STATIC_DIR = ROOT / "static"
DB_PATH = Path(os.getenv("BOLO_DB_PATH", ROOT / "data" / "bolo_once.sqlite3"))
DB_PATH.parent.mkdir(parents=True, exist_ok=True)

app = FastAPI(
    title="Bolo-Once API",
    description="A local-first demonstration workspace for Gujarati ASHA newborn home-visit documentation.",
    version="0.6.1",
)
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


class VisitRecord(BaseModel):
    beneficiary_id: str = Field(min_length=3, max_length=50)
    child_name: str = Field(min_length=1, max_length=100)
    mother_name: str = Field(min_length=1, max_length=100)
    visit_date: str = Field(min_length=8, max_length=20)
    visit_label: str = Field(min_length=2, max_length=80)
    transcript: str = Field(min_length=3, max_length=5000)
    child_age_reported: str = Field(default="", max_length=40)
    temperature_f: float | None = Field(default=None, ge=80, le=110)
    weight_g: int | None = Field(default=None, ge=300, le=10000)
    child_available: str = Field(default="not_recorded")
    exclusively_breastfed: str = Field(default="not_recorded")
    feeding_every_two_hours: str = Field(default="not_recorded")
    feeding_at_night: str = Field(default="not_recorded")
    urine_6_to_8_times: str = Field(default="not_recorded")
    weight_gain_reported: str = Field(default="not_recorded")
    danger_status: str = Field(default="not_assessed")
    danger_signs: list[str] = Field(default_factory=list)
    counselling: list[str] = Field(default_factory=list)
    referral_note: str = Field(default="")
    client_record_id: str | None = Field(default=None, min_length=3, max_length=80)
    worker_confirmed: bool
    language: str = Field(default="gu-IN")
    synthetic_demo_data: bool = True

    @field_validator("child_available", "exclusively_breastfed", "feeding_every_two_hours", "feeding_at_night", "urine_6_to_8_times", "weight_gain_reported")
    @classmethod
    def validate_answer(cls, value: str) -> str:
        allowed = {"yes", "no", "not_recorded"}
        if value not in allowed:
            raise ValueError("Use yes, no, or not_recorded")
        return value

    @field_validator("danger_status")
    @classmethod
    def validate_danger_status(cls, value: str) -> str:
        allowed = {"not_assessed", "none", "observed"}
        if value not in allowed:
            raise ValueError("Use not_assessed, none, or observed")
        return value

    @field_validator("danger_signs")
    @classmethod
    def limit_danger_signs(cls, value: list[str]) -> list[str]:
        if len(value) > 12:
            raise ValueError("Too many danger-sign entries")
        return value


class VisitResponse(BaseModel):
    id: str
    created_at: str
    sync_status: str
    worker_confirmed: bool
    requires_human_review: bool
    record: dict[str, Any]


@contextmanager
def get_connection() -> Iterator[sqlite3.Connection]:
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    try:
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def initialise_database() -> None:
    with get_connection() as connection:
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS visit_records (
                id TEXT PRIMARY KEY,
                created_at TEXT NOT NULL,
                sync_status TEXT NOT NULL,
                worker_confirmed INTEGER NOT NULL,
                requires_human_review INTEGER NOT NULL,
                record_json TEXT NOT NULL
            )
            """
        )
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS workspace_items (
                kind TEXT NOT NULL,
                id TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                data_json TEXT NOT NULL,
                PRIMARY KEY (kind, id)
            )
            """
        )
        connection.commit()


@app.on_event("startup")
def startup() -> None:
    initialise_database()


@app.get("/", include_in_schema=False)
def home() -> FileResponse:
    return FileResponse(STATIC_DIR / "index.html")


@app.get("/api/health")
def health() -> dict[str, str]:
    return {
        "status": "ok",
        "app": "Bolo-Once",
        "mode": "prototype",
        "version": "0.6.1",
        "speech": "browser-local Shruti Gujarati speech-to-text; first-use download required; manual transcript review required",
    }


@app.get("/api/visits")
def list_visits(limit: int = 20) -> list[dict[str, Any]]:
    limit = max(1, min(limit, 100))
    with get_connection() as connection:
        rows = connection.execute(
            "SELECT id, created_at, sync_status, worker_confirmed, requires_human_review, record_json "
            "FROM visit_records ORDER BY created_at DESC LIMIT ?",
            (limit,),
        ).fetchall()
    return [
        {
            "id": row["id"],
            "created_at": row["created_at"],
            "sync_status": row["sync_status"],
            "worker_confirmed": bool(row["worker_confirmed"]),
            "requires_human_review": bool(row["requires_human_review"]),
            "record": json.loads(row["record_json"]),
        }
        for row in rows
    ]


@app.post("/api/visits", response_model=VisitResponse, status_code=201)
def create_visit(payload: VisitRecord) -> VisitResponse:
    if not payload.worker_confirmed:
        raise HTTPException(status_code=400, detail="Worker confirmation is required before saving.")
    if payload.child_available == "not_recorded":
        raise HTTPException(status_code=400, detail="Child availability must be reviewed.")
    if payload.temperature_f is None:
        raise HTTPException(status_code=400, detail="Measured temperature must be reviewed before saving this demo record.")
    if payload.danger_status == "not_assessed":
        raise HTTPException(status_code=400, detail="Danger-sign assessment status must be explicitly reviewed.")
    if payload.danger_status == "observed" and not payload.danger_signs:
        raise HTTPException(status_code=400, detail="Select the danger sign(s) reported or observed.")
    if payload.danger_status == "none" and payload.danger_signs:
        raise HTTPException(status_code=400, detail="Clear selected signs or change the assessment status.")

    record = payload.model_dump()
    if payload.client_record_id:
        with get_connection() as connection:
            existing = connection.execute(
                "SELECT id, created_at, sync_status, worker_confirmed, requires_human_review, record_json "
                "FROM visit_records WHERE id = ?", (payload.client_record_id,),
            ).fetchone()
        if existing is not None:
            return VisitResponse(
                id=existing["id"], created_at=existing["created_at"], sync_status=existing["sync_status"],
                worker_confirmed=bool(existing["worker_confirmed"]),
                requires_human_review=bool(existing["requires_human_review"]),
                record=json.loads(existing["record_json"]),
            )
    # This flag only routes a reported observation for qualified-person review.
    # It does not diagnose, classify illness, or determine treatment.
    requires_human_review = record.get("danger_status") == "observed" or len(record.get("danger_signs", [])) > 0
    visit_id = payload.client_record_id or f"BOLO-{uuid.uuid4().hex[:8].upper()}"
    created_at = datetime.now(timezone.utc).isoformat()
    with get_connection() as connection:
        connection.execute(
            "INSERT INTO visit_records (id, created_at, sync_status, worker_confirmed, requires_human_review, record_json) "
            "VALUES (?, ?, ?, ?, ?, ?)",
            (
                visit_id,
                created_at,
                "saved_on_demo_server",
                1,
                1 if requires_human_review else 0,
                json.dumps(record, ensure_ascii=False),
            ),
        )
        connection.commit()

    return VisitResponse(
        id=visit_id,
        created_at=created_at,
        sync_status="saved_on_demo_server",
        worker_confirmed=True,
        requires_human_review=requires_human_review,
        record=record,
    )


@app.get("/api/visits/{visit_id}")
def get_visit(visit_id: str) -> dict[str, Any]:
    with get_connection() as connection:
        row = connection.execute(
            "SELECT id, created_at, sync_status, worker_confirmed, requires_human_review, record_json "
            "FROM visit_records WHERE id = ?",
            (visit_id,),
        ).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Visit record not found.")
    return {
        "id": row["id"],
        "created_at": row["created_at"],
        "sync_status": row["sync_status"],
        "worker_confirmed": bool(row["worker_confirmed"]),
        "requires_human_review": bool(row["requires_human_review"]),
        "record": json.loads(row["record_json"]),
    }


# Local-first workspace collections. These endpoints support the demo workspace only.
# There is deliberately no government-system integration or production authentication.
WORKSPACE_KINDS = {"households", "followups", "drafts", "reviews"}


def validate_workspace_kind(kind: str) -> str:
    if kind not in WORKSPACE_KINDS:
        raise HTTPException(status_code=404, detail="Unknown workspace collection.")
    return kind


@app.get("/api/workspace/{kind}")
def list_workspace_items(kind: str, limit: int = 500) -> list[dict[str, Any]]:
    validate_workspace_kind(kind)
    limit = max(1, min(limit, 1000))
    with get_connection() as connection:
        rows = connection.execute(
            "SELECT id, updated_at, data_json FROM workspace_items WHERE kind = ? ORDER BY updated_at DESC LIMIT ?",
            (kind, limit),
        ).fetchall()
    return [dict(json.loads(row["data_json"]), id=row["id"], updated_at=row["updated_at"]) for row in rows]


@app.post("/api/workspace/{kind}")
async def upsert_workspace_item(kind: str, request: Request) -> dict[str, Any]:
    validate_workspace_kind(kind)
    try:
        payload = await request.json()
    except Exception as exc:
        raise HTTPException(status_code=400, detail="A JSON object is required.") from exc
    if not isinstance(payload, dict):
        raise HTTPException(status_code=400, detail="A JSON object is required.")
    item_id = str(payload.get("id", "")).strip()
    if not item_id or len(item_id) > 120:
        raise HTTPException(status_code=422, detail="A valid item id is required.")
    encoded = json.dumps(payload, ensure_ascii=False)
    if len(encoded.encode("utf-8")) > 250_000:
        raise HTTPException(status_code=413, detail="Workspace item is too large.")
    updated_at = datetime.now(timezone.utc).isoformat()
    with get_connection() as connection:
        connection.execute(
            "INSERT INTO workspace_items (kind, id, updated_at, data_json) VALUES (?, ?, ?, ?) "
            "ON CONFLICT(kind, id) DO UPDATE SET updated_at = excluded.updated_at, data_json = excluded.data_json",
            (kind, item_id, updated_at, encoded),
        )
    return dict(payload, updated_at=updated_at)


@app.delete("/api/workspace/{kind}/{item_id}")
def delete_workspace_item(kind: str, item_id: str) -> dict[str, bool]:
    validate_workspace_kind(kind)
    with get_connection() as connection:
        cursor = connection.execute("DELETE FROM workspace_items WHERE kind = ? AND id = ?", (kind, item_id))
        deleted = cursor.rowcount > 0
    return {"deleted": deleted}
