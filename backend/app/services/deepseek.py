import httpx
import json
import re
from typing import Optional, Dict, Any
from app.core.config import settings
from app.core.database import SessionLocal
from app.models.settings import Setting

class DeepSeekService:
    def __init__(self):
        self.api_url = settings.DEEPSEEK_API_URL
        self._api_key = None
        self._api_key_cache_time = None
        self._cache_ttl = 30  # Cache API key and model for 30 seconds
        self._model_cache = {}
        self._model_cache_time = {}
        self._load_api_key()
    
    def _load_api_key(self, force_refresh=False):
        """Load API key from database first, fallback to config"""
        import time
        
        # Use cached key if still valid
        if not force_refresh and self._api_key and self._api_key_cache_time:
            if time.time() - self._api_key_cache_time < self._cache_ttl:
                return
        
        db = SessionLocal()
        try:
            # Ensure settings table exists
            from app.core.database import Base, engine
            Base.metadata.create_all(bind=engine, tables=[Setting.__table__])
            
            setting = db.query(Setting).filter(Setting.key == "deepseek_api_key").first()
            if setting and setting.value and setting.value.strip():
                # Validate API key format (should start with 'sk-')
                api_key_value = setting.value.strip()
                if api_key_value.startswith('sk-') or len(api_key_value) > 20:
                    self._api_key = api_key_value
                    self._api_key_cache_time = time.time()
                else:
                    # Invalid format, use config fallback
                    self._api_key = settings.DEEPSEEK_API_KEY
                    self._api_key_cache_time = time.time()
            else:
                # Fallback to config
                self._api_key = settings.DEEPSEEK_API_KEY
                self._api_key_cache_time = time.time()
        except Exception as e:
            # Log error but continue with config fallback
            print(f"Warning: Could not load API key from database: {e}")
            self._api_key = settings.DEEPSEEK_API_KEY
            self._api_key_cache_time = time.time()
        finally:
            db.close()
    
    @property
    def api_key(self):
        """Get API key, reloading from database if cache expired"""
        self._load_api_key()
        return self._api_key
    
    def refresh_api_key(self):
        """Refresh API key from database (force refresh)"""
        self._load_api_key(force_refresh=True)

    def refresh_models(self):
        """Clear model caches so DB values are reloaded on next request"""
        self._model_cache = {}
        self._model_cache_time = {}
    
    @property
    def base_headers(self):
        """Get base headers with current API key"""
        api_key = self.api_key  # This will refresh if needed
        
        # Use Huawei Cloud ModelArts API format with Authorization: Bearer
        # Some Huawei deployments reject X-Auth-Token and expect a Bearer token instead
        if settings.HUAWEI_AUTH_TOKEN and settings.HUAWEI_AUTH_TOKEN != "":
            return {
                "Authorization": f"Bearer {settings.HUAWEI_AUTH_TOKEN}",
                "Content-Type": "application/json"
            }
        else:
            # Fallback to standard Bearer token
            return {
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json"
            }
    
    async def chat_completion(
        self,
        messages: list,
        model: Optional[str] = None,
        temperature: float = 0.7,
        max_tokens: Optional[int] = None
    ) -> Dict[str, Any]:
        """Send chat completion request to DeepSeek/Qwen API.
        
        Supported models (all use same API key and endpoint):
        - deepseek-chat (default): Fast, general-purpose
        - deepseek-v3: Advanced reasoning
        - deepseek-reasoner: Complex reasoning tasks  
        - Qwen3-32B: Powerful analysis model for data processing
        
        Args:
            messages: List of message dicts with role and content
            model: Optional model name override (e.g., "Qwen3-32B" or "deepseek-v3")
            temperature: Sampling temperature (0.0-1.0)
            max_tokens: Max tokens in response
            
        Returns:
            API response dict with choices containing completion
        """
        # Refresh API key before request to ensure we have the latest
        self.refresh_api_key()
        
        # Validate API key
        api_key = self.api_key
        if not api_key or api_key == "your-deepseek-api-key" or not api_key.strip():
            raise ValueError("DeepSeek API key is not configured. Please set it in Settings (Admin only).")
        
        # Validate API key format
        if not (api_key.startswith('sk-') or len(api_key) > 20):
            raise ValueError("DeepSeek API key format is invalid. Please check your API key in Settings.")
        
        try:
            # Use optimized timeout (30 seconds for chat)
            async with httpx.AsyncClient(timeout=30.0, follow_redirects=True) as client:
                # Determine which model to use: explicit override > DB per-feature > config fallback
                model_to_use = model
                if not model_to_use:
                    # Try DB setting 'deepseek_model_default'
                    try:
                        from app.core.database import SessionLocal
                        db = SessionLocal()
                        setting = db.query(Setting).filter(Setting.key == "deepseek_model_default").first()
                        if setting and setting.value and setting.value.strip():
                            model_to_use = setting.value.strip()
                        db.close()
                    except Exception:
                        model_to_use = None

                # Huawei branch: if Huawei auth in use prefer HUAWEI_MODEL_NAME unless explicit override
                if settings.HUAWEI_AUTH_TOKEN and settings.HUAWEI_AUTH_TOKEN != "":
                    huawei_model = getattr(settings, "HUAWEI_MODEL_NAME", None)
                    payload_model = huawei_model or model_to_use or "deepseek-chat"
                    payload = {
                        "model": payload_model,
                        "messages": messages,
                        "temperature": temperature,
                    }
                    if max_tokens:
                        payload["max_tokens"] = max_tokens
                    api_url = settings.HUAWEI_API_URL
                else:
                    # Standard DeepSeek API format
                    payload_model = model_to_use or "deepseek-chat"
                    payload = {
                        "model": payload_model,
                        "messages": messages,
                        "temperature": temperature,
                    }
                    if max_tokens:
                        payload["max_tokens"] = max_tokens
                    api_url = f"{self.api_url}/chat/completions"

                response = await client.post(
                    api_url,
                    headers=self.base_headers,
                    json=payload
                )
                response.raise_for_status()
                return response.json()
        except httpx.HTTPStatusError as e:
            error_detail = ""
            error_code = ""
            try:
                error_json = e.response.json()
                error_detail = error_json.get("error", {}).get("message", "") or error_json.get("error_msg", "") or str(error_json)
                error_code = error_json.get("error", {}).get("code", "") or error_json.get("error_code", "")
            except:
                error_detail = e.response.text[:200]  # Limit error text
            
            if e.response.status_code == 401:
                raise ValueError(f"DeepSeek API key is invalid or expired. Please check your API key in Settings. Error: {error_detail}")
            elif e.response.status_code == 403:
                # Handle content filtering (403 errors)
                if "sensitive" in error_detail.lower() or "ModelArts.81011" in error_code:
                    raise ValueError("Your message was flagged by content filters. Please rephrase your question and try again. Avoid including sensitive information, personal data, or potentially harmful content.")
                else:
                    raise ValueError(f"DeepSeek API access forbidden (403). This may be due to content filtering or API restrictions. Please try rephrasing your question. Error: {error_detail}")
            elif e.response.status_code == 429:
                raise ValueError("DeepSeek API rate limit exceeded. Please try again later.")
            elif e.response.status_code == 400:
                raise ValueError(f"Invalid request to DeepSeek API: {error_detail}")
            else:
                raise ValueError(f"DeepSeek API error ({e.response.status_code}): {error_detail}")
        except httpx.TimeoutException:
            raise ValueError("DeepSeek API request timed out. Please try again.")
        except httpx.RequestError as e:
            raise ValueError(f"Failed to connect to DeepSeek API: {str(e)}")
    
    async def natural_language_query(self, query: str, context: Optional[str] = None, model: Optional[str] = None) -> str:
        """Natural language assistant query

        Optional `model` lets callers request a specific model (e.g. analysis model) for heavy tasks.
        """
        if not query or not query.strip():
            raise ValueError("Query cannot be empty")
        
        messages = [
            {
                "role": "system",
                "content": "You are a helpful AI assistant for IT & Finance Management System. Provide accurate and concise answers."
            }
        ]
        
        if context:
            messages.append({
                "role": "system",
                "content": f"Context: {context}"
            })
        
        messages.append({
            "role": "user",
            "content": query
        })
        
        try:
            # Use provided model override when available
            result = await self.chat_completion(messages, model=model)
            if not result or "choices" not in result or len(result["choices"]) == 0:
                raise ValueError("Invalid response from DeepSeek API")
            return result["choices"][0]["message"]["content"]
        except Exception as e:
            # Re-raise with more context
            raise ValueError(f"Error in natural language query: {str(e)}")
    
    async def financial_forecast(self, data: Dict[str, Any]) -> Dict[str, Any]:
        """Generate financial forecast"""
        prompt = f"""
        Analyze the following financial data and provide a forecast:
        {json.dumps(data, indent=2)}
        
        Provide:
        1. Revenue forecast for next quarter
        2. Expense predictions
        3. Anomaly detection
        4. Risk assessment
        """
        
        messages = [
            {
                "role": "system",
                "content": "You are a financial analyst AI. Provide detailed financial forecasts and analysis."
            },
            {
                "role": "user",
                "content": prompt
            }
        ]
        
        # Use analysis model for financial forecasting
        model_override = None
        try:
            from app.core.database import SessionLocal
            db = SessionLocal()
            setting = db.query(Setting).filter(Setting.key == "deepseek_model_analysis").first()
            if setting and setting.value and setting.value.strip():
                model_override = setting.value.strip()
            db.close()
        except Exception:
            model_override = None

        result = await self.chat_completion(messages, model=model_override, temperature=0.3)
        return json.loads(result["choices"][0]["message"]["content"])
    
    async def asset_lifecycle_prediction(self, asset_data: Dict[str, Any]) -> Dict[str, Any]:
        """Predict asset lifecycle and maintenance needs"""
        prompt = f"""
        Analyze this IT asset data and predict lifecycle:
        {json.dumps(asset_data, indent=2)}
        
        Provide:
        1. Estimated remaining lifespan
        2. Maintenance schedule recommendations
        3. Upgrade suggestions
        4. Cost projections
        """
        
        messages = [
            {
                "role": "system",
                "content": "You are an IT asset management AI. Provide lifecycle predictions and maintenance recommendations."
            },
            {
                "role": "user",
                "content": prompt
            }
        ]
        
        # Use analysis model for asset lifecycle predictions
        model_override = None
        try:
            from app.core.database import SessionLocal
            db = SessionLocal()
            setting = db.query(Setting).filter(Setting.key == "deepseek_model_analysis").first()
            if setting and setting.value and setting.value.strip():
                model_override = setting.value.strip()
            db.close()
        except Exception:
            model_override = None

        result = await self.chat_completion(messages, model=model_override)
        return json.loads(result["choices"][0]["message"]["content"])
    
    async def extract_data_from_file(self, file_content: str, file_type: str) -> Dict[str, Any]:
        """Extract structured data from file content using AI"""
        prompt = f"""
        Extract structured data from this {file_type} file content:
        {file_content[:10000]}  # Limit content
        
        Return a JSON object with:
        - extracted_data: key-value pairs
        - summary: brief summary
        - metadata: file metadata
        """
        
        messages = [
            {
                "role": "system",
                "content": "You are a data extraction AI. Extract structured data from file contents."
            },
            {
                "role": "user",
                "content": prompt
            }
        ]
        
        # Use analysis model for file extraction
        model_override = None
        try:
            from app.core.database import SessionLocal
            db = SessionLocal()
            setting = db.query(Setting).filter(Setting.key == "deepseek_model_analysis").first()
            if setting and setting.value and setting.value.strip():
                model_override = setting.value.strip()
            db.close()
        except Exception:
            model_override = None

        result = await self.chat_completion(messages, model=model_override, temperature=0.2)
        try:
            return json.loads(result["choices"][0]["message"]["content"])
        except:
            return {"extracted_data": result["choices"][0]["message"]["content"]}

    async def map_and_translate_columns(
        self,
        column_names: list,
        sample_values: Dict[str, Any] = None,
        model: Optional[str] = None,
        translate_to: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Ask the AI to map source column names to target schema fields and optionally translate header names.

        Returns a dict with at least `mapping` (source->target) and optionally `translated_headers` mapping source->translated header.
        """
        if not column_names:
            return {"mapping": {}}

        sample_values = sample_values or {}

        # Build a helpful prompt similar to the import endpoints
        prompt = f"""You are an intelligent data mapper for IT asset management. Map the following CSV/Excel columns to IT asset database fields.

SOURCE COLUMNS (first rows shown):\n{json.dumps(sample_values, indent=2)}\n

TARGET FIELDS (what they represent):
- name: Asset name/identifier/description (required)
- type: Device type - laptop, desktop, printer, router, switch, tablet, camera, Personal Printers (required)
- manufacture: Manufacturer/brand name (e.g., Dell, HP, Canon, Cisco)
- model: Model number/variant name (e.g., Latitude 5520, EliteDesk 800)
- host_name: Computer hostname/network name (e.g., LAPTOP-ABC123)
- serial_number: Serial number/service tag/asset tag (unique identifier)
- owner_name: Person who owns/uses the device (assigned user)
- company: Company/department/division name
- post_activity: Current status - in use, available, retired, maintenance, repair
- purchase_date: Purchase date in YYYY-MM-DD format
- purchase_price: Purchase cost as numeric value (no currency symbols)
- warranty_date: Warranty expiration date in YYYY-MM-DD format
- accessories: Related items separated by semicolons (e.g., "mouse;adapter;keyboard")
- RAM: Memory/RAM specification (e.g., "16GB DDR4", "8GB")
- CPU: Processor/CPU specification (e.g., "Intel Core i7-11800H", "AMD Ryzen 5")
- Storage: Storage/HDD/SSD specification (e.g., "512GB SSD", "1TB HDD")
- OS: Operating System (e.g., "Windows 11 Pro", "Windows 10", "Linux")
- image_url: Image URL (optional)

MAPPING RULES:
1) Match column names intelligently - support synonyms:
   - "Manufacturer", "Mfr", "Brand", "Make" → "manufacture"
   - "Serial", "Serial Number", "Tag", "Asset Tag", "Service Tag" → "serial_number"
   - "Hostname", "Host Name", "Computer Name", "Network Name" → "host_name"
   - "Owner", "User", "Assigned To", "Assigned User" → "owner_name"
   - "Department", "Dept", "Division", "Business Unit" → "company"
   - "Status", "State", "Condition" → "post_activity"
   - "Purchase Date", "Date Purchased", "Acquisition Date" → "purchase_date"
   - "Price", "Cost", "Purchase Cost", "Acquisition Cost" → "purchase_price"
   - "Warranty", "Warranty Date", "Warranty Expiry" → "warranty_date"
   - "Memory", "RAM Size" → "RAM"
   - "Processor", "CPU Model" → "CPU"
   - "Hard Drive", "Disk", "Storage Size" → "Storage"
   - "Operating System", "OS Version" → "OS"

