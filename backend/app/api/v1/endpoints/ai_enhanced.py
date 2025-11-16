from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File as FastAPIFile
from sqlalchemy.orm import Session
from typing import List, Dict, Any, Optional
from pydantic import BaseModel, Field
from app.core.database import get_db
from app.core.middleware import get_current_user
from app.core.permissions import Module, Permission, check_permission
from app.models.user import User
from app.services.ai_agent_controller import ai_agent_controller
from app.services.deepseek import deepseek_service
import io
import csv
import json
import pandas as pd
from datetime import datetime
from app.services.ai_error_handler import ai_error_handler, AIValidationError, AIProcessingError

router = APIRouter()

# Enhanced import request models
class AIImportRequest(BaseModel):
    ai_mode: str = Field(default="ensemble", description="AI mode: qwen, deepseek, ensemble")
    validation_level: str = Field(default="moderate", description="Validation level: strict, moderate, lenient")
    auto_correct: bool = Field(default=True, description="Enable automatic data correction")
    module: str = Field(default="IT_ASSETS", description="Target module: IT_ASSETS, TELECOM, FINANCE")
    mapping_preferences: Optional[Dict[str, Any]] = Field(default=None, description="Custom mapping preferences")

class AIImportResponse(BaseModel):
    status: str
    imported_count: int
    validation_report: Dict[str, Any]
    ai_insights: Dict[str, Any]
    warnings: List[str]
    recommendations: List[str]
    processing_time: float

class AIExportRequest(BaseModel):
    module: str = Field(description="Source module: IT_ASSETS, TELECOM, FINANCE")
    format: str = Field(default="csv", description="Export format: csv, excel, pdf, json")
    filters: Optional[Dict[str, Any]] = Field(default=None, description="Export filters")
    template: Optional[str] = Field(default=None, description="Export template name")
    ai_mode: str = Field(default="deepseek", description="AI mode: deepseek, ensemble")
    include_ai_insights: bool = Field(default=True, description="Include AI insights in export")

class AIBudgetRequest(BaseModel):
    calculation_type: str = Field(default="comprehensive", description="Calculation type: basic, comprehensive, predictive")
    data_scope: Dict[str, Any] = Field(description="Data scope for budget calculation")
    include_predictions: bool = Field(default=True, description="Include budget predictions")
    currency: str = Field(default="USD", description="Currency for calculations")
    ai_mode: str = Field(default="ensemble", description="AI mode: budget, ensemble")
    time_period: Optional[str] = Field(default="annual", description="Time period: monthly, quarterly, annual")

class AIBudgetResponse(BaseModel):
    status: str
    budget_calculation: Dict[str, Any]
    financial_analysis: Dict[str, Any]
    predictions: Optional[Dict[str, Any]]
    optimization_opportunities: List[Dict[str, Any]]
    compliance_analysis: Dict[str, Any]
    processing_time: float

# Enhanced import endpoints with AI agent integration
@router.post("/it-assets/import-ai", response_model=AIImportResponse)
async def import_it_assets_ai(
    file: UploadFile = FastAPIFile(...),
    ai_mode: str = "ensemble",
    validation_level: str = "moderate", 
    auto_correct: bool = True,
    current_user: User = Depends(get_current_user),
        db: Session = Depends(get_db)
):
    """Enhanced IT assets import with AI agent capabilities"""
    
    if not check_permission(current_user, Module.AI_ENHANCED, Permission.CREATE):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    
    try:
        start_time = datetime.now()
        
        # Read and validate file
        content = await file.read()
        file_content = content.decode('utf-8')
        
        # Detect file type
        file_type = "csv"
        if file.filename:
            if file.filename.endswith('.xlsx'):
                file_type = "excel"
            elif file.filename.endswith('.json'):
                file_type = "json"
        
        # Prepare AI import request
        import_request = {
            "file_content": file_content,
            "file_type": file_type,
            "module": "IT_ASSETS",
            "validation_level": validation_level,
            "auto_correct": auto_correct,
            "mapping_preferences": {}
        }
        
        # Process through AI agent
        ai_result = await ai_agent_controller.process_import_request(import_request, ai_mode)
        
        # Simulate import process based on AI analysis
        imported_count = 0
        if ai_result.get("validation", {}).get("validation_score", 0) > 70:
            # Extract data based on AI mapping
            mapping = ai_result.get("mapping", {})
            if mapping.get("mappings"):
                # Parse CSV data
                csv_reader = csv.DictReader(io.StringIO(file_content))
                imported_count = sum(1 for _ in csv_reader)
        
        processing_time = (datetime.now() - start_time).total_seconds()
        
        return AIImportResponse(
            status="success",
            imported_count=imported_count,
            validation_report=ai_result.get("validation", {}),
            ai_insights={
                "structure_analysis": ai_result.get("structure_analysis", {}),
                "mapping_confidence": ai_result.get("mapping", {}).get("confidence", 0),
                "recommendations": ai_result.get("recommendations", [])
            },
            warnings=ai_result.get("validation", {}).get("warnings", []),
            recommendations=ai_result.get("recommendations", []),
            processing_time=processing_time
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"AI import processing failed: {str(e)}"
        )

