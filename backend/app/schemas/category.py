import uuid

from pydantic import BaseModel


class CategoryRead(BaseModel):
    id: uuid.UUID
    name: str
    type: str
    parent_id: uuid.UUID | None = None
