from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File as FastAPIFile
from sqlalchemy.orm import Session
from typing import List
import os
from datetime import datetime
from app.core.database import get_db
from app.core.middleware import get_current_user
from app.core.permissions import Module, Permission, check_permission
from app.models.user import User
from app.models.file import FileModel
from app.services.file_handler import file_handler
from app.services.deepseek import deepseek_service
from app.services.obs_service import obs_service
from app.schemas.file import FileResponse, FileUploadResponse
from app.core.config import settings

router = APIRouter()

@router.post("/upload", response_model=FileUploadResponse)
async def upload_file(
    file: UploadFile = FastAPIFile(...),
    description: str = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Upload file with AI processing"""
    # Check permission
    if not check_permission(current_user, Module.AI_ASSISTANT, Permission.CREATE):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    
    # Validate file format
    file_format = file.filename.split('.')[-1].lower()
    if not file_handler.is_supported_format(file.filename):
        raise HTTPException(status_code=400, detail=f"Unsupported file format: {file_format}")
    
    # Read file content
    content = await file.read()
    file_size = len(content)
    
    if file_size > settings.MAX_UPLOAD_SIZE:
        raise HTTPException(status_code=400, detail="File size exceeds limit")
    
    # Save file
    timestamp = datetime.utcnow().strftime("%Y%m%d_%H%M%S")
    safe_filename = f"{timestamp}_{file.filename}"
    # Pass content_type to save_file so it can be used for OBS upload
    file_path = await file_handler.save_file(content, safe_filename, current_user.id, content_type=file.content_type)
    
    # Get file type
    file_type = file_handler.get_file_type(file_format)
    
    # Create database record
    db_file = FileModel(
        user_id=current_user.id,
        filename=safe_filename,
        original_filename=file.filename,
        file_format=file_format,
        file_type=file_type,
        file_path=file_path,
        file_size=file_size,
        mime_type=file.content_type,
        description=description,
        processed_by_ai="processing"
    )
    
    db.add(db_file)
    db.commit()
    db.refresh(db_file)
    
    # Process with AI
    extracted_data = None
    try:
        # Extract file content
        file_content = await file_handler.extract_file_content(file_path, file_format)
        
        # Process with AI
        if file_content.get("text"):
            ai_result = await deepseek_service.extract_data_from_file(
                file_content["text"][:10000],  # Limit content
                file_format
            )
            extracted_data = ai_result
            db_file.ai_extracted_data = str(ai_result)
        
        db_file.processed_by_ai = "completed"
        db_file.metadata_json = str(file_content)
    except Exception as e:
        db_file.processed_by_ai = f"failed: {str(e)}"
    
    db.commit()
    db.refresh(db_file)
    
    return FileUploadResponse(
        file=FileResponse.from_orm(db_file),
        message="File uploaded and processed successfully",
        extracted_data=extracted_data
    )

@router.get("/", response_model=List[FileResponse])
async def list_files(
    skip: int = 0,
    limit: int = 100,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """List user's files"""
    files = db.query(FileModel).filter(FileModel.user_id == current_user.id).offset(skip).limit(limit).all()
    return files

@router.get("/{file_id}", response_model=FileResponse)
async def get_file(
    file_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get file details"""
    file = db.query(FileModel).filter(FileModel.id == file_id).first()
    if not file:
        raise HTTPException(status_code=404, detail="File not found")
    
    if file.user_id != current_user.id and not check_permission(current_user, Module.AI_ASSISTANT, Permission.VIEW):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    
    return file

@router.get("/{file_id}/url")
async def get_file_url(
    file_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get file URL (presigned URL for OBS files, direct URL for local files)"""
    file = db.query(FileModel).filter(FileModel.id == file_id).first()
    if not file:
        raise HTTPException(status_code=404, detail="File not found")
    
    if file.user_id != current_user.id and not check_permission(current_user, Module.AI_ASSISTANT, Permission.VIEW):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    
    # Check if file is in OBS
    if file.file_path.startswith("obs://"):
        # Extract object key
        parts = file.file_path.replace("obs://", "").split("/", 1)
        if len(parts) != 2:
            raise HTTPException(status_code=404, detail="Invalid OBS file path")
        
        object_key = parts[1]
        
        # Generate presigned URL for OBS file
        import logging
        logger = logging.getLogger(__name__)
        
        try:
            logger.info(f"Generating presigned URL for file_id={file_id}, object_key={object_key}, mime_type: {file.mime_type}")
            
            # Pass mime_type so images get correct content-type in presigned URL
            presigned_url = obs_service.generate_presigned_url(object_key, expires_in=3600, content_type=file.mime_type)
            
            if presigned_url:
                logger.info(f"Presigned URL generated successfully: {presigned_url[:100]}...")
                return {"url": presigned_url}
            else:
                logger.error(f"Failed to generate presigned URL for file_id={file_id}, object_key={object_key}")
                # Fallback: return download endpoint URL (will be handled by blob approach on frontend)
                base_url = os.getenv("API_BASE_URL", "http://localhost:8077")
                download_url = f"{base_url}/api/v1/files/{file_id}/download"
                logger.warning(f"Falling back to download URL: {download_url}")
                return {"url": download_url}
        except Exception as e:
            import traceback
            logger.error(f"Error generating presigned URL: {e}")
            logger.error(traceback.format_exc())
            # Fallback: return download endpoint URL
            base_url = os.getenv("API_BASE_URL", "http://localhost:8077")
            download_url = f"{base_url}/api/v1/files/{file_id}/download"
            return {"url": download_url}
    else:
        # For local files, return the download endpoint URL
        base_url = os.getenv("API_BASE_URL", "http://localhost:8077")
        download_url = f"{base_url}/api/v1/files/{file_id}/download"
        return {"url": download_url}

@router.get("/{file_id}/download")
async def download_file(
    file_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Download file"""
    from fastapi.responses import FileResponse as FastAPIFileResponse, RedirectResponse
    
    file = db.query(FileModel).filter(FileModel.id == file_id).first()
    if not file:
        raise HTTPException(status_code=404, detail="File not found")
    
    if file.user_id != current_user.id and not check_permission(current_user, Module.AI_ASSISTANT, Permission.VIEW):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    
    # Check if file is in OBS or local
    if file.file_path.startswith("obs://"):
        # For OBS files, try presigned URL first (especially for images)
        from fastapi.responses import StreamingResponse
        from io import BytesIO
        
        # Extract object key
        parts = file.file_path.replace("obs://", "").split("/", 1)
        if len(parts) != 2:
            raise HTTPException(status_code=404, detail="Invalid OBS file path")
        
        object_key = parts[1]
        
        # Log the object key being used (matches bucket path format: users/1/filename.png)
        import logging
        logger = logging.getLogger(__name__)
        logger.info(f"Downloading file from OBS - file_id={file_id}, object_key={object_key}, stored_path={file.file_path}")
        
        # For images, try presigned URL first (redirects to OBS)
        # But also allow authenticated blob fetch as fallback
        if file.mime_type and file.mime_type.startswith("image/"):
            logger.info(f"Generating presigned URL for image: {object_key}, mime_type: {file.mime_type}")
            # Pass the file's mime_type so browser displays image instead of downloading
            presigned_url = obs_service.generate_presigned_url(object_key, expires_in=3600, content_type=file.mime_type)
            if presigned_url:
                logger.info(f"Presigned URL generated successfully for {object_key}")
                # Redirect to presigned URL - browser will follow and load from OBS directly
                return RedirectResponse(url=presigned_url, status_code=307)
            else:
                logger.warning(f"Presigned URL generation failed for {object_key}, falling back to blob download")
            # If presigned URL fails, fall through to blob download (works with auth headers)
        
        # Download from OBS and return as streaming response
        # This works for both images (with auth headers) and other files
        logger.info(f"Downloading file content from OBS: {object_key}")
        file_content = obs_service.download_file(object_key)
        
        if not file_content:
            raise HTTPException(status_code=404, detail="File not found in OBS")
        
        # For images, use inline display; for others, use attachment download
        content_disposition = "inline" if (file.mime_type and file.mime_type.startswith("image/")) else f"attachment; filename={file.original_filename}"
        
        return StreamingResponse(
            BytesIO(file_content),
            media_type=file.mime_type,
            headers={"Content-Disposition": content_disposition}
        )
    else:
        # Local file
        if not os.path.exists(file.file_path):
            raise HTTPException(status_code=404, detail="File not found on disk")
        
        return FastAPIFileResponse(
            file.file_path,
            filename=file.original_filename,
            media_type=file.mime_type
        )

@router.delete("/{file_id}")
async def delete_file(
    file_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Delete file"""
    file = db.query(FileModel).filter(FileModel.id == file_id).first()
    if not file:
        raise HTTPException(status_code=404, detail="File not found")
    
    if file.user_id != current_user.id and not check_permission(current_user, Module.AI_ASSISTANT, Permission.DELETE):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    
    # Delete from disk
    file_handler.delete_file(file.file_path)
    
    db.delete(file)
    db.commit()
    
    return {"message": "File deleted successfully"}