@router.post("/telecom/import-ai", response_model=AIImportResponse)
async def import_telecom_ai(
    file: UploadFile = FastAPIFile(...),
    ai_mode: str = "ensemble",
    validation_level: str = "moderate",
    auto_correct: bool = True,
    current_user: User = Depends(get_current_user),
        db: Session = Depends(get_db)
):
    """Enhanced telecom import with AI agent capabilities"""
    
    if not check_permission(current_user, Module.AI_ENHANCED, Permission.CREATE):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    
    try:
        start_time = datetime.now()
        
        # Read and validate file
        content = await file.read()
        file_content = content.decode('utf-8')
        
        # Detect file type
        file_type = "csv"
        if file.filename:
            if file.filename.endswith('.xlsx'):
                file_type = "excel"
            elif file.filename.endswith('.json'):
                file_type = "json"
        
        # Prepare AI import request
        import_request = {
            "file_content": file_content,
            "file_type": file_type,
            "module": "TELECOM",
            "validation_level": validation_level,
            "auto_correct": auto_correct
        }
        
        # Process through AI agent
        ai_result = await ai_agent_controller.process_import_request(import_request, ai_mode)
        
        # Simulate import process
        imported_count = 0
        if ai_result.get("validation", {}).get("validation_score", 0) > 70:
            csv_reader = csv.DictReader(io.StringIO(file_content))
            imported_count = sum(1 for _ in csv_reader)
        
        processing_time = (datetime.now() - start_time).total_seconds()
        
        return AIImportResponse(
            status="success",
            imported_count=imported_count,
            validation_report=ai_result.get("validation", {}),
            ai_insights={
                "structure_analysis": ai_result.get("structure_analysis", {}),
                "mapping_confidence": ai_result.get("mapping", {}).get("confidence", 0),
                "recommendations": ai_result.get("recommendations", [])
            },
            warnings=ai_result.get("validation", {}).get("warnings", []),
            recommendations=ai_result.get("recommendations", []),
            processing_time=processing_time
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"AI telecom import processing failed: {str(e)}"
        )

