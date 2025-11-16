import asyncio
import json
import pandas as pd
from typing import Dict, Any, Optional, List, Union
from abc import ABC, abstractmethod
from datetime import datetime
from app.services.deepseek import deepseek_service
from app.core.config import settings
from app.core.database import SessionLocal
from app.models.settings import Setting
from app.services.ai_error_handler import ai_error_handler, AIValidationError, AIProcessingError

class BaseAIAgent(ABC):
    """Base class for all AI agents"""
    
    def __init__(self, model_name: str, timeout: int = 30):
        self.model_name = model_name
        self.timeout = timeout
        self.service = deepseek_service
    
    @abstractmethod
    async def process_request(self, request_data: Dict[str, Any]) -> Dict[str, Any]:
        """Process AI request"""
        pass
    
    async def call_ai_service(self, messages: List[Dict[str, Any]], temperature: float = 0.1) -> Dict[str, Any]:
        """Call AI service with error handling"""
        try:
            result = await self.service.chat_completion(
                messages=messages,
                model=self.model_name,
                temperature=temperature
            )
            return result
        except Exception as e:
            # Use centralized error handling
            raise ai_error_handler.handle_ai_service_error(e, f"AI service call for {self.model_name}")

class ImportAgent(BaseAIAgent):
    """AI Agent for intelligent import operations"""
    
    def __init__(self):
        super().__init__(model_name="qwen3-32b", timeout=60)
    
    async def process_request(self, request_data: Dict[str, Any]) -> Dict[str, Any]:
        """Process import request with AI assistance"""
        
        file_content = request_data.get("file_content")
        file_type = request_data.get("file_type", "csv")
        module = request_data.get("module", "IT_ASSETS")
        validation_level = request_data.get("validation_level", "moderate")
        auto_correct = request_data.get("auto_correct", True)
        
        # Step 1: Analyze file structure
        structure_analysis = await self.analyze_file_structure(file_content, file_type)
        
        # Step 2: Generate intelligent mapping
        mapping_result = await self.generate_intelligent_mapping(
            structure_analysis, module
        )
        
        # Step 3: Validate data quality
        validation_result = await self.validate_data_quality(
            file_content, mapping_result, validation_level
        )
        
        # Step 4: Generate import recommendations
        recommendations = await self.generate_import_recommendations(
            structure_analysis, validation_result
        )
        
        return {
            "structure_analysis": structure_analysis,
            "mapping": mapping_result,
            "validation": validation_result,
            "recommendations": recommendations,
            "status": "analyzed"
        }
    
    async def analyze_file_structure(self, file_content: str, file_type: str) -> Dict[str, Any]:
        """Analyze file structure using AI"""
        
        prompt = f"""
        Analyze this {file_type.upper()} file content and provide detailed structure analysis:
        
        File Content:
        {file_content[:2000]}  # First 2000 characters for analysis
        
        Please provide:
        1. Column headers and their data types
        2. Data quality indicators (completeness, consistency)
        3. Potential data anomalies or issues
        4. Recommended data transformations
        5. File format compliance assessment
        
        Return JSON format with keys: columns, data_types, quality_score, issues, recommendations
        """
        
        messages = [{"role": "user", "content": prompt}]
        result = await self.call_ai_service(messages, temperature=0.2)
        
        try:
            return json.loads(result.get("content", "{}"))
        except:
            return {
                "columns": [],
                "data_types": {},
                "quality_score": 0,
                "issues": ["Could not parse file structure"],
                "recommendations": ["Manual review required"]
            }
    
    async def generate_intelligent_mapping(self, structure_analysis: Dict[str, Any], module: str) -> Dict[str, Any]:
        """Generate intelligent field mapping using AI"""
        
        target_schema = self.get_target_schema(module)
        
        prompt = f"""
        Generate intelligent field mapping for import operation:
        
        Source Structure:
        {json.dumps(structure_analysis, indent=2)}
        
        Target Schema:
        {json.dumps(target_schema, indent=2)}
        
        Create optimal field mappings considering:
        1. Semantic similarity between field names
        2. Data type compatibility
        3. Business logic requirements
        4. Data transformation needs
        5. Default value assignments
        
        Return JSON with mapping confidence scores and transformation rules.
        """
        
        messages = [{"role": "user", "content": prompt}]
        result = await self.call_ai_service(messages, temperature=0.1)
        
        try:
            return json.loads(result.get("content", "{}"))
        except:
            return {"mappings": {}, "confidence": 0, "transformations": {}}
    
    async def validate_data_quality(self, file_content: str, mapping_result: Dict[str, Any], validation_level: str) -> Dict[str, Any]:
        """Validate data quality using AI"""
        
        prompt = f"""
        Validate data quality for import operation:
        
        File Content Sample:
        {file_content[:1500]}
        
        Mapping Configuration:
        {json.dumps(mapping_result, indent=2)}
        
        Validation Level: {validation_level}
        
        Check for:
        1. Data completeness and missing values
        2. Data format consistency
        3. Business rule compliance
        4. Duplicate records
        5. Outliers and anomalies
        6. Referential integrity
        
        Return detailed validation report with severity levels.
        """
        
        messages = [{"role": "user", "content": prompt}]
        result = await self.call_ai_service(messages, temperature=0.2)
        
        try:
            return json.loads(result.get("content", "{}"))
        except:
            return {
                "validation_score": 0,
                "errors": [],
                "warnings": [],
                "info": ["Validation could not be completed"]
            }
    
    async def generate_import_recommendations(self, structure_analysis: Dict[str, Any], validation_result: Dict[str, Any]) -> List[str]:
        """Generate import recommendations using AI"""
        
        prompt = f"""
        Generate import recommendations based on analysis:
        
        Structure Analysis:
        {json.dumps(structure_analysis, indent=2)}
        
        Validation Results:
        {json.dumps(validation_result, indent=2)}
        
        Provide actionable recommendations for:
        1. Data preprocessing steps
        2. Import strategy optimization
        3. Risk mitigation
        4. Quality improvement
        5. Automation opportunities
        
        Return as list of recommendation strings.
        """
        
        messages = [{"role": "user", "content": prompt}]
        result = await self.call_ai_service(messages, temperature=0.3)
        
        try:
            content = result.get("content", "[]")
            recommendations = json.loads(content) if content.startswith("[") else [content]
            return recommendations if isinstance(recommendations, list) else [str(recommendations)]
        except:
            return ["Manual review recommended"]
    
    def get_target_schema(self, module: str) -> Dict[str, Any]:
        """Get target schema for different modules"""
        schemas = {
            "IT_ASSETS": {
                "name": {"type": "string", "required": True},
                "status": {"type": "string", "required": False},
                "type": {"type": "string", "required": False},
                "manufacture": {"type": "string", "required": False},
                "model": {"type": "string", "required": False},
                "host_name": {"type": "string", "required": False},
                "serial_number": {"type": "string", "required": False},
                "owner_name": {"type": "string", "required": False},
                "company": {"type": "string", "required": False},
                "purchase_date": {"type": "date", "required": False},
                "purchase_price": {"type": "number", "required": False},
                "warranty_date": {"type": "date", "required": False}
            },
            "TELECOM": {
                "providers": {"type": "string", "required": True},
                "sim_number": {"type": "string", "required": False},
                "owner_name": {"type": "string", "required": False},
                "company": {"type": "string", "required": False},
                "subscription_type": {"type": "string", "required": False},
                "subscription_cost": {"type": "number", "required": False},
                "subscription_date": {"type": "date", "required": False}
            }
        }
        return schemas.get(module, {})

