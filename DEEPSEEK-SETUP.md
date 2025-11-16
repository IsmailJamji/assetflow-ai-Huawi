# DeepSeek AI Integration Guide

## Overview
Your app already has DeepSeek AI integrated! Here's how to set it up and use it.

## Step 1: Get Your DeepSeek API Key

1. **Visit DeepSeek Platform:**
   - Go to: https://platform.deepseek.com
   - Sign up or log in

2. **Get API Key:**
   - Navigate to API Keys section
   - Create a new API key
   - Copy your API key

## Step 2: Configure API Key

### Option 1: Using .env file (Recommended)

1. Create a `.env` file in the `backend` folder:
   ```
   DEEPSEEK_API_KEY=your-actual-api-key-here
   ```

2. The backend will automatically load it from the `.env` file

### Option 2: Update config.py directly

Edit `backend/app/core/config.py`:
```python
DEEPSEEK_API_KEY: str = "your-actual-api-key-here"
```

## Step 3: Verify Integration

The DeepSeek integration is already set up in these places:

### Backend Services:
- **Service**: `backend/app/services/deepseek.py`
- **API Endpoints**: `backend/app/api/v1/endpoints/ai.py`

### Available AI Features:
1. **Chat Assistant** - `/api/v1/ai/chat`
2. **Financial Forecast** - `/api/v1/ai/forecast`
3. **Asset Lifecycle Prediction** - `/api/v1/ai/asset-lifecycle`
4. **Smart Task Assignment** - `/api/v1/ai/task-assignment`
5. **File Data Extraction** - Used in import/export features

### Frontend Integration:
- **AI Assistant Page**: `/dashboard/ai-assistant`
- **API Client**: `frontend/lib/api.ts` - `aiApi` object

## Step 4: Test the Integration

1. **Start the backend server**
2. **Go to AI Assistant page** in the frontend
3. **Send a message** - it should connect to DeepSeek API

## Current Integration Points

### 1. Chat Assistant
- Location: `/dashboard/ai-assistant`
- Endpoint: `POST /api/v1/ai/chat`
- Usage: Ask questions, get AI-powered responses

### 2. Excel Import/Export (AI-Assisted)
- IT Assets import/export uses DeepSeek for:
  - Column mapping
  - Data validation
  - Multi-language support
  - Formatting

### 3. Financial Forecasting
- Endpoint: `POST /api/v1/ai/forecast`
- Analyzes financial data and provides forecasts

### 4. Asset Lifecycle Prediction
- Endpoint: `POST /api/v1/ai/asset-lifecycle`
- Predicts IT asset maintenance and lifecycle

### 5. Smart Task Assignment
- Endpoint: `POST /api/v1/ai/task-assignment`
- AI-powered optimal task distribution

## API Configuration

DeepSeek API URL (default):
- **URL**: `https://api.deepseek.com/v1`
- **Model**: `deepseek-chat` (default)
- Can be changed in `backend/app/core/config.py`

## Troubleshooting

### Issue: "API key not set"
- Make sure you've added your API key to `.env` file or `config.py`

### Issue: "Connection failed"
- Check your internet connection
- Verify API key is correct
- Check DeepSeek API status

### Issue: "Rate limit exceeded"
- DeepSeek has rate limits on free tier
- Consider upgrading your DeepSeek plan

## Next Steps

1. Get your API key from DeepSeek platform
2. Add it to `.env` file in backend folder
3. Restart the backend server
4. Test the AI Assistant page

Enjoy your AI-powered IT & Finance Management System! 🚀