2) Use sample values to infer purpose when column names are unclear
3) Return ONLY a JSON object with this structure:
   {{"mapping": {{"SOURCE_COLUMN": "target_field", ...}}, "translated_headers": {{"SOURCE_COLUMN": "translation", ...}}}}
4) The mapping object maps SOURCE column names (exact as provided) to TARGET field names (from the list above)
5) If translate_to is provided, include translated_headers mapping SOURCE columns to translated names

Columns to map: {', '.join(column_names)}

{f'If translate_to is set to {translate_to!r}, translate the SOURCE column names into that language and include them under `translated_headers` in the JSON output.' if translate_to else ''}

Example output:
{{"mapping": {{"Device Type": "type", "Serial Number": "serial_number", "Manufacturer": "manufacture", "Model": "model", "Hostname": "host_name", "Owner": "owner_name", "Department": "company", "Status": "post_activity", "Purchase Date": "purchase_date", "Price": "purchase_price", "Warranty Date": "warranty_date", "Accessories": "accessories", "Memory": "RAM", "Processor": "CPU", "Storage": "Storage", "OS": "OS"}}}}

Return ONLY the JSON object and nothing else. No explanations, no markdown, just pure JSON."""

        # Use the natural language query helper so model selection and error handling is consistent
        resp_text = await self.natural_language_query(prompt, model=model)

        # Try to parse JSON robustly
        try:
            return json.loads(resp_text)
        except Exception:
            # Try markdown code block extraction
            m = re.search(r'```(?:json)?\s*(\{.*?\})\s*```', resp_text, re.S)
            if m:
                try:
                    return json.loads(m.group(1))
                except Exception:
                    pass
            # Greedy fallback
            m2 = re.search(r"\{.*\}", resp_text, re.S)
            if m2:
                try:
                    return json.loads(m2.group(0))
                except Exception:
                    pass

        # If everything fails, return empty mapping
        return {"mapping": {}}
    
    async def smart_task_assignment(self, tasks: list, users: list) -> Dict[str, Any]:
        """AI-powered task assignment"""
        prompt = f"""
        Assign tasks to users based on skills and workload:
        Tasks: {json.dumps(tasks, indent=2)}
        Users: {json.dumps(users, indent=2)}
        
        Provide optimal assignments.
        """
        
        messages = [
            {
                "role": "system",
                "content": "You are a project management AI. Optimize task assignments."
            },
            {
                "role": "user",
                "content": prompt
            }
        ]
        
        # Use analysis model for task assignment
        model_override = None
        try:
            from app.core.database import SessionLocal
            db = SessionLocal()
            setting = db.query(Setting).filter(Setting.key == "deepseek_model_analysis").first()
            if setting and setting.value and setting.value.strip():
                model_override = setting.value.strip()
            db.close()
        except Exception:
            model_override = None

        result = await self.chat_completion(messages, model=model_override)
        return json.loads(result["choices"][0]["message"]["content"])
    
    async def detect_billing_period(self, subscription_type: Optional[str]) -> str:
        """Detect if subscription is monthly or annual using AI"""
        if not subscription_type:
            return "monthly"  # Default assumption
        
        prompt = f"""
        Analyze this subscription type and determine if it's monthly or annual:
        Subscription Type: "{subscription_type}"
        
        Return ONLY one word: "monthly" or "annual"
        Common indicators:
        - monthly, month, monthly plan, per month, monthly subscription -> "monthly"
        - annual, yearly, year, annual plan, per year, yearly subscription -> "annual"
        - If unclear, default to "monthly"
        """
        
        messages = [
            {
                "role": "system",
                "content": "You are a billing period detection AI. Analyze subscription types and return only 'monthly' or 'annual'."
            },
            {
                "role": "user",
                "content": prompt
            }
        ]
        
        try:
            result = await self.chat_completion(messages, temperature=0.1, max_tokens=10)
            response = result["choices"][0]["message"]["content"].strip().lower()
            if "annual" in response or "yearly" in response or "year" in response:
                return "annual"
            return "monthly"
        except:
            # Fallback: check common keywords
            sub_lower = subscription_type.lower()
            if any(word in sub_lower for word in ["annual", "yearly", "year"]):
                return "annual"
            return "monthly"
    
    async def generate_budget_insights(
        self, 
        it_assets_data: Dict[str, Any], 
        telecom_data: Dict[str, Any]
    ) -> str:
        """Generate AI-powered budget insights and recommendations"""
        prompt = f"""
        Analyze the following budget data and provide insights:
        
        IT Assets Budget:
        - Total: ${it_assets_data.get('total', 0):,.2f}
        - By Type: {json.dumps(it_assets_data.get('by_type', {}), indent=2)}
        - By Company: {json.dumps(it_assets_data.get('by_company', {}), indent=2)}
        - Count: {it_assets_data.get('count', 0)} assets
        
        Telecom Budget:
        - Total Annual: ${telecom_data.get('total_annual', 0):,.2f}
        - By Provider: {json.dumps(telecom_data.get('by_provider', {}), indent=2)}
        - By Company: {json.dumps(telecom_data.get('by_company', {}), indent=2)}
        - Count: {telecom_data.get('count', 0)} subscriptions
        
        Combined Total: ${it_assets_data.get('total', 0) + telecom_data.get('total_annual', 0):,.2f}
        
        Provide:
        1. Key insights about spending patterns
        2. Cost optimization recommendations
        3. Potential savings opportunities
        4. Budget allocation analysis
        5. Any anomalies or concerns
        
        Format as a clear, concise report with bullet points.
        """
        
        messages = [
            {
                "role": "system",
                "content": "You are a financial analyst AI specializing in IT and telecom budget analysis. Provide actionable insights and recommendations."
            },
            {
                "role": "user",
                "content": prompt
            }
        ]
        
        try:
            # Use analysis model for budget insights
            model_override = None
            try:
                from app.core.database import SessionLocal
                db = SessionLocal()
                setting = db.query(Setting).filter(Setting.key == "deepseek_model_analysis").first()
                if setting and setting.value and setting.value.strip():
                    model_override = setting.value.strip()
                db.close()
            except Exception:
                model_override = None

            result = await self.chat_completion(messages, model=model_override, temperature=0.4)
            return result["choices"][0]["message"]["content"]
        except Exception as e:
            return f"Budget analysis completed. Total combined budget: ${it_assets_data.get('total', 0) + telecom_data.get('total_annual', 0):,.2f}"

deepseek_service = DeepSeekService()