class ExportAgent(BaseAIAgent):
    """AI Agent for intelligent export operations"""
    
    def __init__(self):
        super().__init__(model_name="deepseek-v3.1", timeout=45)
    
    async def process_request(self, request_data: Dict[str, Any]) -> Dict[str, Any]:
        """Process export request with AI assistance"""
        
        data = request_data.get("data")
        export_format = request_data.get("format", "csv")
        filters = request_data.get("filters", {})
        template = request_data.get("template")
        
        # Step 1: Analyze data and apply intelligent filters
        filtered_data = await self.apply_intelligent_filters(data, filters)
        
        # Step 2: Generate export template if not provided
        if not template:
            template = await self.generate_export_template(filtered_data, export_format)
        
        # Step 3: Optimize data for export format
        optimized_data = await self.optimize_export_data(filtered_data, export_format, template)
        
        # Step 4: Generate quality report
        quality_report = await self.generate_export_quality_report(optimized_data)
        
        return {
            "data": optimized_data,
            "format": export_format,
            "template": template,
            "quality_report": quality_report,
            "status": "prepared"
        }
    
    async def apply_intelligent_filters(self, data: List[Dict[str, Any]], filters: Dict[str, Any]) -> List[Dict[str, Any]]:
        """Apply intelligent filters using AI"""
        
        prompt = f"""
        Apply intelligent data filtering:
        
        Data Sample:
        {json.dumps(data[:5], indent=2)}
        
        Filter Criteria:
        {json.dumps(filters, indent=2)}
        
        Apply semantic filtering, date range filtering, and business logic filtering.
        Return the filtered dataset that best matches the criteria.
        """
        
        messages = [{"role": "user", "content": prompt}]
        result = await self.call_ai_service(messages, temperature=0.2)
        
        try:
            content = result.get("content", "[]")
            return json.loads(content) if isinstance(content, str) else data
        except:
            return data
    
    async def generate_export_template(self, data: List[Dict[str, Any]], export_format: str) -> Dict[str, Any]:
        """Generate intelligent export template"""
        
        prompt = f"""
        Generate optimal export template for {export_format.upper()} format:
        
        Data Structure:
        {json.dumps(data[0] if data else {}, indent=2)}
        
        Create template with:
        1. Optimal column ordering
        2. Appropriate data formatting
        3. Header styling and naming
        4. Business-relevant groupings
        5. Export format optimizations
        
        Return template configuration.
        """
        
        messages = [{"role": "user", "content": prompt}]
        result = await self.call_ai_service(messages, temperature=0.1)
        
        try:
            return json.loads(result.get("content", "{}"))
        except:
            return {"columns": list(data[0].keys()) if data else [], "formatting": {}}
    
    async def optimize_export_data(self, data: List[Dict[str, Any]], export_format: str, template: Dict[str, Any]) -> List[Dict[str, Any]]:
        """Optimize data for export format"""
        
        prompt = f"""
        Optimize data for {export_format.upper()} export:
        
        Raw Data Sample:
        {json.dumps(data[:3], indent=2)}
        
        Template Configuration:
        {json.dumps(template, indent=2)}
        
        Apply data transformations:
        1. Format data according to template
        2. Apply business logic formatting
        3. Handle missing values appropriately
        4. Optimize for export performance
        
        Return optimized dataset.
        """
        
        messages = [{"role": "user", "content": prompt}]
        result = await self.call_ai_service(messages, temperature=0.2)
        
        try:
            content = result.get("content", "[]")
            return json.loads(content) if isinstance(content, str) else data
        except:
            return data
    
    async def generate_export_quality_report(self, data: List[Dict[str, Any]]) -> Dict[str, Any]:
        """Generate export quality report"""
        
        prompt = f"""
        Generate quality report for export data:
        
        Data Summary:
        Total Records: {len(data)}
        Sample Record: {json.dumps(data[0] if data else {}, indent=2)}
        
        Assess:
        1. Data completeness
        2. Format consistency
        3. Business rule compliance
        4. Export readiness
        5. Potential issues
        
        Return comprehensive quality report.
        """
        
        messages = [{"role": "user", "content": prompt}]
        result = await self.call_ai_service(messages, temperature=0.2)
        
        try:
            return json.loads(result.get("content", "{}"))
        except:
            return {"quality_score": 0, "issues": [], "recommendations": []}

