import os
import aiofiles
import io
import logging
from typing import Optional, Dict, Any
from pathlib import Path
import json
import pandas as pd
from docx import Document
from PyPDF2 import PdfReader
from pptx import Presentation
from PIL import Image
import openpyxl
import tempfile

from app.core.config import settings
from app.services.obs_service import obs_service

logger = logging.getLogger(__name__)

class FileHandler:
    SUPPORTED_FORMATS = {
        "document": ["pdf", "docx", "txt"],
        "spreadsheet": ["xlsx", "xls", "csv"],
        "image": ["png", "jpg", "jpeg", "svg"],
        "data": ["json", "xml"],
        "presentation": ["pptx", "ppt"]
    }
    
    def __init__(self):
        self.upload_dir = Path(settings.UPLOAD_DIR)
        self.upload_dir.mkdir(parents=True, exist_ok=True)
    
    def get_file_type(self, file_format: str) -> str:
        """Determine file type from format"""
        for file_type, formats in self.SUPPORTED_FORMATS.items():
            if file_format.lower() in formats:
                return file_type
        return "other"
    
    def is_supported_format(self, filename: str) -> bool:
        """Check if file format is supported"""
        ext = filename.split('.')[-1].lower()
        for formats in self.SUPPORTED_FORMATS.values():
            if ext in formats:
                return True
        return False
    
    async def save_file(self, file_content: bytes, filename: str, user_id: int, content_type: Optional[str] = None) -> str:
        """
        Save uploaded file to OBS (if enabled) or local disk
        
        Args:
            file_content: File content as bytes
            filename: Safe filename (with timestamp)
            user_id: User ID
            content_type: Optional MIME type (e.g., 'image/png')
        
        Returns:
            str: OBS object key (if OBS enabled) or local file path
        """
        if obs_service.is_enabled():
            # Upload to OBS
            object_key = obs_service._get_object_key(user_id, filename)
            logger.info(f"Attempting to upload file to OBS: object_key={object_key}, size={len(file_content)} bytes, content_type={content_type}")
            
            if obs_service.upload_file(file_content, object_key, content_type=content_type):
                # Store OBS key in format: obs://bucket/object_key
                obs_path = f"obs://{settings.OBS_BUCKET_NAME}/{object_key}"
                logger.info(f"File successfully uploaded to OBS: {obs_path}")
                return obs_path
            else:
                # Fallback to local storage if OBS upload fails
                logger.error(f"OBS upload failed for {filename}, falling back to local storage")
        else:
            logger.info(f"OBS is not enabled, saving file locally: {filename}")
        
        # Local storage fallback or if OBS not enabled
        user_dir = self.upload_dir / str(user_id)
        user_dir.mkdir(parents=True, exist_ok=True)
        
        file_path = user_dir / filename
        async with aiofiles.open(file_path, 'wb') as f:
            await f.write(file_content)
        
        logger.info(f"File saved locally: {file_path}")
        return str(file_path)
    
    async def read_file(self, file_path: str) -> bytes:
        """
        Read file from OBS or local disk
        
        Args:
            file_path: OBS object key (obs://bucket/key) or local file path
            
        Returns:
            bytes: File content
        """
        # Check if it's an OBS path
        if file_path.startswith("obs://"):
            # Extract object key from obs://bucket/key format
            parts = file_path.replace("obs://", "").split("/", 1)
            if len(parts) == 2:
                object_key = parts[1]
                file_content = obs_service.download_file(object_key)
                if file_content:
                    return file_content
                else:
                    raise FileNotFoundError(f"File not found in OBS: {object_key}")
            else:
                raise ValueError(f"Invalid OBS path format: {file_path}")
        
        # Local file
        async with aiofiles.open(file_path, 'rb') as f:
            return await f.read()
    
    async def extract_text_from_pdf(self, file_path: str) -> str:
        """Extract text from PDF"""
        try:
            reader = PdfReader(file_path)
            text = ""
            for page in reader.pages:
                text += page.extract_text()
            return text
        except Exception as e:
            return f"Error extracting PDF: {str(e)}"
    
    async def extract_text_from_docx(self, file_path: str) -> str:
        """Extract text from DOCX"""
        try:
            doc = Document(file_path)
            text = "\n".join([paragraph.text for paragraph in doc.paragraphs])
            return text
        except Exception as e:
            return f"Error extracting DOCX: {str(e)}"
    
    async def extract_data_from_xlsx(self, file_path: str) -> Dict[str, Any]:
        """Extract data from Excel file"""
        try:
            df = pd.read_excel(file_path)
            return {
                "data": df.to_dict(orient="records"),
                "columns": df.columns.tolist(),
                "row_count": len(df)
            }
        except Exception as e:
            return {"error": str(e)}
    
    async def extract_data_from_csv(self, file_path: str) -> Dict[str, Any]:
        """Extract data from CSV"""
        try:
            df = pd.read_csv(file_path)
            return {
                "data": df.to_dict(orient="records"),
                "columns": df.columns.tolist(),
                "row_count": len(df)
            }
        except Exception as e:
            return {"error": str(e)}
    
    async def extract_data_from_json(self, file_path: str) -> Dict[str, Any]:
        """Extract data from JSON"""
        try:
            async with aiofiles.open(file_path, 'r', encoding='utf-8') as f:
                content = await f.read()
                return json.loads(content)
        except Exception as e:
            return {"error": str(e)}
    
    async def get_image_metadata(self, file_path: str) -> Dict[str, Any]:
        """Get image metadata"""
        try:
            img = Image.open(file_path)
            return {
                "width": img.width,
                "height": img.height,
                "format": img.format,
                "mode": img.mode
            }
        except Exception as e:
            return {"error": str(e)}
    
    async def extract_text_from_pptx(self, file_path: str) -> str:
        """Extract text from PowerPoint"""
        try:
            prs = Presentation(file_path)
            text = ""
            for slide in prs.slides:
                for shape in slide.shapes:
                    if hasattr(shape, "text"):
                        text += shape.text + "\n"
            return text
        except Exception as e:
            return f"Error extracting PPTX: {str(e)}"
    
    async def _get_temp_file_path(self, file_path: str, file_content: bytes) -> str:
        """Get temporary file path for content extraction (required for library functions)"""
        # For OBS files, we need to save to temp file for library functions
        if file_path.startswith("obs://"):
            # Create temporary file
            suffix = Path(file_path).suffix or '.tmp'
            temp_file = tempfile.NamedTemporaryFile(delete=False, suffix=suffix)
            temp_file.write(file_content)
            temp_file.close()
            return temp_file.name
        return file_path
    
    async def _cleanup_temp_file(self, temp_path: str):
        """Clean up temporary file if it was created"""
        if temp_path.startswith(tempfile.gettempdir()):
            try:
                os.unlink(temp_path)
            except Exception:
                pass
    
    async def extract_file_content(self, file_path: str, file_format: str) -> Dict[str, Any]:
        """
        Extract content from file based on format
        Supports both OBS and local files
        """
        file_type = self.get_file_type(file_format)
        content = {"text": "", "data": {}, "metadata": {}}
        
        # For OBS files, download first and use temp file
        actual_file_path = file_path
        is_temp = False
        
        if file_path.startswith("obs://"):
            file_content = await self.read_file(file_path)
            actual_file_path = await self._get_temp_file_path(file_path, file_content)
            is_temp = True
        
        try:
            if file_type == "document":
                if file_format.lower() == "pdf":
                    content["text"] = await self.extract_text_from_pdf(actual_file_path)
                elif file_format.lower() == "docx":
                    content["text"] = await self.extract_text_from_docx(actual_file_path)
            
            elif file_type == "spreadsheet":
                if file_format.lower() in ["xlsx", "xls"]:
                    content["data"] = await self.extract_data_from_xlsx(actual_file_path)
                elif file_format.lower() == "csv":
                    content["data"] = await self.extract_data_from_csv(actual_file_path)
            
            elif file_type == "image":
                content["metadata"] = await self.get_image_metadata(actual_file_path)
            
            elif file_type == "data":
                if file_format.lower() == "json":
                    content["data"] = await self.extract_data_from_json(actual_file_path)
            
            elif file_type == "presentation":
                if file_format.lower() in ["pptx", "ppt"]:
                    content["text"] = await self.extract_text_from_pptx(actual_file_path)
        finally:
            # Clean up temp file if created
            if is_temp:
                await self._cleanup_temp_file(actual_file_path)
        
        return content
    
    async def convert_file_format(
        self,
        source_path: str,
        source_format: str,
        target_format: str
    ) -> Optional[str]:
        """Convert file between formats (basic implementation)"""
        # This is a placeholder - full implementation would require format-specific converters
        raise NotImplementedError("File conversion to be implemented")
    
    def delete_file(self, file_path: str) -> bool:
        """
        Delete file from OBS or local disk
        
        Args:
            file_path: OBS object key (obs://bucket/key) or local file path
            
        Returns:
            bool: True if deletion successful, False otherwise
        """
        # Check if it's an OBS path
        if file_path.startswith("obs://"):
            # Extract object key from obs://bucket/key format
            parts = file_path.replace("obs://", "").split("/", 1)
            if len(parts) == 2:
                object_key = parts[1]
                return obs_service.delete_file(object_key)
            return False
        
        # Local file deletion
        try:
            if os.path.exists(file_path):
                os.remove(file_path)
                return True
            return False
        except Exception as e:
            print(f"Error deleting file: {e}")
            return False

file_handler = FileHandler()


