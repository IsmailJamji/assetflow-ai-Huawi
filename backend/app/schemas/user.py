from pydantic import BaseModel, EmailStr
from typing import Optional, Dict, List
from datetime import datetime

class UserBase(BaseModel):
    email: EmailStr
    username: str
    full_name: Optional[str] = None

class UserCreate(UserBase):
    password: str
    role: Optional[str] = "user"
    role_id: Optional[int] = None

class UserUpdate(BaseModel):
    email: Optional[EmailStr] = None
    username: Optional[str] = None
    full_name: Optional[str] = None
    role: Optional[str] = None
    role_id: Optional[int] = None
    is_active: Optional[bool] = None
    permissions_json: Optional[Dict] = None

class UserResponse(UserBase):
    id: int
    role: str
    is_active: bool
    is_superuser: bool
    created_at: datetime
    last_login: Optional[datetime] = None
    
    class Config:
        from_attributes = True

class PermissionBase(BaseModel):
    module: str
    can_view: bool = False
    can_edit: bool = False
    can_delete: bool = False
    can_create: bool = False

class PermissionCreate(PermissionBase):
    user_id: int

class PermissionUpdate(BaseModel):
    can_view: Optional[bool] = None
    can_edit: Optional[bool] = None
    can_delete: Optional[bool] = None
    can_create: Optional[bool] = None

class PermissionResponse(PermissionBase):
    id: int
    user_id: int
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True

class RoleCreate(BaseModel):
    name: str
    description: Optional[str] = None
    permissions: Optional[Dict] = {}

class RoleUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    permissions: Optional[Dict] = None

class RoleResponse(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    permissions: Dict
    created_at: datetime
    
    class Config:
        from_attributes = True

class UserWithPermissions(UserResponse):
    permissions: List[PermissionResponse] = []