class BudgetAgent(BaseAIAgent):
    """AI Agent for intelligent budget calculations and analysis"""
    
    def __init__(self):
        super().__init__(model_name="qwen3-32b", timeout=90)
    
    async def process_request(self, request_data: Dict[str, Any]) -> Dict[str, Any]:
        """Process budget calculation request with AI analysis"""
        
        data_scope = request_data.get("data_scope", {})
        calculation_type = request_data.get("calculation_type", "comprehensive")
        include_predictions = request_data.get("include_predictions", True)
        currency = request_data.get("currency", "USD")
        
        # Step 1: Analyze financial data
        financial_analysis = await self.analyze_financial_data(data_scope)
        
        # Step 2: Calculate comprehensive budget
        budget_calculation = await self.calculate_comprehensive_budget(
            financial_analysis, calculation_type, currency
        )
        
        # Step 3: Generate predictions if requested
        predictions = {}
        if include_predictions:
            predictions = await self.generate_budget_predictions(financial_analysis)
        
        # Step 4: Identify optimization opportunities
        optimizations = await self.identify_optimization_opportunities(budget_calculation)
        
        # Step 5: Generate compliance analysis
        compliance_analysis = await self.analyze_compliance(budget_calculation)
        
        return {
            "financial_analysis": financial_analysis,
            "budget_calculation": budget_calculation,
            "predictions": predictions,
            "optimizations": optimizations,
            "compliance_analysis": compliance_analysis,
            "status": "calculated"
        }
    
    async def analyze_financial_data(self, data_scope: Dict[str, Any]) -> Dict[str, Any]:
        """Analyze financial data using AI"""
        
        prompt = f"""
        Analyze financial data for budget calculation:
        
        Data Scope:
        {json.dumps(data_scope, indent=2)}
        
        Provide comprehensive analysis including:
        1. Cost categorization and trends
        2. Spending pattern identification
        3. Seasonal variations
        4. Anomaly detection
        5. Risk assessment
        6. Benchmark comparisons
        
        Return detailed financial analysis.
        """
        
        messages = [{"role": "user", "content": prompt}]
        result = await self.call_ai_service(messages, temperature=0.2)
        
        try:
            return json.loads(result.get("content", "{}"))
        except:
            return {"analysis": "Could not complete financial analysis", "risks": [], "trends": {}}
    
    async def calculate_comprehensive_budget(self, financial_analysis: Dict[str, Any], calculation_type: str, currency: str) -> Dict[str, Any]:
        """Calculate comprehensive budget using AI"""
        
        prompt = f"""
        Calculate {calculation_type.upper()} budget based on financial analysis:
        
        Financial Analysis:
        {json.dumps(financial_analysis, indent=2)}
        
        Currency: {currency}
        
        Include calculations for:
        1. Total budget requirements
        2. Category-wise allocations
        3. Contingency reserves
        4. Growth projections
        5. Cost optimization opportunities
        6. ROI analysis
        
        Return comprehensive budget calculation.
        """
        
        messages = [{"role": "user", "content": prompt}]
        result = await self.call_ai_service(messages, temperature=0.1)
        
        try:
            return json.loads(result.get("content", "{}"))
        except:
            return {"total_budget": 0, "allocations": {}, "contingency": 0}
    
    async def generate_budget_predictions(self, financial_analysis: Dict[str, Any]) -> Dict[str, Any]:
        """Generate budget predictions using AI"""
        
        prompt = f"""
        Generate budget predictions based on financial analysis:
        
        Financial Analysis:
        {json.dumps(financial_analysis, indent=2)}
        
        Provide predictions for:
        1. Next quarter budget requirements
        2. Annual budget projections
        3. Cost trend forecasts
        4. Seasonal adjustments
        5. Growth scenario analysis
        6. Risk-adjusted projections
        
        Return detailed predictions with confidence intervals.
        """
        
        messages = [{"role": "user", "content": prompt}]
        result = await self.call_ai_service(messages, temperature=0.3)
        
        try:
            return json.loads(result.get("content", "{}"))
        except:
            return {"quarterly": {}, "annual": {}, "confidence": "low"}
    
    async def identify_optimization_opportunities(self, budget_calculation: Dict[str, Any]) -> List[Dict[str, Any]]:
        """Identify budget optimization opportunities using AI"""
        
        prompt = f"""
        Identify budget optimization opportunities:
        
        Budget Calculation:
        {json.dumps(budget_calculation, indent=2)}
        
        Find opportunities for:
        1. Cost reduction strategies
        2. Resource optimization
        3. Process improvements
        4. Vendor negotiations
        5. Technology upgrades
        6. Efficiency gains
        
        Return list of optimization opportunities with impact assessments.
        """
        
        messages = [{"role": "user", "content": prompt}]
        result = await self.call_ai_service(messages, temperature=0.2)
        
        try:
            content = result.get("content", "[]")
            return json.loads(content) if isinstance(content, str) else []
        except:
            return []
    
    async def analyze_compliance(self, budget_calculation: Dict[str, Any]) -> Dict[str, Any]:
        """Analyze budget compliance using AI"""
        
        prompt = f"""
        Analyze budget compliance and regulatory requirements:
        
        Budget Calculation:
        {json.dumps(budget_calculation, indent=2)}
        
        Assess compliance with:
        1. Financial regulations
        2. Industry standards
        3. Internal policies
        4. Audit requirements
        5. Tax implications
        6. Reporting standards
        
        Return compliance analysis with recommendations.
        """
        
        messages = [{"role": "user", "content": prompt}]
        result = await self.call_ai_service(messages, temperature=0.1)
        
        try:
            return json.loads(result.get("content", "{}"))
        except:
            return {"compliant": False, "issues": [], "recommendations": []}

