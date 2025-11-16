from typing import List, Optional
from enum import Enum
from app.models.user import User, UserPermission

class Module(Enum):
    IT_ASSETS = "it_assets"
    TELECOM = "telecom"
    PROJECTS = "projects"
    FINANCE = "finance"
    AI_ASSISTANT = "ai_assistant"
    USER_MANAGEMENT = "user_management"
    AI_ENHANCED = "ai_enhanced"

class Permission(Enum):
    VIEW = "can_view"
    EDIT = "can_edit"
    DELETE = "can_delete"
    CREATE = "can_create"

def check_permission(
    user: User,
    module: Module,
    permission: Permission,
    db_session = None
) -> bool:
    """
    Check if user has permission for a specific module and action.
    Priority: is_superuser > role permissions > user custom permissions
    """
    # Superuser has all permissions
    if user.is_superuser:
        return True
    
    # Check user custom permissions first
    user_permissions = [p for p in user.permissions if p.module == module.value]
    if user_permissions:
        perm = user_permissions[0]
        return getattr(perm, permission.value, False)
    
    # Check role permissions
    if user.role_obj and user.role_obj.permissions:
        role_perms = user.role_obj.permissions.get(module.value, {})
        if role_perms:
            return role_perms.get(permission.value, False)
    
    # Default role-based check
    if user.role == "admin":
        return True
    
    # Check permissions_json override
    if user.permissions_json:
        module_perms = user.permissions_json.get(module.value, {})
        return module_perms.get(permission.value, False)
    
    return False

def get_user_permissions(user: User) -> dict:
    """Get all permissions for a user in a structured format"""
    permissions = {}
    
    for module in Module:
        permissions[module.value] = {
            Permission.VIEW.value: check_permission(user, module, Permission.VIEW),
            Permission.EDIT.value: check_permission(user, module, Permission.EDIT),
            Permission.DELETE.value: check_permission(user, module, Permission.DELETE),
            Permission.CREATE.value: check_permission(user, module, Permission.CREATE),
        }
    
    return permissions