# Enhanced export endpoints with AI agent integration
@router.post("/export-ai")
async def export_data_ai(
    request: AIExportRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Enhanced data export with AI agent capabilities"""
    
    # Check permissions based on module
    module_permissions = {
        "IT_ASSETS": (Module.IT_ASSETS, Permission.VIEW),
        "TELECOM": (Module.TELECOM, Permission.VIEW),
        "FINANCE": (Module.FINANCE, Permission.VIEW)
    }
    
    module_perm = module_permissions.get(request.module)
    if not module_perm or not check_permission(current_user, Module.AI_ENHANCED, module_perm[1]):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    
    try:
        start_time = datetime.now()
        
        # Get sample data based on module (in real implementation, this would come from database)
        sample_data = get_sample_data(request.module)
        
        # Prepare AI export request
        export_request = {
            "data": sample_data,
            "format": request.format,
            "filters": request.filters or {},
            "template": request.template,
            "include_ai_insights": request.include_ai_insights
        }
        
        # Process through AI agent
        ai_result = await ai_agent_controller.process_export_request(export_request, request.ai_mode)
        
        # Generate export file based on AI optimization
        export_data = ai_result.get("data", [])
        
        processing_time = (datetime.now() - start_time).total_seconds()
        
        return {
            "status": "success",
            "format": request.format,
            "record_count": len(export_data),
            "ai_insights": {
                "quality_report": ai_result.get("quality_report", {}),
                "template_used": ai_result.get("template", {}),
                "optimization_notes": ai_result.get("quality_report", {}).get("recommendations", [])
            },
            "processing_time": processing_time,
            "download_url": f"/api/v1/ai/download-export?format={request.format}&timestamp={start_time.isoformat()}"
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"AI export processing failed: {str(e)}"
        )

# Enhanced budget calculation endpoints with AI agent integration
@router.post("/budget/calculate-ai", response_model=AIBudgetResponse)
async def calculate_budget_ai(
    request: AIBudgetRequest,
    current_user: User = Depends(get_current_user),
        db: Session = Depends(get_db)
):
    """Enhanced budget calculation with AI agent capabilities"""
    
    if not check_permission(current_user, Module.AI_ENHANCED, Permission.VIEW):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    
    try:
        start_time = datetime.now()
        
        # Prepare AI budget request
        budget_request = {
            "calculation_type": request.calculation_type,
            "data_scope": request.data_scope,
            "include_predictions": request.include_predictions,
            "currency": request.currency,
            "time_period": request.time_period
        }
        
        # Process through AI agent
        ai_result = await ai_agent_controller.process_budget_calculation(budget_request, request.ai_mode)
        
        processing_time = (datetime.now() - start_time).total_seconds()
        
        return AIBudgetResponse(
            status="success",
            budget_calculation=ai_result.get("budget_calculation", {}),
            financial_analysis=ai_result.get("financial_analysis", {}),
            predictions=ai_result.get("predictions") if request.include_predictions else None,
            optimization_opportunities=ai_result.get("optimizations", []),
            compliance_analysis=ai_result.get("compliance_analysis", {}),
            processing_time=processing_time
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"AI budget calculation failed: {str(e)}"
        )

# AI-powered data analysis endpoints
@router.post("/analyze/data-quality")
async def analyze_data_quality(
    file: UploadFile = FastAPIFile(...),
    module: str = "IT_ASSETS",
    current_user: User = Depends(get_current_user),
        db: Session = Depends(get_db)
):
    """AI-powered data quality analysis"""
    
    if not check_permission(current_user, Module.AI_ENHANCED, Permission.VIEW):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    
    try:
        # Read file content
        content = await file.read()
        file_content = content.decode('utf-8')
        
        # Detect file type
        file_type = "csv"
        if file.filename:
            if file.filename.endswith('.xlsx'):
                file_type = "excel"
            elif file.filename.endswith('.json'):
                file_type = "json"
        
        # Use AI agent for analysis
        import_request = {
            "file_content": file_content,
            "file_type": file_type,
            "module": module,
            "validation_level": "strict"
        }
        
        ai_result = await ai_agent_controller.process_import_request(import_request, "ensemble")
        
        return {
            "status": "success",
            "quality_score": ai_result.get("validation", {}).get("validation_score", 0),
            "structure_analysis": ai_result.get("structure_analysis", {}),
            "validation_report": ai_result.get("validation", {}),
            "recommendations": ai_result.get("recommendations", [])
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Data quality analysis failed: {str(e)}"
        )

@router.post("/analyze/budget-optimization")
async def analyze_budget_optimization(
    data_scope: Dict[str, Any],
    current_user: User = Depends(get_current_user),
        db: Session = Depends(get_db)
):
    """AI-powered budget optimization analysis"""
    
    if not check_permission(current_user, Module.AI_ENHANCED, Permission.VIEW):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    
    try:
        budget_request = {
            "calculation_type": "comprehensive",
            "data_scope": data_scope,
            "include_predictions": True,
            "currency": "USD",
            "time_period": "annual"
        }
        
        ai_result = await ai_agent_controller.process_budget_calculation(budget_request, "ensemble")
        
        return {
            "status": "success",
            "optimization_opportunities": ai_result.get("optimizations", []),
            "financial_analysis": ai_result.get("financial_analysis", {}),
            "compliance_analysis": ai_result.get("compliance_analysis", {}),
            "recommendations": [
                "Consider bulk purchasing for cost savings",
                "Review vendor contracts for optimization opportunities",
                "Implement predictive maintenance to reduce costs"
            ]
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Budget optimization analysis failed: {str(e)}"
        )

# Utility function to get sample data
def get_sample_data(module: str) -> List[Dict[str, Any]]:
    """Get sample data for demonstration"""
    sample_data = {
        "IT_ASSETS": [
            {
                "id": 1,
                "name": "Dell Laptop XPS 15",
                "status": "Active",
                "type": "laptop",
                "manufacture": "Dell",
                "model": "XPS 15 9520",
                "serial_number": "DLXPS15001",
                "owner_name": "John Doe",
                "company": "Tech Corp",
                "purchase_date": "2023-01-15",
                "purchase_price": 1800.00,
                "warranty_date": "2026-01-15"
            },
            {
                "id": 2,
                "name": "HP Desktop Workstation",
                "status": "Active",
                "type": "desktop",
                "manufacture": "HP",
                "model": "Z2 G9",
                "serial_number": "HPZ2001",
                "owner_name": "Jane Smith",
                "company": "Tech Corp",
                "purchase_date": "2023-03-20",
                "purchase_price": 2200.00,
                "warranty_date": "2026-03-20"
            }
        ],
        "TELECOM": [
            {
                "id": 1,
                "providers": "Verizon",
                "sim_number": "1234567890123456789",
                "owner_name": "John Doe",
                "company": "Tech Corp",
                "subscription_type": "Unlimited",
                "subscription_cost": 85.00,
                "subscription_date": "2023-01-01"
            }
        ],
        "FINANCE": [
            {
                "id": 1,
                "category": "Hardware",
                "amount": 1800.00,
                "transaction_type": "Expense",
                "date": "2023-01-15"
            },
            {
                "id": 2,
                "category": "Software",
                "amount": 500.00,
                "transaction_type": "Expense",
                "date": "2023-02-01"
            }
        ]
    }
    return sample_data.get(module, [])
