# Face Recognition System - Project Structure

```
frs-system/
├── backend/                          # Node.js + Express Backend
│   ├── src/
│   │   ├── config/
│   │   │   ├── database.js          # MongoDB connection
│   │   │   ├── jwt.js               # JWT configuration
│   │   │   └── geoip.js             # GeoIP configuration
│   │   ├── middleware/
│   │   │   ├── auth.js              # JWT authentication
│   │   │   ├── geoRestriction.js    # IP-based geo-restriction
│   │   │   ├── rateLimiter.js       # Rate limiting
│   │   │   └── validation.js        # Input validation
│   │   ├── models/
│   │   │   ├── User.js              # User schema
│   │   │   ├── FaceEmbedding.js     # Face embeddings schema
│   │   │   └── Attendance.js        # Attendance logs schema
│   │   ├── routes/
│   │   │   ├── auth.js              # Authentication routes
│   │   │   ├── user.js              # User management routes
│   │   │   └── attendance.js        # Attendance routes
│   │   ├── controllers/
│   │   │   ├── authController.js
│   │   │   ├── userController.js
│   │   │   └── attendanceController.js
│   │   ├── services/
│   │   │   ├── faceService.js       # Interface with AI service
│   │   │   └── geoService.js        # Geolocation service
│   │   └── app.js                   # Express app setup
│   ├── .env.example
│   ├── package.json
│   └── Dockerfile
│
├── ai-service/                       # Python FastAPI Microservice
│   ├── app/
│   │   ├── main.py                  # FastAPI application
│   │   ├── models.py                # Pydantic models
│   │   ├── face_recognition.py      # Face recognition logic
│   │   └── config.py                # Configuration
│   ├── requirements.txt
│   └── Dockerfile
│
├── frontend/                         # React Frontend
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Auth/
│   │   │   │   ├── Register.jsx
│   │   │   │   ├── Login.jsx
│   │   │   │   └── WebcamCapture.jsx
│   │   │   ├── Dashboard/
│   │   │   │   ├── Dashboard.jsx
│   │   │   │   ├── AttendanceLog.jsx
│   │   │   │   └── UserManagement.jsx
│   │   │   ├── Layout/
│   │   │   │   ├── Navbar.jsx
│   │   │   │   └── Sidebar.jsx
│   │   │   └── Common/
│   │   │       ├── Button.jsx
│   │   │       └── Card.jsx
│   │   ├── contexts/
│   │   │   └── AuthContext.jsx
│   │   ├── services/
│   │   │   └── api.js               # API client
│   │   ├── utils/
│   │   │   └── helpers.js
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── package.json
│   ├── vite.config.js
│   ├── tailwind.config.js
│   └── Dockerfile
│
├── nginx/
│   ├── nginx.conf                    # Nginx configuration
│   └── ssl/                          # SSL certificates
│
├── docker-compose.yml                # Docker Compose configuration
├── .env.example                      # Environment variables template
└── README.md                         # Deployment instructions
```

## Service Architecture

### 1. Backend Service (Node.js + Express)
- Port: 5000
- Handles user management, authentication, and business logic
- Communicates with AI service for face recognition
- Implements geo-restriction middleware
- MongoDB for data persistence

### 2. AI Service (Python FastAPI)
- Port: 8000
- Face detection and embedding extraction
- Face matching and confidence scoring
- Uses DeepFace library
- Stateless microservice

### 3. Frontend (React + Vite)
- Port: 3000
- Modern UI with Tailwind CSS
- Webcam integration for face capture
- Real-time face recognition feedback
- Admin dashboard for user management

### 4. Nginx (Reverse Proxy)
- Port: 80/443
- SSL termination
- Load balancing
- Static file serving

### 5. MongoDB
- Port: 27017
- User data and embeddings
- Attendance logs
- Replica set ready

## Data Flow

1. **Registration**: Frontend → Backend → AI Service (extract embedding) → MongoDB
2. **Login**: Frontend → Backend → AI Service (match face) → JWT token
3. **Attendance**: Frontend → Backend → Validate location → Mark attendance → MongoDB
