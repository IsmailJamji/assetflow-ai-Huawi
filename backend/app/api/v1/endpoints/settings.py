from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from app.core.database import get_db
from app.core.middleware import require_admin
from app.models.user import User
from app.models.settings import Setting
from app.schemas.settings import SettingResponse, SettingCreate, SettingUpdate
from app.services.deepseek import deepseek_service
from app.services.obs_service import obs_service

router = APIRouter()

@router.get("/", response_model=List[SettingResponse])
async def get_settings(
    current_user: User = Depends(require_admin()),
    db: Session = Depends(get_db)
):
    """Get all settings (Admin only)"""
    settings = db.query(Setting).all()
    return settings

@router.get("/{key}", response_model=SettingResponse)
async def get_setting(
    key: str,
    current_user: User = Depends(require_admin()),
    db: Session = Depends(get_db)
):
    """Get a specific setting by key (Admin only)"""
    try:
        # Ensure settings table exists
        from app.core.database import Base, engine
        Base.metadata.create_all(bind=engine, tables=[Setting.__table__])
        
        setting = db.query(Setting).filter(Setting.key == key).first()
        if not setting:
            raise HTTPException(status_code=404, detail="Setting not found")
        return setting
    except Exception as e:
        import traceback
        print(f"Error getting setting: {e}")
        print(traceback.format_exc())
        raise HTTPException(
            status_code=500,
            detail=f"Failed to get setting: {str(e)}"
        )

@router.post("/", response_model=SettingResponse)
async def create_setting(
    setting_data: SettingCreate,
    current_user: User = Depends(require_admin()),
    db: Session = Depends(get_db)
):
    """Create a new setting (Admin only)"""
    existing = db.query(Setting).filter(Setting.key == setting_data.key).first()
    if existing:
        raise HTTPException(status_code=400, detail="Setting with this key already exists")
    
    new_setting = Setting(**setting_data.dict())
    db.add(new_setting)
    db.commit()
    db.refresh(new_setting)
    return new_setting

@router.put("/{key}", response_model=SettingResponse)
async def update_setting(
    key: str,
    setting_data: SettingUpdate,
    current_user: User = Depends(require_admin()),
    db: Session = Depends(get_db)
):
    """Update a setting (Admin only)"""
    try:
        # Ensure settings table exists
        from app.core.database import Base, engine
        Base.metadata.create_all(bind=engine, tables=[Setting.__table__])
        
        # Validate DeepSeek API key format if updating
        if key == "deepseek_api_key" and setting_data.value:
            api_key_value = setting_data.value.strip()
            if not api_key_value:
                raise HTTPException(
                    status_code=400,
                    detail="DeepSeek API key cannot be empty"
                )
            # Validate format (should start with 'sk-' or be a long string)
            if not (api_key_value.startswith('sk-') or len(api_key_value) > 20):
                raise HTTPException(
                    status_code=400,
                    detail="Invalid DeepSeek API key format. API keys should start with 'sk-' or be a long string."
                )
        
        setting = db.query(Setting).filter(Setting.key == key).first()
        if not setting:
            # Create if doesn't exist
            setting = Setting(key=key, **setting_data.dict())
            db.add(setting)
        else:
            update_data = setting_data.dict(exclude_unset=True)
            for field, value in update_data.items():
                setattr(setting, field, value)
        
        db.commit()
        db.refresh(setting)
        
        # Refresh DeepSeek service if API key was updated
        if key == "deepseek_api_key":
            try:
                deepseek_service.refresh_api_key()
            except Exception as e:
                # Log but don't fail the request
                print(f"Warning: Could not refresh DeepSeek service: {e}")
        # Refresh DeepSeek model settings if model keys were updated
        if key.startswith("deepseek_model"):
            try:
                deepseek_service.refresh_models()
            except Exception as e:
                print(f"Warning: Could not refresh DeepSeek model cache: {e}")
        
        # Refresh OBS service if OBS config was updated
        if key == "obs_config":
            try:
                obs_service.reload_config()
            except Exception as e:
                print(f"Warning: Could not reload OBS service: {e}")
        
        return setting
    except HTTPException:
        # Re-raise HTTP exceptions
        raise
    except Exception as e:
        db.rollback()
        import traceback
        print(f"Error updating setting: {e}")
        print(traceback.format_exc())
        raise HTTPException(
            status_code=500,
            detail=f"Failed to update setting: {str(e)}"
        )

@router.delete("/{key}")
async def delete_setting(
    key: str,
    current_user: User = Depends(require_admin()),
    db: Session = Depends(get_db)
):
    """Delete a setting (Admin only)"""
    setting = db.query(Setting).filter(Setting.key == key).first()
    if not setting:
        raise HTTPException(status_code=404, detail="Setting not found")
    
    db.delete(setting)
    db.commit()
    return {"message": "Setting deleted successfully"}

