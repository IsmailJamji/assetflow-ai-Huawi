import uvicorn
import os
from app.core.config import settings

if __name__ == "__main__":
    # Production mode: use workers, no reload
    # Development mode: use reload, single worker
    is_production = os.getenv("ENVIRONMENT") == "production" or os.getenv("ENVIRONMENT") == "prod"
    
    if is_production:
        # Production: use multiple workers, no reload
        uvicorn.run(
            "app.main:app",
            host=settings.HOST,
            port=settings.PORT,
            workers=settings.WORKERS,
            reload=False,
            log_level="info",
            access_log=True,
        )
    else:
        # Development: single worker with reload
        uvicorn.run(
            "app.main:app",
            host=settings.HOST,
            port=settings.PORT,
            reload=True,
            log_level="debug",
        )


