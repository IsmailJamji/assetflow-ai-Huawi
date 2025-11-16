"""
Quick script to check if files are stored in OBS
Run this to verify OBS integration is working
"""
import sqlite3
import json

# Connect to database
conn = sqlite3.connect('app.db')
cursor = conn.cursor()

# Get all files from database
cursor.execute("SELECT id, filename, file_path, user_id FROM files ORDER BY created_at DESC LIMIT 10")
files = cursor.fetchall()

print("=" * 80)
print("RECENT FILE UPLOADS - OBS VERIFICATION")
print("=" * 80)
print()

if not files:
    print("No files found in database.")
else:
    obs_count = 0
    local_count = 0
    
    for file_id, filename, file_path, user_id in files:
        is_obs = file_path.startswith("obs://")
        status = "[OBS]" if is_obs else "[Local]"
        
        print(f"File ID: {file_id}")
        print(f"  Filename: {filename}")
        print(f"  Storage: {status}")
        print(f"  Path: {file_path}")
        print(f"  User ID: {user_id}")
        print()
        
        if is_obs:
            obs_count += 1
        else:
            local_count += 1
    
    print("=" * 80)
    print(f"Summary: {obs_count} in OBS, {local_count} locally stored")
    print("=" * 80)

conn.close()

