"""
Huawei Cloud OBS (Object Storage Service) Integration
Handles file upload, download, and management operations with OBS
"""
import io
import json
import logging
from typing import Optional, BinaryIO, List
from datetime import datetime, timedelta

try:
    from obs import ObsClient
    OBS_AVAILABLE = True
except ImportError:
    OBS_AVAILABLE = False
    logging.warning("OBS SDK not installed. Install with: pip install esdk-obs-python")

from app.core.config import settings

logger = logging.getLogger(__name__)


class OBSService:
    """Service for interacting with Huawei Cloud OBS"""
    
    def __init__(self):
        self.client: Optional[ObsClient] = None
        self._load_config()
        
        if self.enabled:
            if not self.access_key_id or not self.secret_access_key:
                logger.warning("OBS is enabled but credentials are missing. Files will use local storage.")
                self.enabled = False
                return
                
            try:
                self.client = ObsClient(
                    access_key_id=self.access_key_id,
                    secret_access_key=self.secret_access_key,
                    server=self.server
                )
                logger.info(f"OBS client initialized for bucket: {self.bucket_name}")
            except Exception as e:
                logger.error(f"Failed to initialize OBS client: {e}")
                self.enabled = False
                self.client = None
    
    def _load_config(self):
        """Load OBS configuration from environment variables or database"""
        # First, try environment variables
        self.enabled = settings.OBS_ENABLED and OBS_AVAILABLE
        self.access_key_id = settings.OBS_ACCESS_KEY_ID or ""
        self.secret_access_key = settings.OBS_SECRET_ACCESS_KEY or ""
        self.server = settings.OBS_SERVER or "https://obs.ap-southeast-3.myhuaweicloud.com"
        self.bucket_name = settings.OBS_BUCKET_NAME or "assetflow-ai"
        self.region = settings.OBS_REGION or "ap-southeast-3"
        
        # Always try to load from database (database config takes priority if it exists)
        try:
            from app.core.database import SessionLocal
            from app.models.settings import Setting
            
            db = SessionLocal()
            try:
                obs_setting = db.query(Setting).filter(Setting.key == "obs_config").first()
                if obs_setting and obs_setting.value:
                    config = json.loads(obs_setting.value)
                    # Database config takes priority
                    if config.get("enabled", False):
                        self.enabled = OBS_AVAILABLE and config.get("enabled", False)
                    else:
                        # Explicitly disabled in database
                        self.enabled = False
                    
                    # Update credentials from database if provided
                    if config.get("access_key_id"):
                        self.access_key_id = config.get("access_key_id", "")
                    if config.get("secret_key"):
                        self.secret_access_key = config.get("secret_key", "")
                    if config.get("server"):
                        self.server = config.get("server", "")
                    if config.get("bucket_name"):
                        self.bucket_name = config.get("bucket_name", "")
                    if config.get("region"):
                        self.region = config.get("region", "")
                    
                    logger.info(f"OBS configuration loaded from database: enabled={self.enabled}, has_key={bool(self.access_key_id)}, has_secret={bool(self.secret_access_key)}")
            finally:
                db.close()
        except Exception as e:
            logger.warning(f"Could not load OBS config from database: {e}")
            # Keep using environment variables or defaults
    
    def reload_config(self):
        """Reload OBS configuration from database"""
        old_enabled = self.enabled
        self._load_config()
        
        # Reinitialize client if config changed
        if self.enabled != old_enabled or (self.enabled and not self.client):
            if self.enabled and self.access_key_id and self.secret_access_key:
                try:
                    # Close old client if exists
                    if self.client:
                        try:
                            self.client.close()
                        except:
                            pass
                    
                    self.client = ObsClient(
                        access_key_id=self.access_key_id,
                        secret_access_key=self.secret_access_key,
                        server=self.server
                    )
                    logger.info(f"OBS client reinitialized for bucket: {self.bucket_name}")
                except Exception as e:
                    logger.error(f"Failed to reinitialize OBS client: {e}")
                    self.enabled = False
                    self.client = None
            elif self.client:
                try:
                    self.client.close()
                except:
                    pass
                self.client = None
    
    def is_enabled(self) -> bool:
        """Check if OBS is enabled and configured"""
        return self.enabled and self.client is not None
    
    def _get_object_key(self, user_id: int, filename: str) -> str:
        """Generate OBS object key from user ID and filename"""
        return f"users/{user_id}/{filename}"
    
    def upload_file(self, file_content: bytes, object_key: str, content_type: Optional[str] = None) -> bool:
        """
        Upload file to OBS
        
        Args:
            file_content: File content as bytes
            object_key: OBS object key (path in bucket)
            content_type: MIME type of the file
            
        Returns:
            bool: True if upload successful, False otherwise
        """
        if not self.is_enabled():
            logger.warning(f"OBS is not enabled or configured. Cannot upload {object_key}")
            logger.warning(f"OBS enabled: {self.enabled}, has client: {self.client is not None}")
            return False
        
        if not self.client:
            logger.error("OBS client is not initialized")
            return False
        
        try:
            headers = {}
            if content_type:
                headers['Content-Type'] = content_type
                logger.debug(f"Setting Content-Type header: {content_type}")
            
            logger.info(f"Uploading to OBS - bucket: {self.bucket_name}, object_key: {object_key}, size: {len(file_content)} bytes")
            
            resp = self.client.putObject(
                bucketName=self.bucket_name,
                objectKey=object_key,
                content=file_content,
                headers=headers if headers else None
            )
            
            if resp.status < 300:
                logger.info(f"File successfully uploaded to OBS: {object_key} (status: {resp.status})")
                return True
            else:
                error_msg = f"Failed to upload file to OBS: status={resp.status}"
                if hasattr(resp, 'reason'):
                    error_msg += f", reason={resp.reason}"
                if hasattr(resp, 'errorCode'):
                    error_msg += f", errorCode={resp.errorCode}"
                if hasattr(resp, 'errorMessage'):
                    error_msg += f", errorMessage={resp.errorMessage}"
                logger.error(error_msg)
                return False
                
        except Exception as e:
            logger.error(f"Exception uploading file to OBS ({object_key}): {e}")
            import traceback
            logger.error(traceback.format_exc())
            return False
    
    def download_file(self, object_key: str) -> Optional[bytes]:
        """
        Download file from OBS
        
        Args:
            object_key: OBS object key (path in bucket)
            
        Returns:
            bytes: File content if successful, None otherwise
        """
        if not self.is_enabled():
            logger.warning("OBS is not enabled or configured")
            return None
        
        try:
            resp = self.client.getObject(
                bucketName=self.bucket_name,
                objectKey=object_key
            )
            
            # Log response structure for debugging
            logger.debug(f"OBS getObject response status: {resp.status}, has body: {hasattr(resp, 'body')}")
            
            if resp.status < 300:
                file_content = None
                
                # Try different ways to get the body content
                try:
                    # Method 1: ObjectStream has response.raw (HTTP response stream)
                    if hasattr(resp, 'body') and resp.body is not None:
                        # ObjectStream typically has a response attribute with raw stream
                        if hasattr(resp.body, 'response'):
                            try:
                                response_obj = resp.body.response
                                # Try to get raw stream
                                if hasattr(response_obj, 'raw'):
                                    raw_stream = response_obj.raw
                                    if hasattr(raw_stream, 'read'):
                                        file_content = raw_stream.read()
                                        logger.debug(f"Read content from resp.body.response.raw.read(): {len(file_content) if file_content else 0} bytes")
                            except Exception as e:
                                logger.warning(f"Failed to read from resp.body.response.raw: {e}")
                        
                        # Method 2: ObjectStream might have iter_content or iter_chunks
                        if file_content is None and hasattr(resp.body, 'response'):
                            try:
                                response_obj = resp.body.response
                                if hasattr(response_obj, 'iter_content'):
                                    # Read all chunks
                                    chunks = []
                                    for chunk in response_obj.iter_content(chunk_size=8192):
                                        if chunk:
                                            chunks.append(chunk)
                                    if chunks:
                                        file_content = b''.join(chunks)
                                        logger.debug(f"Read content from iter_content: {len(file_content)} bytes")
                            except Exception as e:
                                logger.warning(f"Failed to read from iter_content: {e}")
                        
                        # Method 3: Try accessing response.content directly
                        if file_content is None and hasattr(resp.body, 'response'):
                            try:
                                response_obj = resp.body.response
                                if hasattr(response_obj, 'content'):
                                    content = response_obj.content
                                    if isinstance(content, bytes):
                                        file_content = content
                                        logger.debug(f"Read content from resp.body.response.content: {len(file_content)} bytes")
                                    elif hasattr(content, 'read'):
                                        file_content = content.read()
                                        logger.debug(f"Read content from resp.body.response.content.read(): {len(file_content)} bytes")
                            except Exception as e:
                                logger.warning(f"Failed to read from resp.body.response.content: {e}")
                        
                        # Method 4: body has read() method directly
                        if file_content is None and hasattr(resp.body, 'read'):
                            try:
                                file_content = resp.body.read()
                                logger.debug(f"Read content from resp.body.read(): {len(file_content) if file_content else 0} bytes")
                            except Exception as e:
                                logger.warning(f"Failed to read from resp.body.read(): {e}")
                    
                    # Method 5: body is bytes directly
                    if file_content is None and isinstance(resp.body, bytes):
                        file_content = resp.body
                        logger.debug(f"Body is bytes directly: {len(file_content)} bytes")
                    
                except Exception as e:
                    logger.error(f"Error extracting content from OBS response: {e}")
                    import traceback
                    logger.error(traceback.format_exc())
                
                if file_content:
                    logger.info(f"File downloaded from OBS: {object_key}, size: {len(file_content)} bytes")
                    return file_content
                else:
                    logger.error(f"Failed to extract file content from OBS response: {object_key}")
                    logger.error(f"Response attributes: {dir(resp)}")
                    if hasattr(resp, 'body'):
                        logger.error(f"Body type: {type(resp.body)}, attributes: {dir(resp.body) if resp.body else 'None'}")
                    return None
            else:
                logger.error(f"Failed to download file from OBS {object_key}: status={resp.status}")
                if hasattr(resp, 'reason'):
                    logger.error(f"Reason: {resp.reason}")
                if hasattr(resp, 'errorCode'):
                    logger.error(f"Error Code: {resp.errorCode}")
                if hasattr(resp, 'errorMessage'):
                    logger.error(f"Error Message: {resp.errorMessage}")
                return None
                
        except Exception as e:
            logger.error(f"Error downloading file from OBS: {e}")
            import traceback
            logger.error(traceback.format_exc())
            return None
    
    def delete_file(self, object_key: str) -> bool:
        """
        Delete file from OBS
        
        Args:
            object_key: OBS object key (path in bucket)
            
        Returns:
            bool: True if deletion successful, False otherwise
        """
        if not self.is_enabled():
            logger.warning("OBS is not enabled or configured")
            return False
        
        try:
            resp = self.client.deleteObject(
                bucketName=self.bucket_name,
                objectKey=object_key
            )
            
            if resp.status < 300:
                logger.info(f"File deleted from OBS: {object_key}")
                return True
            else:
                logger.error(f"Failed to delete file from OBS: {resp.reason}")
                return False
                
        except Exception as e:
            logger.error(f"Error deleting file from OBS: {e}")
            return False
    
    def file_exists(self, object_key: str) -> bool:
        """
        Check if file exists in OBS
        
        Args:
            object_key: OBS object key (path in bucket)
            
        Returns:
            bool: True if file exists, False otherwise
        """
        if not self.is_enabled():
            return False
        
        try:
            resp = self.client.headObject(
                bucketName=self.bucket_name,
                objectKey=object_key
            )
            return resp.status < 300
        except Exception:
            return False
    
    def get_file_url(self, object_key: str, expires: int = 3600) -> Optional[str]:
        """
        Generate temporary URL for file access
        
        Args:
            object_key: OBS object key (path in bucket)
            expires: URL expiration time in seconds (default: 1 hour)
            
        Returns:
            str: Temporary URL if successful, None otherwise
        """
        return self.generate_presigned_url(object_key, expires)
    
    def generate_presigned_url(self, object_key: str, expires_in: int = 3600, content_type: Optional[str] = None) -> Optional[str]:
        """
        Generate a presigned URL for downloading an object
        
        Args:
            object_key: OBS object key
            expires_in: URL expiration time in seconds (default: 1 hour)
            content_type: Optional MIME type to set as response-content-type (e.g., 'image/png')
            
        Returns:
            Optional[str]: Presigned URL, or None if failed
        """
        if not self.is_enabled():
            logger.debug(f"OBS not enabled, skipping presigned URL generation for {object_key}")
            return None
        
        try:
            # OBS SDK expects expires as a timestamp (int), not a datetime
            # Calculate expiration time as Unix timestamp
            expires_time = datetime.utcnow() + timedelta(seconds=expires_in)
            expires_timestamp = int(expires_time.timestamp())
            
            # Set headers/queryParams for response-content-type if provided
            headers = {}
            queryParams = {}
            if content_type:
                # Use response-content-type query parameter to override content-type
                queryParams['response-content-type'] = content_type
            
            resp = self.client.createSignedUrl(
                method='GET',
                bucketName=self.bucket_name,
                objectKey=object_key,
                expires=expires_timestamp,
                headers=headers if headers else None,
                queryParams=queryParams if queryParams else None
            )
            
            if resp.status < 300:
                # Try different attributes for the URL
                url = None
                
                # Log response structure for debugging
                logger.debug(f"OBS createSignedUrl response attributes: {dir(resp)}")
                if hasattr(resp, 'body'):
                    logger.debug(f"Response body type: {type(resp.body)}, attributes: {dir(resp.body) if resp.body else 'None'}")
                
                # Method 1: actualSignedRequest.url
                if hasattr(resp, 'actualSignedRequest'):
                    logger.debug(f"Found actualSignedRequest: {type(resp.actualSignedRequest)}")
                    if hasattr(resp.actualSignedRequest, 'url'):
                        url = resp.actualSignedRequest.url
                        logger.debug(f"Got URL from actualSignedRequest.url: {url[:100] if url else 'None'}...")
                
                # Method 2: signedUrl property
                if url is None and hasattr(resp, 'signedUrl'):
                    url = resp.signedUrl
                    logger.debug(f"Got URL from signedUrl: {url[:100] if url else 'None'}...")
                
                # Method 3: url property
                if url is None and hasattr(resp, 'url'):
                    url = resp.url
                    logger.debug(f"Got URL from url: {url[:100] if url else 'None'}...")
                
                # Method 4: body.signedUrl
                if url is None and hasattr(resp, 'body') and resp.body:
                    if hasattr(resp.body, 'signedUrl'):
                        url = resp.body.signedUrl
                        logger.debug(f"Got URL from body.signedUrl: {url[:100] if url else 'None'}...")
                    elif hasattr(resp.body, 'url'):
                        url = resp.body.url
                        logger.debug(f"Got URL from body.url: {url[:100] if url else 'None'}...")
                
                # Method 5: Try accessing as dictionary
                if url is None and isinstance(resp.body, dict):
                    url = resp.body.get('signedUrl') or resp.body.get('url')
                    logger.debug(f"Got URL from body dict: {url[:100] if url else 'None'}...")
                
                if url:
                    logger.info(f"Presigned URL generated successfully for {object_key}")
                    return url
                else:
                    logger.error(f"Presigned URL generated but could not extract URL from response for {object_key}")
                    logger.error(f"Response status: {resp.status}")
                    logger.error(f"Response type: {type(resp)}")
                    if hasattr(resp, '__dict__'):
                        logger.error(f"Response dict: {resp.__dict__}")
                    return None
            else:
                logger.error(f"Failed to generate presigned URL for {object_key}: status={resp.status}")
                if hasattr(resp, 'errorCode'):
                    logger.error(f"Error Code: {resp.errorCode}")
                if hasattr(resp, 'errorMessage'):
                    logger.error(f"Error Message: {resp.errorMessage}")
                return None
        except Exception as e:
            logger.error(f"Error generating presigned URL for {object_key}: {e}")
            import traceback
            logger.error(traceback.format_exc())
            return None
    
    def list_files(self, prefix: str = "", max_keys: int = 1000) -> List[str]:
        """
        List files in OBS bucket with prefix
        
        Args:
            prefix: Object key prefix to filter
            max_keys: Maximum number of keys to return
            
        Returns:
            List[str]: List of object keys
        """
        if not self.is_enabled():
            return []
        
        try:
            resp = self.client.listObjects(
                bucketName=self.bucket_name,
                prefix=prefix,
                max_keys=max_keys
            )
            
            if resp.status < 300:
                object_keys = [obj.key for obj in resp.body.contents]
                return object_keys
            return []
        except Exception as e:
            logger.error(f"Error listing files in OBS: {e}")
            return []
    
    def close(self):
        """Close OBS client connection"""
        if self.client:
            try:
                self.client.close()
            except Exception as e:
                logger.error(f"Error closing OBS client: {e}")


# Global OBS service instance
obs_service = OBSService()

