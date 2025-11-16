from datetime import timedelta
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import verify_password, get_password_hash, create_access_token
from app.core.config import settings
from app.core.middleware import get_current_user
from app.models.user import User
from app.models.audit import AuditLog
from app.schemas.auth import Token, UserLogin, UserRegister

router = APIRouter()

@router.post("/login", response_model=Token)
async def login(user_data: UserLogin, db: Session = Depends(get_db)):
    """User login"""
    import logging
    logger = logging.getLogger(__name__)
    
    try:
        user = db.query(User).filter(User.email == user_data.email).first()
        
        if not user:
            logger.warning(f"Login attempt with non-existent email: {user_data.email}")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Incorrect email or password",
            )
        
        if not user.is_active:
            logger.warning(f"Login attempt for inactive user: {user_data.email}")
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="User account is inactive",
            )
        
        # Verify password
        if not user.hashed_password:
            logger.error(f"User {user_data.email} has no password hash!")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User account has no password set",
            )
        
        password_valid = verify_password(user_data.password, user.hashed_password)
        if not password_valid:
            logger.warning(f"Failed login attempt for: {user_data.email}")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Incorrect email or password",
            )
        
        logger.info(f"Successful login for: {user_data.email}")
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Login error: {e}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="An error occurred during login",
        )
    
    # Update last login
    from datetime import datetime
    user.last_login = datetime.utcnow()
    db.commit()
    
    # Create access token (sub must be string for python-jose)
    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": str(user.id), "email": user.email, "role": user.role},
        expires_delta=access_token_expires
    )
    
    # Audit log
    audit = AuditLog(
        user_id=user.id,
        action="login",
        module="auth",
        resource_type="user",
        resource_id=user.id
    )
    db.add(audit)
    db.commit()
    
    return {"access_token": access_token, "token_type": "bearer"}

@router.post("/register", response_model=Token)
async def register(user_data: UserRegister, db: Session = Depends(get_db)):
    """User registration (creates regular user, admin must assign permissions)"""
    # Check if user exists
    existing_user = db.query(User).filter(
        (User.email == user_data.email) | (User.username == user_data.username)
    ).first()
    
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email or username already registered",
        )
    
    # Create new user
    hashed_password = get_password_hash(user_data.password)
    new_user = User(
        email=user_data.email,
        username=user_data.username,
        full_name=user_data.full_name,
        hashed_password=hashed_password,
        role="user",
        is_active=True
    )
    
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    
    # Create access token (sub must be string for python-jose)
    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": str(new_user.id), "email": new_user.email, "role": new_user.role},
        expires_delta=access_token_expires
    )
    
    # Audit log
    audit = AuditLog(
        user_id=new_user.id,
        action="register",
        module="auth",
        resource_type="user",
        resource_id=new_user.id
    )
    db.add(audit)
    db.commit()
    
    return {"access_token": access_token, "token_type": "bearer"}

@router.get("/me")
async def get_current_user_info(current_user: User = Depends(get_current_user)):
    """Get current user information"""
    from app.schemas.user import UserResponse
    from app.core.permissions import get_user_permissions
    
    # Use model_dump for Pydantic v2, fallback to from_orm for v1
    try:
        user_dict = UserResponse.model_validate(current_user).model_dump()
    except:
        user_dict = UserResponse.from_orm(current_user).dict()
    user_dict["permissions"] = get_user_permissions(current_user)
    
    return user_dict