class AIAgentController:
    """Main controller for orchestrating AI agent operations"""
    
    def __init__(self):
        self.qwen_agent = ImportAgent()  # Qwen3-32B for import operations
        self.deepseek_agent = ExportAgent()  # DeepSeek-v3.1 for export operations
        self.budget_agent = BudgetAgent()  # Specialized budget agent
        self.ensemble_agent = EnsembleAgent()  # Ensemble approach
    
    async def process_import_request(self, request_data: Dict[str, Any], ai_mode: str = "ensemble") -> Dict[str, Any]:
        """Process import request with selected AI mode"""
        
        if ai_mode == "qwen":
            return await self.qwen_agent.process_request(request_data)
        elif ai_mode == "deepseek":
            # DeepSeek can also handle imports with different approach
            return await self.qwen_agent.process_request(request_data)  # Reuse Qwen logic
        elif ai_mode == "ensemble":
            return await self.ensemble_agent.process_import_ensemble(request_data)
        else:
            raise ValueError(f"Unknown AI mode: {ai_mode}")
    
    async def process_export_request(self, request_data: Dict[str, Any], ai_mode: str = "deepseek") -> Dict[str, Any]:
        """Process export request with selected AI mode"""
        
        if ai_mode == "deepseek":
            return await self.deepseek_agent.process_request(request_data)
        elif ai_mode == "ensemble":
            return await self.ensemble_agent.process_export_ensemble(request_data)
        else:
            raise ValueError(f"Unknown AI mode: {ai_mode}")
    
    async def process_budget_calculation(self, request_data: Dict[str, Any], ai_mode: str = "ensemble") -> Dict[str, Any]:
        """Process budget calculation with selected AI mode"""
        
        if ai_mode == "budget":
            return await self.budget_agent.process_request(request_data)
        elif ai_mode == "ensemble":
            return await self.ensemble_agent.process_budget_ensemble(request_data)
        else:
            raise ValueError(f"Unknown AI mode: {ai_mode}")

