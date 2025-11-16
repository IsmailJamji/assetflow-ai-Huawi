from sqlalchemy import Column, Integer, String, Text, DateTime, Boolean, Float, JSON, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.core.database import Base
from datetime import datetime
from typing import Optional, Dict, Any

class AIAgentConfig(Base):
    """AI Agent Configuration Model"""
    
    __tablename__ = "ai_agent_configs"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False, unique=True)
    description = Column(Text, nullable=True)
    agent_type = Column(String(50), nullable=False)  # import, export, budget, ensemble
    model_name = Column(String(100), nullable=False)
    api_endpoint = Column(String(500), nullable=False)
    api_key_reference = Column(String(200), nullable=True)  # Reference to settings key
    configuration = Column(JSON, nullable=False, default=dict)
    is_active = Column(Boolean, default=True, nullable=False)
    timeout_seconds = Column(Integer, default=30, nullable=False)
    max_retries = Column(Integer, default=3, nullable=False)
    rate_limit_per_minute = Column(Integer, default=60, nullable=False)
    created_at = Column(DateTime, default=func.now(), nullable=False)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now(), nullable=False)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    
    # Relationships
    creator = relationship("User", back_populates="ai_agent_configs")
    operations = relationship("AIAgentOperation", back_populates="agent_config")

class AIAgentOperation(Base):
    """AI Agent Operation Log Model"""
    
    __tablename__ = "ai_agent_operations"
    
    id = Column(Integer, primary_key=True, index=True)
    agent_config_id = Column(Integer, ForeignKey("ai_agent_configs.id"), nullable=False)
    operation_type = Column(String(100), nullable=False)  # import, export, budget, analysis
    module = Column(String(100), nullable=True)  # IT_ASSETS, TELECOM, FINANCE
    status = Column(String(50), nullable=False)  # started, success, failed, error
    input_data = Column(JSON, nullable=True)
    output_data = Column(JSON, nullable=True)
    error_message = Column(Text, nullable=True)
    processing_time_seconds = Column(Float, nullable=True)
    file_name = Column(String(500), nullable=True)
    file_size_bytes = Column(Integer, nullable=True)
    record_count = Column(Integer, nullable=True)
    validation_score = Column(Float, nullable=True)
    ai_confidence_score = Column(Float, nullable=True)
    cost_optimization_found = Column(Float, nullable=True)
    recommendations_generated = Column(Integer, nullable=True)
    created_at = Column(DateTime, default=func.now(), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    
    # Relationships
    agent_config = relationship("AIAgentConfig", back_populates="operations")
    user = relationship("User", back_populates="ai_operations")

class AIAgentModelPerformance(Base):
    """AI Model Performance Tracking Model"""
    
    __tablename__ = "ai_agent_model_performance"
    
    id = Column(Integer, primary_key=True, index=True)
    model_name = Column(String(100), nullable=False)
    operation_type = Column(String(100), nullable=False)
    total_requests = Column(Integer, default=0, nullable=False)
    successful_requests = Column(Integer, default=0, nullable=False)
    failed_requests = Column(Integer, default=0, nullable=False)
    average_response_time_ms = Column(Float, nullable=True)
    average_confidence_score = Column(Float, nullable=True)
    total_cost_usd = Column(Float, default=0.0, nullable=False)
    last_used_at = Column(DateTime, nullable=True)
    performance_metrics = Column(JSON, nullable=False, default=dict)
    created_at = Column(DateTime, default=func.now(), nullable=False)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now(), nullable=False)

class AIAgentBudgetAnalysis(Base):
    """AI Agent Budget Analysis Results Model"""
    
    __tablename__ = "ai_agent_budget_analysis"
    
    id = Column(Integer, primary_key=True, index=True)
    analysis_name = Column(String(200), nullable=False)
    calculation_type = Column(String(100), nullable=False)  # basic, comprehensive, predictive
    currency = Column(String(10), default="USD", nullable=False)
    time_period = Column(String(50), nullable=False)  # monthly, quarterly, annual
    total_budget_calculated = Column(Float, nullable=False)
    budget_breakdown = Column(JSON, nullable=False, default=dict)
    predictions = Column(JSON, nullable=True)
    optimization_opportunities = Column(JSON, nullable=True)
    risk_assessment = Column(JSON, nullable=True)
    compliance_status = Column(String(50), nullable=True)
    confidence_score = Column(Float, nullable=True)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=func.now(), nullable=False)
    
    # Relationships
    creator = relationship("User", back_populates="ai_budget_analyses")

class AIAgentImportMapping(Base):
    """AI Agent Import Mapping Templates Model"""
    
    __tablename__ = "ai_agent_import_mappings"
    
    id = Column(Integer, primary_key=True, index=True)
    template_name = Column(String(200), nullable=False)
    module = Column(String(100), nullable=False)  # IT_ASSETS, TELECOM, FINANCE
    source_format = Column(String(50), nullable=False)  # CSV, Excel, JSON
    target_schema = Column(JSON, nullable=False, default=dict)
    field_mappings = Column(JSON, nullable=False, default=dict)
    transformation_rules = Column(JSON, nullable=True)
    validation_rules = Column(JSON, nullable=True)
    confidence_score = Column(Float, nullable=True)
    is_system_template = Column(Boolean, default=False, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    usage_count = Column(Integer, default=0, nullable=False)
    average_validation_score = Column(Float, nullable=True)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=func.now(), nullable=False)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now(), nullable=False)
    
    # Relationships
    creator = relationship("User", back_populates="ai_import_mappings")