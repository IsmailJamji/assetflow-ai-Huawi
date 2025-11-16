from pydantic import BaseModel
from typing import Optional
from datetime import datetime

class FileCreate(BaseModel):
    filename: str
    file_format: str
    file_type: str
    description: Optional[str] = None

class FileResponse(BaseModel):
    id: int
    user_id: int
    filename: str
    original_filename: str
    file_format: str
    file_type: str
    file_size: Optional[int] = None
    mime_type: Optional[str] = None
    description: Optional[str] = None
    processed_by_ai: str
    created_at: datetime
    
    class Config:
        from_attributes = True

class FileUploadResponse(BaseModel):
    file: FileResponse
    message: str
    extracted_data: Optional[dict] = None


