from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from typing import Optional
from uuid import uuid4

from bson import ObjectId
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from .db import close_db, get_db
from .models import (
    FocusSessionCreate,
    FocusSessionOut,
    NoteCreate,
    NoteOut,
    NoteUpdate,
    PreferenceUpdate,
    utc_now,
)


def serialize_note(doc: dict) -> dict:
    return {
        "id": str(doc["_id"]),
        "title": doc.get("title", "Untitled Note"),
        "body": doc.get("body", ""),
        "folder": doc.get("folder", "Personal"),
        "tags": doc.get("tags", []),
        "priority": doc.get("priority", "medium"),
        "pinned": doc.get("pinned", False),
        "color": doc.get("color", "default"),
        "checklist": doc.get("checklist", []),
        "createdAt": doc.get("createdAt", utc_now()),
        "updatedAt": doc.get("updatedAt", utc_now()),
    }


def serialize_session(doc: dict) -> dict:
    return {
        "id": str(doc["_id"]),
        "noteId": doc.get("noteId"),
        "noteTitle": doc.get("noteTitle", "Study Session"),
        "durationMinutes": doc.get("durationMinutes", 25),
        "mode": doc.get("mode", "focus"),
        "completedAt": doc.get("completedAt", utc_now()),
    }


async def seed_initial_data() -> None:
    db = get_db()
    if await db.notes.count_documents({}) > 0:
        return

    now = utc_now()
    sample_notes = [
        {
            "title": "Study Plan — Finals Week",
            "body": "Keep phone on Do Not Disturb and run 25-minute focus blocks.",
            "folder": "Study",
            "tags": ["study", "exams"],
            "priority": "high",
            "pinned": True,
            "color": "default",
            "checklist": [
                {"id": str(uuid4()), "text": "Review Data Structures chapter 4", "done": True},
                {"id": str(uuid4()), "text": "Practice 5 SQL join problems", "done": False},
                {"id": str(uuid4()), "text": "Summarize Operating Systems notes", "done": False},
                {"id": str(uuid4()), "text": "Take a 10-minute walk break", "done": False},
            ],
            "createdAt": now - timedelta(hours=6),
            "updatedAt": now - timedelta(minutes=25),
        },
        {
            "title": "Daily Todo List",
            "body": "Small consistent steps beat cramming.",
            "folder": "Personal",
            "tags": ["daily", "routine"],
            "priority": "medium",
            "pinned": True,
            "color": "default",
            "checklist": [
                {"id": str(uuid4()), "text": "Morning hydration & stretch", "done": True},
                {"id": str(uuid4()), "text": "Finish React UI polish", "done": True},
                {"id": str(uuid4()), "text": "Push Docker setup to repo", "done": False},
                {"id": str(uuid4()), "text": "Read 20 pages before sleep", "done": False},
            ],
            "createdAt": now - timedelta(days=1),
            "updatedAt": now - timedelta(hours=1),
        },
        {
            "title": "Project Ideas",
            "body": "Weekend builds to sharpen Python, React, and Flutter skills.",
            "folder": "Work",
            "tags": ["ideas", "dev"],
            "priority": "low",
            "pinned": False,
            "color": "default",
            "checklist": [
                {"id": str(uuid4()), "text": "Add widgets for quick focus timer", "done": False},
                {"id": str(uuid4()), "text": "Cloud sync across mobile & web", "done": False},
                {"id": str(uuid4()), "text": "Voice note capture prototype", "done": False},
            ],
            "createdAt": now - timedelta(days=2),
            "updatedAt": now - timedelta(hours=5),
        },
    ]
    await db.notes.insert_many(sample_notes)


@asynccontextmanager
async def lifespan(_: FastAPI):
    try:
        db = get_db()
        await db.command("ping")
        await seed_initial_data()
    except Exception:
        # Allow API container to start cleanly even if MongoDB is still warming up.
        pass
    yield
    await close_db()


