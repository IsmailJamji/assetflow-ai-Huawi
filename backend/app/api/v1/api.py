from fastapi import APIRouter
from app.api.v1.endpoints import auth, users, permissions, files, ai, modules, settings, ai_enhanced, ai_config, obs_test

api_router = APIRouter()

api_router.include_router(auth.router, prefix="/auth", tags=["Authentication"])
api_router.include_router(users.router, prefix="/users", tags=["Users"])
api_router.include_router(permissions.router, prefix="/permissions", tags=["Permissions"])
api_router.include_router(files.router, prefix="/files", tags=["Files"])
api_router.include_router(ai.router, prefix="/ai", tags=["AI Assistant"])
api_router.include_router(modules.router, prefix="/modules", tags=["Modules"])
api_router.include_router(settings.router, prefix="/settings", tags=["Settings"])
api_router.include_router(obs_test.router, prefix="/obs", tags=["OBS"])
api_router.include_router(ai_enhanced.router, prefix="/ai-enhanced", tags=["AI Enhanced"])
api_router.include_router(ai_config.router, prefix="/ai-config", tags=["AI Configuration"])
