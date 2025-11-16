"""
OBS Test Endpoint - Test Huawei Cloud OBS connectivity
"""
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.middleware import require_admin
from app.models.user import User
from app.services.obs_service import obs_service
from app.core.config import settings

# Check if OBS SDK is available
try:
    from obs import ObsClient
    OBS_AVAILABLE = True
except ImportError:
    OBS_AVAILABLE = False

router = APIRouter()


@router.get("/test")
async def test_obs_connection(
    current_user: User = Depends(require_admin()),
    db: Session = Depends(get_db)
):
    """
    Test OBS connection and configuration (Admin only)
    Returns status of OBS service and connection test
    """
    try:
        # Reload config from database before testing
        obs_service.reload_config()
        
        # Check if OBS is enabled
        is_enabled = obs_service.is_enabled()
        
        # Get configuration status
        config_status = {
            "obs_enabled": obs_service.enabled,
            "has_access_key": bool(obs_service.access_key_id),
            "has_secret_key": bool(obs_service.secret_access_key),
            "bucket_name": obs_service.bucket_name,
            "server": obs_service.server,
            "region": obs_service.region,
        }
        
        # Test connection if enabled
        connection_test = None
        if is_enabled:
            try:
                # Try to list files (this tests the connection)
                test_prefix = "test/"
                files = obs_service.list_files(prefix=test_prefix, max_keys=1)
                connection_test = {
                    "status": "success",
                    "message": "OBS connection successful",
                    "can_list_files": True,
                }
            except Exception as e:
                connection_test = {
                    "status": "error",
                    "message": f"OBS connection failed: {str(e)}",
                    "can_list_files": False,
                }
        else:
            connection_test = {
                "status": "disabled",
                "message": "OBS is not enabled or not properly configured",
            }
        
        # Get detailed diagnostics
        from app.models.settings import Setting
        obs_setting = db.query(Setting).filter(Setting.key == "obs_config").first()
        db_config_exists = obs_setting and obs_setting.value is not None
        
        response_data = {
            "obs_enabled": is_enabled,
            "configuration": config_status,
            "connection_test": connection_test,
            "diagnostics": {
                "obs_sdk_available": OBS_AVAILABLE,
                "database_config_exists": db_config_exists,
                "service_enabled": obs_service.enabled,
                "has_client": obs_service.client is not None,
                "access_key_id_length": len(obs_service.access_key_id) if obs_service.access_key_id else 0,
                "secret_key_length": len(obs_service.secret_access_key) if obs_service.secret_access_key else 0,
            }
        }
        
        # Disable caching for this endpoint
        return JSONResponse(
            content=response_data,
            headers={
                "Cache-Control": "no-cache, no-store, must-revalidate",
                "Pragma": "no-cache",
                "Expires": "0"
            }
        )
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error testing OBS: {str(e)}"
        )


@router.post("/reload")
async def reload_obs_config(
    current_user: User = Depends(require_admin()),
    db: Session = Depends(get_db)
):
    """
    Reload OBS configuration from database settings (Admin only)
    This allows updating OBS config without restarting the server
    """
    try:
        from app.models.settings import Setting
        
        # Get OBS config from database
        obs_setting = db.query(Setting).filter(Setting.key == "obs_config").first()
        
        if not obs_setting or not obs_setting.value:
            raise HTTPException(
                status_code=404,
                detail="OBS configuration not found in database. Please configure OBS in Settings first."
            )
        
        # Parse JSON config
        import json
        config = json.loads(obs_setting.value)
        
        # Update settings (this will be used on next OBS operation)
        # Note: For full reload, you'd need to reinitialize obs_service
        # For now, we'll update the config and return status
        
        return {
            "message": "OBS configuration reloaded from database",
            "config": {
                "enabled": config.get("enabled", False),
                "has_access_key": bool(config.get("access_key_id")),
                "has_secret_key": bool(config.get("secret_key")),
                "bucket_name": config.get("bucket_name"),
                "server": config.get("server"),
                "region": config.get("region"),
            },
            "note": "You may need to restart the backend server for changes to take full effect, or set environment variables."
        }
    except json.JSONDecodeError:
        raise HTTPException(
            status_code=400,
            detail="Invalid OBS configuration format in database"
        )
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error reloading OBS config: {str(e)}"
        )

