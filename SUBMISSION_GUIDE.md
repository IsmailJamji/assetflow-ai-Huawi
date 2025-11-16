# Project Submission Guide for Huawei Competition

This guide helps you prepare your project for submission by removing unnecessary files.

## Files/Directories to Remove

### 1. **Python Virtual Environments** (Largest - Can be 100+ MB)
- `backend/venv/` - Remove this entire directory
- `frontend/venv/` - Remove this entire directory (if exists)

**Why:** Virtual environments can be recreated with `python -m venv venv` and `pip install -r requirements.txt`

### 2. **Node.js Dependencies** (Very Large - Can be 200+ MB)
- `frontend/node_modules/` - Remove this entire directory

**Why:** Dependencies can be reinstalled with `npm install` using `package.json`

### 3. **Python Cache Files** (Small but numerous)
- All `__pycache__/` directories throughout the project

**Why:** These are automatically regenerated when Python runs

### 4. **Database Files** (Can be large if you have test data)
- `backend/app.db`
- `backend/app.db-shm`
- `backend/app.db-wal`

**Why:** Database will be created fresh on first run. If you need sample data, document how to create it.

### 5. **Uploaded Files** (User-generated content)
- `backend/uploads/` - Remove all uploaded files

**Why:** These are user-generated and shouldn't be in the submission

### 6. **Build/Output Directories**
- `frontend/.next/` - Next.js build output
- `frontend/out/` - Next.js export output
- `frontend/dist/` - If exists
- `backend/dist/` - If exists
- `backend/build/` - If exists

**Why:** These are generated during build and shouldn't be committed

### 7. **IDE/Editor Files** (Optional but recommended)
- `.vscode/` - VS Code settings
- `.idea/` - IntelliJ/PyCharm settings
- `*.swp`, `*.swo` - Vim swap files

**Why:** These are personal IDE configurations

### 8. **OS Files** (Optional)
- `.DS_Store` - macOS
- `Thumbs.db` - Windows
- `desktop.ini` - Windows

**Why:** OS-specific files

## Quick Cleanup Script

Run the provided `prepare-for-submission.bat` script:

```bash
prepare-for-submission.bat
```

Or manually remove:

```bash
# Windows PowerShell
Remove-Item -Recurse -Force backend\venv
Remove-Item -Recurse -Force frontend\node_modules
Remove-Item -Recurse -Force frontend\venv -ErrorAction SilentlyContinue
Get-ChildItem -Path . -Recurse -Directory -Filter __pycache__ | Remove-Item -Recurse -Force
Remove-Item backend\app.db* -ErrorAction SilentlyContinue
Remove-Item -Recurse -Force backend\uploads
Remove-Item -Recurse -Force frontend\.next -ErrorAction SilentlyContinue
Remove-Item -Recurse -Force frontend\out -ErrorAction SilentlyContinue
```

## What to Keep

✅ **Essential Files:**
- All source code (`.py`, `.tsx`, `.ts`, `.js`, `.css`, etc.)
- Configuration files (`requirements.txt`, `package.json`, `tsconfig.json`, etc.)
- Documentation (`README.md`, `*.md` files)
- `.gitignore` file
- Startup scripts (`quick-start.bat`, etc.)

## Verification Steps

After cleanup:

1. **Check project size:**
   ```bash
   # Should be much smaller now (ideally < 50 MB)
   ```

2. **Verify setup still works:**
   ```bash
   # Backend
   cd backend
   python -m venv venv
   venv\Scripts\activate
   pip install -r requirements.txt
   
   # Frontend
   cd frontend
   npm install
   ```

3. **Test that app still runs:**
   ```bash
   # Run quick-start.bat to verify everything works
   ```

## Expected Size After Cleanup

- **Before:** 500+ MB (with node_modules and venv)
- **After:** 10-50 MB (source code only)

## Important Notes

⚠️ **DO NOT remove:**
- `requirements.txt` - Needed to install Python dependencies
- `package.json` and `package-lock.json` - Needed to install Node dependencies
- Source code files
- Configuration files
- Documentation

✅ **The `.gitignore` file already excludes these directories**, so if you're using Git, they won't be committed anyway.

## Final Checklist

- [ ] Removed `backend/venv/`
- [ ] Removed `frontend/node_modules/`
- [ ] Removed `frontend/venv/` (if exists)
- [ ] Removed all `__pycache__/` directories
- [ ] Removed database files (`app.db*`)
- [ ] Removed `backend/uploads/` directory
- [ ] Removed build directories (`.next/`, `out/`, `dist/`, `build/`)
- [ ] Verified project size is reasonable
- [ ] Tested that setup still works
- [ ] Updated README if needed with setup instructions

## Submission Format

Recommended structure:
```
assetflow-ai-main/
├── backend/
│   ├── app/
│   ├── requirements.txt
│   ├── run.py
│   └── ... (source files only)
├── frontend/
│   ├── app/
│   ├── components/
│   ├── package.json
│   └── ... (source files only)
├── README.md
├── .gitignore
└── ... (other essential files)
```

Good luck with your submission! 🚀

