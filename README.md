# AssetFlow AI - Intelligent IT & Finance Management Platform

**AssetFlow AI** is a comprehensive, AI-powered enterprise management platform designed to streamline IT asset tracking, telecom management, financial operations, and project coordination. Built with cutting-edge technology and integrated with DeepSeek AI, AssetFlow AI transforms how organizations manage their technology infrastructure and financial resources.

![AssetFlow AI](https://img.shields.io/badge/AssetFlow-AI-blue)
![Next.js](https://img.shields.io/badge/Next.js-14-black)
![FastAPI](https://img.shields.io/badge/FastAPI-0.104-green)
![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue)

## ✨ Features

- 🎯 **Dashboard** - Real-time overview with KPI cards, finance trends, and asset distribution
- 💻 **IT Assets Management** - Complete inventory tracking with custom fields and image uploads
- 📱 **Telecom Management** - Track subscriptions, providers, and telecom expenses
- 📊 **Finance Module** - Budget calculation, financial records, and AI-powered insights
- 📁 **Project Management** - Organize projects and tasks efficiently
- 🤖 **AI Assistant** - Chat with DeepSeek AI for intelligent assistance
- 👥 **User Management** - Role-based access control with granular permissions
- 💱 **Multi-Currency Support** - Support for all world currencies (except ILS)
- 🌓 **Dark/Light Mode** - Beautiful themes with smooth transitions
- ⚡ **Optimized Performance** - Fast navigation, lazy loading, and smart caching

## 🚀 Quick Start

### Prerequisites

- **Node.js** 18+ and npm
- **Python** 3.9+
- **Git**

### Installation

1. **Clone the repository:**
```bash
git clone https://github.com/YOUR_USERNAME/assetflow-ai.git
cd assetflow-ai
```

2. **Backend Setup:**
```bash
cd backend
python -m venv venv
venv\Scripts\activate  # On Windows
# source venv/bin/activate  # On Linux/Mac
pip install -r requirements.txt
python app/core/init_db.py
python create_default_admin.py
```

3. **Frontend Setup:**
```bash
cd frontend
npm install
```

4. **Start the Application:**
```bash
# From project root
cd frontend
npm run dev
```

Or use the quick start script:
```bash
# Windows
quick-start.bat

# Linux/Mac
chmod +x quick-start.sh
./quick-start.sh
```

### Default Login Credentials

- **Email:** `admin@example.com`
- **Password:** `admin123`

## 📍 Access Points

- **Frontend:** http://localhost:3000
- **Backend API:** http://localhost:8077
- **API Documentation:** http://localhost:8077/docs
- **Health Check:** http://localhost:8077/health

## 🏗️ Architecture

### Tech Stack

**Frontend:**
- Next.js 14 (App Router)
- React 18
- TypeScript
- Tailwind CSS
- Shadcn/ui
- Zustand (State Management)
- TanStack Query (Data Fetching)
- Axios (HTTP Client)

**Backend:**
- FastAPI
- Python 3.9+
- SQLAlchemy (ORM)
- SQLite (Database)
- JWT Authentication
- DeepSeek AI Integration

### Project Structure

```
assetflow-ai/
├── backend/
│   ├── app/
│   │   ├── api/v1/endpoints/  # API endpoints
│   │   ├── core/              # Core configuration
│   │   ├── models/            # Database models
│   │   ├── schemas/           # Pydantic schemas
│   │   └── services/          # Business logic
│   ├── requirements.txt
│   └── run.py
├── frontend/
│   ├── app/                   # Next.js app directory
│   ├── components/            # React components
│   ├── lib/                   # Utilities
│   └── store/                 # Zustand stores
└── README.md
```

## 🔧 Configuration

### Backend Configuration

Create a `.env` file in the `backend` directory:

```env
DEEPSEEK_API_KEY=your_deepseek_api_key_here
SECRET_KEY=your_secret_key_here
DATABASE_URL=sqlite:///./app.db
```

### Frontend Configuration

The frontend automatically connects to `http://localhost:8077` for the backend API.

## 📚 API Documentation

Once the backend is running, visit http://localhost:8077/docs for interactive API documentation powered by Swagger UI.

## 🎨 Features in Detail

### IT Assets Management
- Create, update, and delete IT assets
- Track specifications (RAM, CPU, Storage, OS)
- Image uploads for assets
- Custom fields support
- Filter by type, manufacturer, and year
- Bulk operations

### Telecom Management
- Track telecom providers and subscriptions
- Monitor subscription costs and dates
- Filter by provider and year
- Annual budget calculations

### Finance Module
- Real-time budget calculation
- IT Assets and Telecom cost breakdown
- AI-powered insights and recommendations
- Financial record tracking
- Invoice generation (PDF export)

### AI Assistant
- Chat interface with DeepSeek AI
- Context-aware responses
- Integration with platform data

### User Management
- Role-based access control (RBAC)
- Granular permissions per module
- User creation and management
- Admin dashboard

## 🚀 Performance Optimizations

- **Route Prefetching** - Instant navigation
- **Lazy Loading** - Code splitting for faster initial load
- **Smart Caching** - React Query with optimized cache strategies
- **Memoization** - React.memo and useMemo for component optimization
- **Image Optimization** - Next.js image optimization
- **Bundle Optimization** - Tree shaking and minification

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📝 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🙏 Acknowledgments

- DeepSeek AI for intelligent features
- Next.js team for the amazing framework
- FastAPI for the robust backend framework
- Shadcn/ui for beautiful components

## 📧 Support

For support, email support@assetflow.ai or open an issue in the repository.

## 🗺️ Roadmap

- [ ] Multi-tenant support
- [ ] Advanced reporting and analytics
- [ ] Mobile app (React Native)
- [ ] Email notifications
- [ ] Export to Excel/CSV
- [ ] Advanced search and filtering
- [ ] Asset lifecycle management
- [ ] Integration with third-party services

---

**Built with ❤️ for efficient IT and Finance management**
