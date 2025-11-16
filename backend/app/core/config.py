from pydantic_settings import BaseSettings
from typing import List
import os

class Settings(BaseSettings):
    # Database
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./app.db")
    
    # JWT
    SECRET_KEY: str = os.getenv("SECRET_KEY", "dev-secret-key-change-in-production-use-a-random-string-here")
    ALGORITHM: str = os.getenv("ALGORITHM", "HS256")
    ACCESS_TOKEN_EXPIRE_MINUTES: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "30"))
    
    # DeepSeek AI & Qwen Models (Same API endpoint, different model names)
    # Both DeepSeek and Qwen models can be used with the same API key.
    # Supported models:
    #   - deepseek-chat (default, fast)
    #   - deepseek-v3 (advanced)
    #   - deepseek-reasoner (complex reasoning tasks)
    #   - Qwen3-32B (powerful analysis, good for data processing)
    # All models use the same API endpoint and authentication
    DEEPSEEK_API_KEY: str = os.getenv("DEEPSEEK_API_KEY", "your-deepseek-api-key")
    DEEPSEEK_API_URL: str = os.getenv("DEEPSEEK_API_URL", "https://api-ap-southeast-1.modelarts-maas.com/v1")
    
    # Huawei Cloud ModelArts API (Competition API)
    HUAWEI_API_URL: str = os.getenv("HUAWEI_API_URL", "https://api-ap-southeast-1.modelarts-maas.com/v1/chat/completions")
    HUAWEI_AUTH_TOKEN: str = os.getenv("HUAWEI_AUTH_TOKEN", "")
    HUAWEI_MODEL_NAME: str = os.getenv("HUAWEI_MODEL_NAME", "deepseek-v3.1")
    
    # Application
    APP_NAME: str = os.getenv("APP_NAME", "AssetFlow AI")
    CORS_ORIGINS: List[str] = os.getenv(
        "CORS_ORIGINS",
        "http://localhost:3000,http://localhost:3001,http://localhost:3002,http://localhost:3003"
    ).split(",")
    
    # File Upload
    UPLOAD_DIR: str = os.getenv("UPLOAD_DIR", "./uploads")
    MAX_UPLOAD_SIZE: int = int(os.getenv("MAX_UPLOAD_SIZE", str(50 * 1024 * 1024)))  # 50MB
    
    # Huawei Cloud OBS Configuration
    OBS_ENABLED: bool = os.getenv("OBS_ENABLED", "false").lower() == "true"
    OBS_ACCESS_KEY_ID: str = os.getenv("OBS_ACCESS_KEY_ID", "")
    OBS_SECRET_ACCESS_KEY: str = os.getenv("OBS_SECRET_ACCESS_KEY", "")
    OBS_SERVER: str = os.getenv("OBS_SERVER", "https://obs.ap-southeast-3.myhuaweicloud.com")
    OBS_BUCKET_NAME: str = os.getenv("OBS_BUCKET_NAME", "assetflow-ai")
    OBS_REGION: str = os.getenv("OBS_REGION", "ap-southeast-3")
    
    # Server Configuration
    HOST: str = os.getenv("HOST", "0.0.0.0")
    PORT: int = int(os.getenv("PORT", "8077"))
    WORKERS: int = int(os.getenv("WORKERS", "4"))
    
    # Environment
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development")
    DEBUG: bool = os.getenv("DEBUG", "false").lower() == "true"
    
    class Config:
        # Check both .env and .env.production files
        # Pydantic will check .env.production first if ENVIRONMENT=production
        env_file = [".env.production", ".env"] if os.getenv("ENVIRONMENT") in ["production", "prod"] else ".env"
        env_file_encoding = "utf-8"
        case_sensitive = True

settings = Settings()

