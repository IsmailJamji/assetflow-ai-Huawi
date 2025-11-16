from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text, BigInteger
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.core.database import Base

class FileModel(Base):
    __tablename__ = "files"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    filename = Column(String(255), nullable=False)
    original_filename = Column(String(255), nullable=False)
    file_format = Column(String(20), nullable=False)  # pdf, docx, xlsx, csv, png, jpg, json, xml, pptx
    file_type = Column(String(50), nullable=False)  # document, image, data, presentation
    file_path = Column(String(500), nullable=False)
    file_size = Column(BigInteger)  # bytes
    mime_type = Column(String(100))
    description = Column(Text)
    metadata_json = Column(Text)  # Extracted metadata
    processed_by_ai = Column(String(20), default="pending")  # pending, processing, completed, failed
    ai_extracted_data = Column(Text)  # JSON string of extracted data
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    
    owner = relationship("User", back_populates="files")

