from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from app.core.database import get_db
from app.core.middleware import get_current_user, require_admin
from app.core.permissions import Module, get_user_permissions
from app.models.user import User, UserPermission
from app.models.audit import AuditLog
from app.schemas.user import PermissionCreate, PermissionResponse, PermissionUpdate

router = APIRouter()

@router.get("/my-permissions")
async def get_my_permissions(
    current_user: User = Depends(get_current_user)
):
    """Get current user's permissions"""
    return get_user_permissions(current_user)

@router.get("/user/{user_id}", response_model=List[PermissionResponse])
async def get_user_permissions_list(
    user_id: int,
    current_user: User = Depends(require_admin()),
    db: Session = Depends(get_db)
):
    """Get permissions for a specific user (Admin only)"""
    permissions = db.query(UserPermission).filter(UserPermission.user_id == user_id).all()
    return permissions

@router.post("/", response_model=PermissionResponse)
async def create_permission(
    permission_data: PermissionCreate,
    current_user: User = Depends(require_admin()),
    db: Session = Depends(get_db)
):
    """Create or update user permission (Admin only)"""
    # Check if permission already exists
    existing = db.query(UserPermission).filter(
        UserPermission.user_id == permission_data.user_id,
        UserPermission.module == permission_data.module
    ).first()
    
    if existing:
        # Update existing
        for field, value in permission_data.dict(exclude={"user_id", "module"}).items():
            setattr(existing, field, value)
        db.commit()
        db.refresh(existing)
        
        # Audit log
        audit = AuditLog(
            user_id=current_user.id,
            action="update",
            module="user_management",
            resource_type="permission",
            resource_id=existing.id,
            details=f"Updated permission: {permission_data.module}"
        )
        db.add(audit)
        db.commit()
        
        return existing
    
    # Create new
    new_permission = UserPermission(**permission_data.dict())
    db.add(new_permission)
    db.commit()
    db.refresh(new_permission)
    
    # Audit log
    audit = AuditLog(
        user_id=current_user.id,
        action="create",
        module="user_management",
        resource_type="permission",
        resource_id=new_permission.id,
        details=f"Created permission: {permission_data.module} for user {permission_data.user_id}"
    )
    db.add(audit)
    db.commit()
    
    return new_permission

@router.put("/{permission_id}", response_model=PermissionResponse)
async def update_permission(
    permission_id: int,
    permission_data: PermissionUpdate,
    current_user: User = Depends(require_admin()),
    db: Session = Depends(get_db)
):
    """Update permission (Admin only)"""
    permission = db.query(UserPermission).filter(UserPermission.id == permission_id).first()
    if not permission:
        raise HTTPException(status_code=404, detail="Permission not found")
    
    update_data = permission_data.dict(exclude_unset=True)
    for field, value in update_data.items():
        setattr(permission, field, value)
    
    db.commit()
    db.refresh(permission)
    
    # Audit log
    audit = AuditLog(
        user_id=current_user.id,
        action="update",
        module="user_management",
        resource_type="permission",
        resource_id=permission_id,
        details=f"Updated permission: {permission.module}"
    )
    db.add(audit)
    db.commit()
    
    return permission

@router.delete("/{permission_id}")
async def delete_permission(
    permission_id: int,
    current_user: User = Depends(require_admin()),
    db: Session = Depends(get_db)
):
    """Delete permission (Admin only)"""
    permission = db.query(UserPermission).filter(UserPermission.id == permission_id).first()
    if not permission:
        raise HTTPException(status_code=404, detail="Permission not found")
    
    # Audit log
    audit = AuditLog(
        user_id=current_user.id,
        action="delete",
        module="user_management",
        resource_type="permission",
        resource_id=permission_id,
        details=f"Deleted permission: {permission.module}"
    )
    db.add(audit)
    
    db.delete(permission)
    db.commit()
    
    return {"message": "Permission deleted successfully"}


