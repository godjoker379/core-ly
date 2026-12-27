from datetime import datetime, timezone
from typing import Literal, Optional
from pydantic import BaseModel, Field


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class ChecklistItem(BaseModel):
    id: str
    text: str
    done: bool = False


class NoteBase(BaseModel):
    title: str = Field(default="Untitled Note", max_length=200)
    body: str = Field(default="")
    folder: str = Field(default="Personal", max_length=60)
    tags: list[str] = Field(default_factory=list)
    priority: Literal["low", "medium", "high"] = "medium"
    pinned: bool = False
    color: str = Field(default="default")
    checklist: list[ChecklistItem] = Field(default_factory=list)


class NoteCreate(NoteBase):
    pass


class NoteUpdate(BaseModel):
    title: Optional[str] = Field(default=None, max_length=200)
    body: Optional[str] = None
    folder: Optional[str] = Field(default=None, max_length=60)
    tags: Optional[list[str]] = None
    priority: Optional[Literal["low", "medium", "high"]] = None
    pinned: Optional[bool] = None
    color: Optional[str] = None
    checklist: Optional[list[ChecklistItem]] = None


class NoteOut(NoteBase):
    id: str
    createdAt: datetime
    updatedAt: datetime


class FocusSessionCreate(BaseModel):
    noteId: Optional[str] = None
    noteTitle: str = Field(default="Study Session", max_length=200)
    durationMinutes: int = Field(ge=1, le=240)
    mode: Literal["focus", "deep", "short_break", "long_break", "custom"] = "focus"


class FocusSessionOut(FocusSessionCreate):
    id: str
    completedAt: datetime


class PreferenceUpdate(BaseModel):
    theme: Literal["light", "dark", "sepia", "sage", "ocean"] = "light"
    defaultFocusMinutes: int = Field(default=25, ge=1, le=180)
    soundEnabled: bool = True
