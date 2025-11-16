from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import Dict, Any, Optional
from pydantic import BaseModel
from app.core.database import get_db
from app.core.middleware import get_current_user
from app.core.permissions import Module, Permission, check_permission
from app.models.user import User
from app.services.ai_error_handler import ai_error_handler
from app.services.deepseek import deepseek_service
from app.core.config import settings

router = APIRouter()

class AIConfigStatus(BaseModel):
    deepseek_api_configured: bool
    huawei_api_configured: bool
    api_url_configured: bool
    overall_status: str
    available_models: list[str]
    recommended_models: dict[str, str]

class AIModelTestRequest(BaseModel):
    model: str = "deepseek-chat"
    test_prompt: str = "Hello, this is a test. Please respond with 'Test successful'."

class AIModelTestResponse(BaseModel):
    model: str
    status: str
    response: str
    response_time: float
    error: Optional[str] = None

@router.get("/config-status", response_model=AIConfigStatus)
async def get_ai_config_status(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get AI configuration status and recommendations"""
    
    if not check_permission(current_user, Module.AI_ENHANCED, Permission.VIEW):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    
    try:
        # Get configuration status
        config_status = ai_error_handler.validate_ai_config()
        
        # Get available models based on configuration
        available_models = []
        if config_status["deepseek_api_configured"]:
            available_models.extend([
                "deepseek-chat",
                "deepseek-v3", 
                "deepseek-v3.1",
                "deepseek-reasoner"
            ])
        
        if config_status["huawei_api_configured"]:
            available_models.extend([
                "qwen3-32b",
                "qwen3-14b",
                "qwen3-7b"
            ])
        
        # Recommended models for different use cases
        recommended_models = {
            "import_operations": "qwen3-32b",
            "export_operations": "deepseek-v3.1", 
            "budget_calculations": "qwen3-32b",
            "general_chat": "deepseek-chat",
            "complex_reasoning": "deepseek-reasoner",
            "data_analysis": "qwen3-32b"
        }
        
        return AIConfigStatus(
            deepseek_api_configured=config_status["deepseek_api_configured"],
            huawei_api_configured=config_status["huawei_api_configured"],
            api_url_configured=config_status["api_url_configured"],
            overall_status=config_status["overall_status"],
            available_models=available_models,
            recommended_models=recommended_models
        )
        
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to get AI configuration status: {str(e)}"
        )

@router.post("/test-model", response_model=AIModelTestResponse)
async def test_ai_model(
    request: AIModelTestRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Test AI model connectivity and response"""
    
    if not check_permission(current_user, Module.AI_ENHANCED, Permission.VIEW):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    
    try:
        import time
        start_time = time.time()
        
        # Test the model
        messages = [{"role": "user", "content": request.test_prompt}]
        
        response = await deepseek_service.chat_completion(
            messages=messages,
            model=request.model,
            temperature=0.1
        )
        
        response_time = time.time() - start_time
        
        # Extract response content
        response_content = ""
        if response and "choices" in response and len(response["choices"]) > 0:
            response_content = response["choices"][0].get("message", {}).get("content", "")
        
        return AIModelTestResponse(
            model=request.model,
            status="success",
            response=response_content,
            response_time=response_time
        )
        
    except Exception as e:
        return AIModelTestResponse(
            model=request.model,
            status="failed",
            response="",
            response_time=0.0,
            error=str(e)
        )

@router.get("/model-recommendations")
async def get_model_recommendations(
    use_case: str = "general",
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get AI model recommendations based on use case"""
    
    if not check_permission(current_user, Module.AI_ENHANCED, Permission.VIEW):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    
    try:
        # Get configuration status
        config_status = ai_error_handler.validate_ai_config()
        
        # Model recommendations based on use case
        recommendations = {
            "import_operations": {
                "primary": "qwen3-32b",
                "secondary": "deepseek-v3.1",
                "reason": "Qwen3-32B excels at data analysis and mapping, while DeepSeek-v3.1 provides robust reasoning for complex import scenarios"
            },
            "export_operations": {
                "primary": "deepseek-v3.1", 
                "secondary": "deepseek-chat",
                "reason": "DeepSeek-v3.1 provides excellent formatting and template generation capabilities"
            },
            "budget_calculations": {
                "primary": "qwen3-32b",
                "secondary": "deepseek-reasoner",
                "reason": "Qwen3-32B is excellent for financial analysis, while DeepSeek-reasoner handles complex budget scenarios"
            },
            "data_quality": {
                "primary": "qwen3-32b",
                "secondary": "deepseek-v3.1",
                "reason": "Qwen3-32B provides comprehensive data analysis and anomaly detection"
            },
            "general": {
                "primary": "deepseek-chat",
                "secondary": "deepseek-v3.1",
                "reason": "DeepSeek-chat for general queries, DeepSeek-v3.1 for more complex reasoning"
            }
        }
        
        # Filter recommendations based on available models
        use_case_rec = recommendations.get(use_case, recommendations["general"])
        
        available_models = []
        if config_status["deepseek_api_configured"]:
            available_models.extend(["deepseek-chat", "deepseek-v3", "deepseek-v3.1", "deepseek-reasoner"])
        if config_status["huawei_api_configured"]:
            available_models.extend(["qwen3-32b", "qwen3-14b", "qwen3-7b"])
        
        # Filter recommendations to only include available models
        primary_available = use_case_rec["primary"] in available_models
        secondary_available = use_case_rec["secondary"] in available_models
        
        return {
            "use_case": use_case,
            "primary_recommendation": use_case_rec["primary"] if primary_available else None,
            "secondary_recommendation": use_case_rec["secondary"] if secondary_available else None,
            "reason": use_case_rec["reason"],
            "available_models": available_models,
            "configuration_status": config_status["overall_status"]
        }
        
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to get model recommendations: {str(e)}"
        )

@router.get("/health-check")
async def ai_health_check(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Comprehensive AI system health check"""
    
    if not check_permission(current_user, Module.AI_ENHANCED, Permission.VIEW):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    
    try:
        health_status = {
            "timestamp": datetime.now().isoformat(),
            "overall_status": "healthy",
            "components": {}
        }
        
        # Check API configuration
        config_status = ai_error_handler.validate_ai_config()
        health_status["components"]["configuration"] = {
            "status": "healthy" if config_status["overall_status"] in ["fully_configured", "partially_configured"] else "unhealthy",
            "details": config_status
        }
        
        # Check API connectivity
        connectivity_status = "healthy"
        connectivity_details = []
        
        try:
            # Test basic connectivity with a simple prompt
            test_messages = [{"role": "user", "content": "Test connection"}]
            
            if config_status["deepseek_api_configured"]:
                try:
                    response = await deepseek_service.chat_completion(
                        messages=test_messages,
                        model="deepseek-chat",
                        temperature=0.1
                    )
                    connectivity_details.append("DeepSeek API: Connected")
                except Exception as e:
                    connectivity_status = "degraded"
                    connectivity_details.append(f"DeepSeek API: Failed - {str(e)}")
            
            if config_status["huawei_api_configured"]:
                try:
                    response = await deepseek_service.chat_completion(
                        messages=test_messages,
                        model="qwen3-32b",
                        temperature=0.1
                    )
                    connectivity_details.append("Huawei Qwen API: Connected")
                except Exception as e:
                    connectivity_status = "degraded"
                    connectivity_details.append(f"Huawei Qwen API: Failed - {str(e)}")
                    
        except Exception as e:
            connectivity_status = "unhealthy"
            connectivity_details.append(f"Connectivity test failed: {str(e)}")
        
        health_status["components"]["connectivity"] = {
            "status": connectivity_status,
            "details": connectivity_details
        }
        
        # Determine overall status
        component_statuses = [comp["status"] for comp in health_status["components"].values()]
        if "unhealthy" in component_statuses:
            health_status["overall_status"] = "unhealthy"
        elif "degraded" in component_statuses:
            health_status["overall_status"] = "degraded"
        else:
            health_status["overall_status"] = "healthy"
        
        return health_status
        
    except Exception as e:
        return {
            "timestamp": datetime.now().isoformat(),
            "overall_status": "unhealthy",
            "error": str(e),
            "components": {}
        }

@router.post("/validate-configuration")
async def validate_ai_configuration(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Validate and provide AI configuration recommendations"""
    
    if not check_permission(current_user, Module.AI_ENHANCED, Permission.EDIT):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    
    try:
        config_status = ai_error_handler.validate_ai_config()
        
        recommendations = []
        
        if not config_status["deepseek_api_configured"]:
            recommendations.append({
                "priority": "high",
                "issue": "DeepSeek API key not configured",
                "solution": "Set DeepSeek API key in Settings > AI Configuration",
                "details": "Required for basic AI functionality and DeepSeek models"
            })
        
        if not config_status["huawei_api_configured"]:
            recommendations.append({
                "priority": "medium",
                "issue": "Huawei Cloud ModelArts API not configured", 
                "solution": "Set Huawei Auth Token in Settings > AI Configuration",
                "details": "Required for Qwen3-32B model access and enhanced AI capabilities"
            })
        
        if not config_status["api_url_configured"]:
            recommendations.append({
                "priority": "high",
                "issue": "API URLs not configured",
                "solution": "Configure both DeepSeek and Huawei API URLs in Settings",
                "details": "Required for API connectivity"
            })
        
        return {
            "configuration_valid": config_status["overall_status"] in ["fully_configured", "partially_configured"],
            "status": config_status["overall_status"],
            "recommendations": recommendations,
            "next_steps": [
                "Configure API keys in Settings if not already done",
                "Test model connectivity using /test-model endpoint",
                "Review model recommendations for your use case",
                "Monitor AI operations using health check endpoint"
            ]
        }
        
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Configuration validation failed: {str(e)}"
        )