app = FastAPI(title="core-ly Python API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def parse_object_id(raw_id: str) -> ObjectId:
    if not ObjectId.is_valid(raw_id):
        raise HTTPException(status_code=400, detail="Invalid note ID format")
    return ObjectId(raw_id)


@app.get("/api/health")
async def health_check():
    db = get_db()
    mongo_status = "connected"
    try:
        await db.command("ping")
    except Exception:
        mongo_status = "disconnected"
    return {"status": "ok", "service": "backend-py", "mongodb": mongo_status}


@app.get("/api/notes", response_model=list[NoteOut])
async def list_notes(
    q: Optional[str] = Query(default=None, description="Search title, body, tags, or checklist items"),
    folder: Optional[str] = Query(default=None),
    pinned: Optional[bool] = Query(default=None),
    sort: str = Query(default="updated", pattern="^(updated|created|title)$"),
):
    db = get_db()
    query: dict = {}

    if folder and folder.lower() not in ("all", "all notes"):
        query["folder"] = folder

    if pinned is not None:
        query["pinned"] = pinned

    if q and q.strip():
        pattern = {"$regex": q.strip(), "$options": "i"}
        query["$or"] = [
            {"title": pattern},
            {"body": pattern},
            {"tags": pattern},
            {"folder": pattern},
            {"checklist.text": pattern},
        ]

    sort_field = "updatedAt"
    sort_dir = -1
    if sort == "created":
        sort_field = "createdAt"
    elif sort == "title":
        sort_field = "title"
        sort_dir = 1

    cursor = db.notes.find(query).sort([("pinned", -1), (sort_field, sort_dir)])
    docs = await cursor.to_list(length=500)
    return [serialize_note(d) for d in docs]


@app.get("/api/notes/{note_id}", response_model=NoteOut)
async def get_note(note_id: str):
    db = get_db()
    doc = await db.notes.find_one({"_id": parse_object_id(note_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Note not found")
    return serialize_note(doc)


@app.post("/api/notes", response_model=NoteOut, status_code=201)
async def create_note(payload: NoteCreate):
    db = get_db()
    now = utc_now()
    doc = payload.model_dump()
    doc["createdAt"] = now
    doc["updatedAt"] = now
    result = await db.notes.insert_one(doc)
    created = await db.notes.find_one({"_id": result.inserted_id})
    return serialize_note(created)


@app.put("/api/notes/{note_id}", response_model=NoteOut)
async def update_note(note_id: str, payload: NoteUpdate):
    db = get_db()
    oid = parse_object_id(note_id)
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        doc = await db.notes.find_one({"_id": oid})
        if not doc:
            raise HTTPException(status_code=404, detail="Note not found")
        return serialize_note(doc)

    updates["updatedAt"] = utc_now()
    result = await db.notes.find_one_and_update(
        {"_id": oid},
        {"$set": updates},
        return_document=True,
    )
    if not result:
        raise HTTPException(status_code=404, detail="Note not found")
    return serialize_note(result)


@app.delete("/api/notes/{note_id}")
async def delete_note(note_id: str):
    db = get_db()
    result = await db.notes.delete_one({"_id": parse_object_id(note_id)})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Note not found")
    return {"deleted": True, "id": note_id}


@app.get("/api/focus/sessions", response_model=list[FocusSessionOut])
async def list_focus_sessions(limit: int = Query(default=30, ge=1, le=200)):
    db = get_db()
    docs = await db.focus_sessions.find({}).sort("completedAt", -1).to_list(length=limit)
    return [serialize_session(d) for d in docs]


@app.post("/api/focus/sessions", response_model=FocusSessionOut, status_code=201)
async def log_focus_session(payload: FocusSessionCreate):
    db = get_db()
    doc = payload.model_dump()
    doc["completedAt"] = utc_now()
    result = await db.focus_sessions.insert_one(doc)
    created = await db.focus_sessions.find_one({"_id": result.inserted_id})
    return serialize_session(created)


@app.get("/api/stats")
async def get_stats():
    db = get_db()
    notes = await db.notes.find({}).to_list(length=1000)
    total_notes = len(notes)
    pinned_notes = sum(1 for n in notes if n.get("pinned"))
    total_tasks = 0
    done_tasks = 0
    for n in notes:
        items = n.get("checklist", [])
        total_tasks += len(items)
        done_tasks += sum(1 for i in items if i.get("done"))

    today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    sessions_today = await db.focus_sessions.find({"completedAt": {"$gte": today_start}}).to_list(length=200)
    focus_minutes_today = sum(
        s.get("durationMinutes", 0) for s in sessions_today if s.get("mode") in ("focus", "deep", "custom")
    )
    total_sessions = await db.focus_sessions.count_documents({})

    return {
        "totalNotes": total_notes,
        "pinnedNotes": pinned_notes,
        "totalTasks": total_tasks,
        "doneTasks": done_tasks,
        "focusMinutesToday": focus_minutes_today,
        "sessionsToday": len(sessions_today),
        "totalSessions": total_sessions,
    }


@app.get("/api/preferences")
async def get_preferences():
    db = get_db()
    doc = await db.preferences.find_one({"_id": "default"})
    if not doc:
        return {"theme": "light", "defaultFocusMinutes": 25, "soundEnabled": True}
    return {
        "theme": doc.get("theme", "light"),
        "defaultFocusMinutes": doc.get("defaultFocusMinutes", 25),
        "soundEnabled": doc.get("soundEnabled", True),
    }


@app.put("/api/preferences")
async def update_preferences(payload: PreferenceUpdate):
    db = get_db()
    data = payload.model_dump()
    await db.preferences.update_one({"_id": "default"}, {"$set": data}, upsert=True)
    return data
