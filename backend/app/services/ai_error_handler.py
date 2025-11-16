import logging
import traceback
from typing import Dict, Any, Optional, List
from fastapi import HTTPException, status
from datetime import datetime
import json

# Configure logging
logger = logging.getLogger(__name__)

class AIValidationError(Exception):
    """Custom exception for AI validation errors"""
    pass

class AIProcessingError(Exception):
    """Custom exception for AI processing errors"""
    pass

class AIErrorHandler:
    """Comprehensive error handler for AI operations"""
    
    @staticmethod
    def validate_import_request(file_data: bytes, file_type: str, max_size_mb: int = 50) -> None:
        """Validate import request parameters"""
        
        # Check file size
        if len(file_data) > max_size_mb * 1024 * 1024:
            raise AIValidationError(f"File size exceeds maximum allowed size of {max_size_mb}MB")
        
        # Validate file type
        allowed_types = ['csv', 'excel', 'json', 'xml']
        if file_type.lower() not in allowed_types:
            raise AIValidationError(f"Unsupported file type: {file_type}. Allowed types: {', '.join(allowed_types)}")
        
        # Check for empty file
        if not file_data or len(file_data.strip()) == 0:
            raise AIValidationError("File content is empty")
    
    @staticmethod
    def validate_ai_mode(ai_mode: str) -> None:
        """Validate AI mode parameter"""
        valid_modes = ['qwen', 'deepseek', 'ensemble', 'budget']
        if ai_mode.lower() not in valid_modes:
            raise AIValidationError(f"Invalid AI mode: {ai_mode}. Valid modes: {', '.join(valid_modes)}")
    
    @staticmethod
    def validate_module(module: str) -> None:
        """Validate module parameter"""
        valid_modules = ['IT_ASSETS', 'TELECOM', 'FINANCE', 'PROJECTS']
        if module.upper() not in valid_modules:
            raise AIValidationError(f"Invalid module: {module}. Valid modules: {', '.join(valid_modules)}")
    
    @staticmethod
    def validate_validation_level(level: str) -> None:
        """Validate validation level parameter"""
        valid_levels = ['strict', 'moderate', 'lenient']
        if level.lower() not in valid_levels:
            raise AIValidationError(f"Invalid validation level: {level}. Valid levels: {', '.join(valid_levels)}")
    
    @staticmethod
    def validate_file_content(file_content: str, file_type: str) -> Dict[str, Any]:
        """Validate and parse file content"""
        
        try:
            if file_type.lower() == 'csv':
                return AIErrorHandler._validate_csv_content(file_content)
            elif file_type.lower() == 'json':
                return AIErrorHandler._validate_json_content(file_content)
            elif file_type.lower() == 'excel':
                return AIErrorHandler._validate_excel_content(file_content)
            else:
                raise AIValidationError(f"Content validation not implemented for file type: {file_type}")
        except Exception as e:
            logger.error(f"File content validation failed: {str(e)}")
            raise AIValidationError(f"Invalid file content: {str(e)}")
    
    @staticmethod
    def _validate_csv_content(content: str) -> Dict[str, Any]:
        """Validate CSV content"""
        
        try:
            import csv
            import io
            
            # Parse CSV
            csv_reader = csv.DictReader(io.StringIO(content))
            rows = list(csv_reader)
            
            if not rows:
                raise AIValidationError("CSV file contains no data rows")
            
            # Check for required headers
            headers = csv_reader.fieldnames
            if not headers:
                raise AIValidationError("CSV file has no headers")
            
            # Validate data quality
            validation_result = {
                "total_rows": len(rows),
                "headers": headers,
                "empty_columns": [],
                "data_quality_score": 0,
                "issues": []
            }
            
            # Check for empty columns
            for header in headers:
                empty_count = sum(1 for row in rows if not row.get(header, '').strip())
                if empty_count > len(rows) * 0.5:  # More than 50% empty
                    validation_result["empty_columns"].append(header)
            
            # Calculate data quality score
            total_cells = len(rows) * len(headers)
            empty_cells = sum(1 for row in rows for header in headers if not row.get(header, '').strip())
            validation_result["data_quality_score"] = ((total_cells - empty_cells) / total_cells) * 100
            
            # Add quality issues
            if validation_result["data_quality_score"] < 50:
                validation_result["issues"].append("Low data quality - many empty cells")
            
            if len(headers) < 2:
                validation_result["issues"].append("Insufficient number of columns")
            
            return validation_result
            
        except csv.Error as e:
            raise AIValidationError(f"CSV parsing error: {str(e)}")
        except Exception as e:
            raise AIValidationError(f"CSV validation error: {str(e)}")
    
    @staticmethod
    def _validate_json_content(content: str) -> Dict[str, Any]:
        """Validate JSON content"""
        
        try:
            data = json.loads(content)
            
            if not isinstance(data, (list, dict)):
                raise AIValidationError("JSON must be an object or array")
            
            if isinstance(data, list) and len(data) == 0:
                raise AIValidationError("JSON array is empty")
            
            if isinstance(data, dict) and len(data) == 0:
                raise AIValidationError("JSON object is empty")
            
            return {
                "data_type": "list" if isinstance(data, list) else "object",
                "total_items": len(data) if isinstance(data, list) else 1,
                "structure_valid": True,
                "issues": []
            }
            
        except json.JSONDecodeError as e:
            raise AIValidationError(f"Invalid JSON format: {str(e)}")
        except Exception as e:
            raise AIValidationError(f"JSON validation error: {str(e)}")
    
    @staticmethod
    def _validate_excel_content(content: str) -> Dict[str, Any]:
        """Validate Excel content (placeholder for actual Excel validation)"""
        
        # For now, just return basic validation
        # In real implementation, would use pandas or openpyxl
        return {
            "data_type": "excel",
            "total_rows": 0,
            "total_sheets": 1,
            "structure_valid": True,
            "issues": ["Excel validation requires additional libraries"]
        }
    
    @staticmethod
    def validate_budget_request(data_scope: Dict[str, Any]) -> None:
        """Validate budget calculation request"""
        
        if not data_scope:
            raise AIValidationError("Data scope cannot be empty")
        
        required_fields = ['categories', 'time_period', 'currency']
        missing_fields = [field for field in required_fields if field not in data_scope]
        
        if missing_fields:
            raise AIValidationError(f"Missing required fields: {', '.join(missing_fields)}")
        
        # Validate categories
        categories = data_scope.get('categories', [])
        if not isinstance(categories, list) or len(categories) == 0:
            raise AIValidationError("Categories must be a non-empty list")
        
        # Validate currency
        currency = data_scope.get('currency', '')
        if not isinstance(currency, str) or len(currency) != 3:
            raise AIValidationError("Currency must be a 3-letter code (e.g., USD, EUR)")
        
        # Validate time period
        time_period = data_scope.get('time_period', '')
        valid_periods = ['monthly', 'quarterly', 'annual', 'custom']
        if time_period not in valid_periods:
            raise AIValidationError(f"Invalid time period: {time_period}. Valid periods: {', '.join(valid_periods)}")
    
    @staticmethod
    def handle_ai_service_error(error: Exception, context: str = "") -> HTTPException:
        """Handle AI service errors and return appropriate HTTP exception"""
        
        error_message = str(error)
        logger.error(f"AI Service Error in {context}: {error_message}")
        logger.error(traceback.format_exc())
        
        # API Key related errors
        if "API key" in error_message or "401" in error_message or "Unauthorized" in error_message:
            return HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="AI API key is invalid or not configured. Please configure it in Settings."
            )
        
        # Timeout and connection errors
        elif "timeout" in error_message.lower() or "connection" in error_message.lower():
            return HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="AI service is temporarily unavailable. Please try again later."
            )
        
        # Rate limiting errors
        elif "rate limit" in error_message.lower() or "429" in error_message:
            return HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="AI service rate limit exceeded. Please try again later."
            )
        
        # Model availability errors
        elif "model" in error_message.lower() and ("not found" in error_message.lower() or "unavailable" in error_message.lower()):
            return HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Requested AI model is currently unavailable. Please try a different model."
            )
        
        # Validation errors
        elif isinstance(error, AIValidationError):
            return HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Validation error: {error_message}"
            )
        
        # Processing errors
        elif isinstance(error, AIProcessingError):
            return HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Processing error: {error_message}"
            )
        
        # Generic processing errors
        else:
            return HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"AI processing failed: {error_message}"
            )
    
    @staticmethod
    def log_ai_operation(
        operation_type: str,
        user_id: int,
        status: str,
        details: Dict[str, Any],
        processing_time: Optional[float] = None
    ) -> None:
        """Log AI operation for monitoring and debugging"""
        
        log_entry = {
            "timestamp": datetime.now().isoformat(),
            "operation_type": operation_type,
            "user_id": user_id,
            "status": status,
            "details": details,
            "processing_time": processing_time
        }
        
        if status == "error":
            logger.error(f"AI Operation: {json.dumps(log_entry, default=str)}")
        elif status == "warning":
            logger.warning(f"AI Operation: {json.dumps(log_entry, default=str)}")
        else:
            logger.info(f"AI Operation: {json.dumps(log_entry, default=str)}")
    
    @staticmethod
    def sanitize_ai_response(response: str) -> str:
        """Sanitize AI response to remove potential harmful content"""
        
        if not response:
            return ""
        
        # Remove potential SQL injection patterns
        sql_patterns = [
            r"(?i)\b(union|select|insert|update|delete|drop|create|alter|exec|execute)\b",
            r"(?i)--.*$",
            r"(?i)/\*.*\*/",
            r"(?i)xp_",
            r"(?i)sp_"
        ]
        
        import re
        sanitized = response
        for pattern in sql_patterns:
            sanitized = re.sub(pattern, "[REDACTED]", sanitized)
        
        # Remove potential script injection
        script_patterns = [
            r"<script[^>]*>.*?</script>",
            r"javascript:",
            r"on\w+\s*=",
            r"<iframe[^>]*>.*?</iframe>"
        ]
        
        for pattern in script_patterns:
            sanitized = re.sub(pattern, "[REDACTED]", sanitized, flags=re.IGNORECASE)
        
        return sanitized
    
    @staticmethod
    def validate_ai_config() -> Dict[str, Any]:
        """Validate AI configuration and return status"""
        
        from app.core.config import settings
        
        config_status = {
            "deepseek_api_configured": bool(settings.DEEPSEEK_API_KEY and settings.DEEPSEEK_API_KEY != "your-deepseek-api-key"),
            "huawei_api_configured": bool(settings.HUAWEI_AUTH_TOKEN and settings.HUAWEI_AUTH_TOKEN != ""),
            "api_url_configured": bool(settings.DEEPSEEK_API_URL and settings.HUAWEI_API_URL),
            "overall_status": "unknown"
        }
        
        # Determine overall status
        if config_status["deepseek_api_configured"] and config_status["huawei_api_configured"]:
            config_status["overall_status"] = "fully_configured"
        elif config_status["deepseek_api_configured"] or config_status["huawei_api_configured"]:
            config_status["overall_status"] = "partially_configured"
        else:
            config_status["overall_status"] = "not_configured"
        
        return config_status

# Create global instance
ai_error_handler = AIErrorHandler()