"""
Create default admin user with known credentials
Run this to create: admin@example.com / admin123
"""
from app.core.database import SessionLocal
from app.models.user import User, Role
from app.core.security import get_password_hash

def create_default_admin():
    """Create default admin user"""
    db = SessionLocal()
    
    try:
        # Get admin role
        admin_role = db.query(Role).filter(Role.name == "admin").first()
        if not admin_role:
            print("Admin role not found. Please run: python app/core/init_db.py first")
            return False
        
        # Default credentials
        email = "admin@example.com"
        username = "admin"
        password = "admin123"[:72]  # Ensure password is within bcrypt limit
        
        # Check if admin already exists
        existing = db.query(User).filter(User.email == email).first()
        
        if existing:
            # Update existing user to admin
            existing.is_superuser = True
            existing.role = "admin"
            existing.role_id = admin_role.id
            existing.hashed_password = get_password_hash(password)
            existing.is_active = True
            db.commit()
            print(f"[OK] Updated existing user '{email}' to admin")
        else:
            # Create new admin user
            admin_user = User(
                email=email,
                username=username,
                full_name="Administrator",
                hashed_password=get_password_hash(password),
                role="admin",
                is_superuser=True,
                is_active=True,
                role_id=admin_role.id
            )
            
            db.add(admin_user)
            db.commit()
            print(f"[OK] Created default admin user!")
        
        print(f"\n[INFO] Default Admin Credentials:")
        print(f"   Email:    {email}")
        print(f"   Password: {password}")
        print(f"\n[WARNING] Change the default password in production!")
        
        return True
        
    except Exception as e:
        print(f"[ERROR] Error creating admin user: {e}")
        db.rollback()
        return False
    finally:
        db.close()

if __name__ == "__main__":
    import sys
    sys.path.insert(0, '.')
    create_default_admin()

