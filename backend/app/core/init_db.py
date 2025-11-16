"""
Database initialization script
Run this to create tables and create an admin user
"""
from app.core.database import Base, engine, SessionLocal
from app.models.user import User, Role
from app.models.settings import Setting
from app.core.security import get_password_hash

def init_database():
    """Initialize database and create default admin user"""
    # Create all tables (including settings table)
    Base.metadata.create_all(bind=engine)
    
    db = SessionLocal()
    
    try:
        # Create default admin role
        admin_role = db.query(Role).filter(Role.name == "admin").first()
        if not admin_role:
            admin_role = Role(
                name="admin",
                description="Administrator with full access",
                permissions={
                    "it_assets": {"can_view": True, "can_edit": True, "can_delete": True, "can_create": True},
                    "telecom": {"can_view": True, "can_edit": True, "can_delete": True, "can_create": True},
                    "projects": {"can_view": True, "can_edit": True, "can_delete": True, "can_create": True},
                    "finance": {"can_view": True, "can_edit": True, "can_delete": True, "can_create": True},
                    "ai_assistant": {"can_view": True, "can_edit": True, "can_delete": True, "can_create": True},
                    "user_management": {"can_view": True, "can_edit": True, "can_delete": True, "can_create": True},
                }
            )
            db.add(admin_role)
            db.commit()
        
        # Create default user role
        user_role = db.query(Role).filter(Role.name == "user").first()
        if not user_role:
            user_role = Role(
                name="user",
                description="Standard user with limited access",
                permissions={}
            )
            db.add(user_role)
            db.commit()
        
        print("Database initialized successfully!")
        print("\nYou can now register users through the frontend.")
        print("\nTo create the default admin user, run:")
        print("  python create_default_admin.py")
        print("\nDefault credentials:")
        print("  Email:    admin@example.com")
        print("  Password: admin123")
        
    except Exception as e:
        print(f"Error initializing database: {e}")
        db.rollback()
    finally:
        db.close()

if __name__ == "__main__":
    init_database()