class EnsembleAgent:
    """Ensemble agent that combines multiple AI models for better results"""
    
    def __init__(self):
        self.qwen_agent = ImportAgent()
        self.deepseek_agent = ExportAgent()
        self.budget_agent = BudgetAgent()
    
    async def process_import_ensemble(self, request_data: Dict[str, Any]) -> Dict[str, Any]:
        """Process import using ensemble approach"""
        
        # Get results from both agents
        qwen_result = await self.qwen_agent.process_request(request_data)
        
        # Combine and validate results
        ensemble_result = {
            "qwen_result": qwen_result,
            "ensemble_method": "qwen_primary",
            "confidence_score": self.calculate_confidence(qwen_result),
            "recommendations": qwen_result.get("recommendations", [])
        }
        
        return ensemble_result
    
    async def process_export_ensemble(self, request_data: Dict[str, Any]) -> Dict[str, Any]:
        """Process export using ensemble approach"""
        
        # Get results from DeepSeek agent
        deepseek_result = await self.deepseek_agent.process_request(request_data)
        
        ensemble_result = {
            "deepseek_result": deepseek_result,
            "ensemble_method": "deepseek_primary",
            "confidence_score": self.calculate_confidence(deepseek_result),
            "quality_report": deepseek_result.get("quality_report", {})
        }
        
        return ensemble_result
    
    async def process_budget_ensemble(self, request_data: Dict[str, Any]) -> Dict[str, Any]:
        """Process budget calculation using ensemble approach"""
        
        # Get results from budget agent
        budget_result = await self.budget_agent.process_request(request_data)
        
        ensemble_result = {
            "budget_result": budget_result,
            "ensemble_method": "budget_specialist",
            "confidence_score": self.calculate_confidence(budget_result),
            "optimization_opportunities": budget_result.get("optimizations", [])
        }
        
        return ensemble_result
    
    def calculate_confidence(self, result: Dict[str, Any]) -> float:
        """Calculate confidence score based on result quality"""
        
        # Simple confidence calculation based on result completeness
        if not result:
            return 0.0
        
        # Check for key fields and data quality indicators
        confidence_factors = []
        
        if "status" in result:
            confidence_factors.append(1.0 if result["status"] in ["success", "calculated", "analyzed"] else 0.5)
        
        if "recommendations" in result and result["recommendations"]:
            confidence_factors.append(0.8)
        
        if "quality_score" in result:
            confidence_factors.append(float(result["quality_score"]) / 100.0)
        
        # Return average confidence
        return sum(confidence_factors) / len(confidence_factors) if confidence_factors else 0.5

# Global instance
ai_agent_controller = AIAgentController()
