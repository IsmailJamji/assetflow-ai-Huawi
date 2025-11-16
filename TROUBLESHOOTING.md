# 🔧 Troubleshooting Login Issues

## ✅ What's Working

- Backend API is running on port 8000
- Login endpoint works (tested successfully)
- Admin user exists and password is correct
- Password verification works

## 🔍 Common Issues & Fixes

### 1. **CORS Error**
**Symptom**: "Network Error" or "CORS policy" error

**Fix**: 
- Check `backend/app/core/config.py` has correct CORS origins:
  ```python
  CORS_ORIGINS: List[str] = ["http://localhost:3000", "http://localhost:3001"]
  ```
- Make sure backend server is running

### 2. **API Connection Failed**
**Symptom**: "Login failed. Check if backend is running."

**Fix**:
- Verify backend is running: Check http://localhost:8000
- Check `frontend/.env.local` has correct API URL:
  ```
  NEXT_PUBLIC_API_URL=http://localhost:8000
  ```
- Restart both servers

### 3. **Port Already in Use**
**Symptom**: Backend won't start

**Fix**:
```bash
# Kill process on port 8000
netstat -ano | findstr :8000
taskkill /PID <PID> /F
```

### 4. **Password Verification Error**
**Symptom**: "Incorrect email or password" even with correct credentials

**Fix**:
- Recreate admin user:
```bash
cd backend
venv\Scripts\activate
python create_default_admin.py
```

### 5. **Frontend Not Loading**
**Symptom**: Blank page or white screen

**Fix**:
- Check browser console for errors
- Clear browser cache
- Restart frontend: `npm run dev`
- Check if all dependencies installed: `npm install`

## 🧪 Test Backend Directly

### Test Login API:
```powershell
$body = @{email='admin@example.com';password='admin123'} | ConvertTo-Json
Invoke-WebRequest -Uri http://localhost:8000/api/v1/auth/login -Method POST -Body $body -ContentType 'application/json' -UseBasicParsing
```

Should return: `{"access_token":"...","token_type":"bearer"}`

### Test API Health:
```powershell
Invoke-WebRequest -Uri http://localhost:8000 -UseBasicParsing
```

Should return: `{"message":"IT Finance Management System API","version":"1.0.0"}`

## 🔑 Default Credentials

- **Email**: `admin@example.com`
- **Password**: `admin123`

## 📝 Check Browser Console

1. Open browser DevTools (F12)
2. Go to Console tab
3. Try logging in
4. Check for error messages

Common errors:
- `Network Error` → Backend not running or CORS issue
- `401 Unauthorized` → Wrong credentials
- `404 Not Found` → Wrong API URL
- `500 Internal Server Error` → Backend error (check backend logs)

## ✅ Quick Fixes

### Restart Everything:
```bash
# Stop all servers (Ctrl+C)
# Then restart:
cd frontend
npm run dev
```

### Reset Admin User:
```bash
cd backend
venv\Scripts\activate
python create_default_admin.py
```

### Check Backend Logs:
Look at the terminal where backend is running for error messages.

## 🎯 Still Having Issues?

1. **Check browser console** for specific error
2. **Check backend terminal** for error messages
3. **Verify both servers are running**:
   - Backend: http://localhost:8000
   - Frontend: http://localhost:3000
4. **Try in incognito mode** to rule out cache issues
5. **Check firewall** isn't blocking ports


