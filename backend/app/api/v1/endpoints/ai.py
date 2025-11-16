from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import Optional
from pydantic import BaseModel
from app.core.database import get_db
from app.core.middleware import get_current_user
from app.core.permissions import Module, Permission, check_permission
from app.models.user import User
from app.services.deepseek import deepseek_service

router = APIRouter()

class ChatMessage(BaseModel):
    role: str
    content: str

class ChatRequest(BaseModel):
    messages: list[ChatMessage]
    context: Optional[str] = None

class ChatResponse(BaseModel):
    response: str

class ForecastRequest(BaseModel):
    data: dict

@router.post("/chat", response_model=ChatResponse)
async def ai_chat(
    request: ChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """AI chat assistant"""
    if not check_permission(current_user, Module.AI_ASSISTANT, Permission.VIEW):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    
    try:
        messages = [{"role": msg.role, "content": msg.content} for msg in request.messages]
        
        if not messages:
            raise HTTPException(status_code=400, detail="No messages provided")
        
        response = await deepseek_service.natural_language_query(
            messages[-1]["content"] if messages else "",
            request.context
        )
        
        return ChatResponse(response=response)
    except HTTPException:
        # Re-raise HTTP exceptions (like 400, 403)
        raise
    except Exception as e:
        # Log the error for debugging
        import traceback
        print(f"Error in AI chat: {str(e)}")
        print(traceback.format_exc())
        
        # Return a user-friendly error message
        error_msg = str(e)
        if "API key" in error_msg or "401" in error_msg or "Unauthorized" in error_msg:
            raise HTTPException(
                status_code=400,
                detail="DeepSeek API key is invalid or not configured. Please configure it in Settings (Admin only)."
            )
        elif "content filter" in error_msg.lower() or "sensitive" in error_msg.lower() or "rephrase" in error_msg.lower():
            # Content filtering error - return as 400 with helpful message
            raise HTTPException(
                status_code=400,
                detail=error_msg if "rephrase" in error_msg.lower() else "Your message was flagged by content filters. Please rephrase your question and try again."
            )
        elif "timeout" in error_msg.lower() or "connection" in error_msg.lower():
            raise HTTPException(
                status_code=503,
                detail="DeepSeek API is temporarily unavailable. Please try again later."
            )
        elif "rate limit" in error_msg.lower() or "429" in error_msg:
            raise HTTPException(
                status_code=429,
                detail="DeepSeek API rate limit exceeded. Please try again later."
            )
        else:
            raise HTTPException(
                status_code=500,
                detail=f"Error communicating with DeepSeek AI: {error_msg}"
            )

@router.post("/forecast")
async def financial_forecast(
    request: ForecastRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Financial forecasting"""
    if not check_permission(current_user, Module.FINANCE, Permission.VIEW):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    
    result = await deepseek_service.financial_forecast(request.data)
    return result

@router.post("/asset-lifecycle")
async def asset_lifecycle_prediction(
    asset_data: dict,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Asset lifecycle prediction"""
    if not check_permission(current_user, Module.IT_ASSETS, Permission.VIEW):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    
    result = await deepseek_service.asset_lifecycle_prediction(asset_data)
    return result

@router.post("/task-assignment")
async def smart_task_assignment(
    tasks: list,
    users: list,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Smart task assignment"""
    if not check_permission(current_user, Module.PROJECTS, Permission.EDIT):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    
    result = await deepseek_service.smart_task_assignment(tasks, users)
    return result


