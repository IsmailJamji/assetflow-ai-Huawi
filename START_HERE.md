# 🚀 AssetFlow AI - Quick Start Guide

## One-Command Start

Simply run:
```bash
quick-start.bat
```

This will:
1. ✅ Check and install dependencies if needed
2. ✅ Set up the default admin user
3. ✅ Start the backend server (port 8077)
4. ✅ Start the frontend server (port 3000)
5. ✅ Open your browser automatically

## Access Points

- **Frontend:** http://localhost:3000
- **Backend API:** http://localhost:8077
- **API Docs:** http://localhost:8077/docs

## Default Login

- **Email:** `admin@example.com`
- **Password:** `admin123`

## Manual Start (if needed)

### Backend
```bash
cd backend
venv\Scripts\activate
python run.py
```

### Frontend
```bash
cd frontend
npm run dev
```

## Troubleshooting

### Backend won't start
- Check if port 8077 is already in use
- Make sure virtual environment is activated
- Run `python create_default_admin.py` in backend folder

### Frontend won't start
- Run `npm install` in frontend folder
- Check if port 3000 is available
- Clear `.next` folder and try again

### Can't login
- Verify backend is running on port 8077
- Check browser console for errors
- Try recreating admin: `python backend/create_default_admin.py`

## Need Help?

Check the main README.md for detailed documentation.

