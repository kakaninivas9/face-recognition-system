# Face Recognition System (FRS)

A production-ready face recognition system for attendance management with geo-restriction capabilities.

## 🚀 Features

### Core Functionality
- **User Registration & Authentication**
  - Email/password registration
  - Face registration with live webcam capture
  - Multi-factor authentication (password + face)
  - JWT-based session management

- **Face Recognition**
  - Real-time face detection and recognition
  - Face embedding extraction using DeepFace (Facenet512)
  - Confidence scoring for matches
  - Support for multiple face recognition models

- **Attendance Management**
  - Face-based check-in/check-out
  - Automatic working hours calculation
  - Attendance history and reports
  - Status tracking (present, late, absent, half-day)
  - Admin dashboard for all users

### Security Features
- **Geo-Restriction**
  - IP-based location verification
  - Configurable allowed countries, regions, and cities
  - IP whitelist support
  - Automatic 403 Forbidden for restricted locations

- **Additional Security**
  - Helmet.js security headers
  - Rate limiting (API, auth, face recognition endpoints)
  - HTTPS/SSL support
  - CORS configuration
  - Input validation and sanitization
  - Brute force protection (account locking)

### Technical Features
- Role-based access control (admin, user)
- MongoDB for scalable data storage
- Only face embeddings stored (no raw images)
- RESTful API architecture
- Microservices design
- Docker containerization
- Health check endpoints
- Comprehensive logging

## 📋 Prerequisites

- Docker and Docker Compose
- Node.js 18+ (for local development)
- Python 3.10+ (for AI service local development)
- MongoDB 7.0+ (or use Docker)
- 4GB+ RAM (recommended for AI service)

## 🏗️ Architecture

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Frontend  │────▶│   Nginx     │────▶│   Backend   │
│  (React)    │     │  (Proxy)    │     │  (Express)  │
└─────────────┘     └─────────────┘     └──────┬──────┘
                                                │
                    ┌─────────────┐            │
                    │  AI Service │◀───────────┘
                    │  (FastAPI)  │
                    └─────────────┘
                            │
                    ┌───────▼────────┐
                    │    MongoDB     │
                    │   (Database)   │
                    └────────────────┘
```

## 🚀 Quick Start

### 1. Clone and Setup

```bash
# Clone repository
git clone <repository-url>
cd frs-system

# Copy environment variables
cp .env.example .env

# Edit .env file with your configuration
nano .env
```

### 2. Configure Geo-Restriction

Edit `.env` file to configure location restrictions:

```bash
# Enable/disable geo-restriction
GEO_RESTRICTION_ENABLED=true

# Allowed countries (ISO country codes)
ALLOWED_COUNTRIES=US,CA,GB

# Allowed regions/states (leave empty to allow all within countries)
ALLOWED_REGIONS=CA,NY,TX

# Allowed cities (leave empty to allow all within regions)
ALLOWED_CITIES=San Francisco,New York,Austin

# IP whitelist (always allowed, regardless of location)
WHITELIST_IPS=192.168.1.100,10.0.0.50
```

### 3. Deploy with Docker Compose

```bash
# Build and start all services
docker-compose up -d

# Check service status
docker-compose ps

# View logs
docker-compose logs -f

# View specific service logs
docker-compose logs -f backend
docker-compose logs -f ai-service
```

### 4. Access the Application

- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:5000
- **AI Service**: http://localhost:8000
- **API Documentation**: http://localhost:8000/docs (if DEBUG=true)

## 📦 Manual Installation

### Backend Setup

```bash
cd backend

# Install dependencies
npm install

# Create .env file
cat > .env << EOF
MONGODB_URI=mongodb://localhost:27017/frs_db
JWT_ACCESS_SECRET=your-secret-key
JWT_REFRESH_SECRET=your-refresh-secret
AI_SERVICE_URL=http://localhost:8000
GEO_RESTRICTION_ENABLED=true
ALLOWED_COUNTRIES=US
EOF

# Start server
npm start

# Development mode with auto-reload
npm run dev
```

### AI Service Setup

```bash
cd ai-service

# Create virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Create .env file
cat > .env << EOF
DEBUG=false
FACE_MODEL=Facenet512
DETECTOR_BACKEND=opencv
MATCH_THRESHOLD=0.4
EOF

# Start service
uvicorn app.main:app --host 0.0.0.0 --port 8000

# Development mode with auto-reload
uvicorn app.main:app --reload
```

### Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Create .env file
echo "VITE_API_URL=http://localhost:5000" > .env

# Start development server
npm run dev

# Build for production
npm run build
```

## 🔧 Configuration

### Face Recognition Models

Available models in `ai-service/.env`:

```bash
# Options: VGG-Face, Facenet, Facenet512, OpenFace, DeepFace, DeepID, ArcFace, Dlib
FACE_MODEL=Facenet512

# Options: opencv, ssd, dlib, mtcnn, retinaface
DETECTOR_BACKEND=opencv

# Options: cosine, euclidean, euclidean_l2
DISTANCE_METRIC=cosine

# Match threshold (lower = stricter)
MATCH_THRESHOLD=0.4
```

### Security Headers

Configured in `backend/src/app.js` using Helmet.js:
- Content Security Policy
- HSTS
- X-Frame-Options
- X-Content-Type-Options

### Rate Limiting

Configured in `backend/src/middleware/rateLimiter.js`:
- General API: 100 requests/15 minutes
- Authentication: 5 requests/15 minutes
- Face operations: 10 requests/minute
- Registration: 3 requests/hour

## 🌍 Geo-Restriction Setup

### Understanding Geo-Restriction

The system uses `geoip-lite` to determine user location from IP address and restricts access based on:

1. **Country** - ISO country codes (e.g., US, CA, GB)
2. **Region** - State/province codes (e.g., CA, NY, TX)
3. **City** - City names (e.g., "San Francisco", "New York")
4. **IP Whitelist** - Specific IPs always allowed

### Configuration Examples

**Allow only US users:**
```bash
GEO_RESTRICTION_ENABLED=true
ALLOWED_COUNTRIES=US
ALLOWED_REGIONS=
ALLOWED_CITIES=
```

**Allow only California and New York:**
```bash
GEO_RESTRICTION_ENABLED=true
ALLOWED_COUNTRIES=US
ALLOWED_REGIONS=CA,NY
ALLOWED_CITIES=
```

**Allow only specific cities:**
```bash
GEO_RESTRICTION_ENABLED=true
ALLOWED_COUNTRIES=US
ALLOWED_REGIONS=CA
ALLOWED_CITIES=San Francisco,Los Angeles,San Diego
```

**Whitelist specific IPs:**
```bash
WHITELIST_IPS=192.168.1.100,10.0.0.50,203.0.113.42
```

### Testing Geo-Restriction

```bash
# Test from command line
curl -H "X-Forwarded-For: 8.8.8.8" http://localhost:5000/api/auth/profile

# Expected responses:
# - 200 OK: Location allowed
# - 403 Forbidden: Location restricted
```

### Important Notes

- Local IPs (127.0.0.1, 192.168.x.x, 10.x.x.x) are always allowed
- Geo-restriction can be disabled by setting `GEO_RESTRICTION_ENABLED=false`
- Works with reverse proxies (Nginx, Cloudflare) via X-Forwarded-For header
- GeoIP database may not be 100% accurate for all IPs

## 🔒 SSL/HTTPS Setup

### Generate Self-Signed Certificate (Development)

```bash
mkdir -p nginx/ssl
openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout nginx/ssl/key.pem \
  -out nginx/ssl/cert.pem
```

### Let's Encrypt (Production)

```bash
# Install certbot
sudo apt-get install certbot python3-certbot-nginx

# Generate certificate
sudo certbot --nginx -d yourdomain.com

# Auto-renewal
sudo certbot renew --dry-run
```

### Update Nginx Configuration

Uncomment HTTPS server block in `nginx/nginx.conf` and update:
```nginx
server_name your-domain.com;
ssl_certificate /etc/nginx/ssl/cert.pem;
ssl_certificate_key /etc/nginx/ssl/key.pem;
```

## 🗄️ Database Schema

### Users Collection
```javascript
{
  _id: ObjectId,
  email: String,
  password: String (hashed),
  firstName: String,
  lastName: String,
  role: String (enum: 'user', 'admin'),
  isActive: Boolean,
  hasFaceRegistered: Boolean,
  lastLogin: Date,
  loginAttempts: Number,
  lockUntil: Date,
  createdAt: Date,
  updatedAt: Date
}
```

### Face Embeddings Collection
```javascript
{
  _id: ObjectId,
  userId: ObjectId (ref: User),
  embedding: [Number], // 512-dimensional vector
  embeddingModel: String,
  captureMetadata: {
    captureDate: Date,
    imageQuality: String,
    faceDetectionConfidence: Number
  },
  isActive: Boolean,
  createdAt: Date,
  updatedAt: Date
}
```

### Attendance Collection
```javascript
{
  _id: ObjectId,
  userId: ObjectId (ref: User),
  checkInTime: Date,
  checkOutTime: Date,
  date: Date,
  status: String (enum: 'present', 'absent', 'late', 'half-day'),
  matchConfidence: Number,
  location: {
    ip: String,
    country: String,
    region: String,
    city: String,
    coordinates: [Number]
  },
  workingHours: Number,
  isManualEntry: Boolean,
  createdAt: Date,
  updatedAt: Date
}
```

## 🔌 API Endpoints

### Authentication
```
POST   /api/auth/register          - Register new user
POST   /api/auth/login             - Login with password
POST   /api/auth/face/register     - Register face (requires auth)
POST   /api/auth/face/login        - Login with face
POST   /api/auth/refresh           - Refresh access token
POST   /api/auth/logout            - Logout
GET    /api/auth/profile           - Get user profile
```

### Attendance
```
POST   /api/attendance/checkin     - Check in with face
POST   /api/attendance/checkout    - Check out
GET    /api/attendance/today       - Get today's attendance
GET    /api/attendance/history     - Get attendance history
GET    /api/attendance/monthly-report - Get monthly report
GET    /api/attendance/all         - Get all users (admin only)
POST   /api/attendance/manual      - Manual entry (admin only)
```

## 🚢 Production Deployment

### AWS EC2 Deployment

```bash
# 1. Launch EC2 instance (Ubuntu 22.04, t3.medium or larger)
# 2. Install Docker
sudo apt-get update
sudo apt-get install -y docker.io docker-compose
sudo usermod -aG docker ubuntu

# 3. Clone repository and configure
git clone <repo-url>
cd frs-system
cp .env.example .env
nano .env  # Edit configuration

# 4. Start services
docker-compose up -d

# 5. Configure firewall
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
```

### AWS Security Group Rules

```
Inbound Rules:
- SSH (22): Your IP only
- HTTP (80): 0.0.0.0/0
- HTTPS (443): 0.0.0.0/0

Outbound Rules:
- All traffic: 0.0.0.0/0
```

### GCP Compute Engine Deployment

```bash
# 1. Create VM instance
gcloud compute instances create frs-system \
  --machine-type=n1-standard-2 \
  --image-family=ubuntu-2204-lts \
  --image-project=ubuntu-os-cloud \
  --boot-disk-size=50GB

# 2. SSH into instance
gcloud compute ssh frs-system

# 3. Follow same steps as AWS
```

### Firewall Rules (IP-based Geo-Restriction)

```bash
# Allow specific IP ranges (example)
sudo ufw allow from 203.0.113.0/24 to any port 80
sudo ufw allow from 203.0.113.0/24 to any port 443

# Or use cloud provider firewall rules
# AWS: Security Groups
# GCP: VPC Firewall Rules
# Azure: Network Security Groups
```

## 📊 Monitoring and Logs

### View Logs

```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f backend
docker-compose logs -f ai-service

# Backend logs (if running directly)
tail -f backend/logs/combined.log
tail -f backend/logs/error.log
```

### Health Checks

```bash
# Backend health
curl http://localhost:5000/health

# AI service health
curl http://localhost:8000/health

# Frontend health
curl http://localhost:3000/
```

## 🧪 Testing

### Test Geo-Restriction

```bash
# Test with different IPs
curl -H "X-Forwarded-For: 8.8.8.8" http://localhost:5000/api/auth/profile

# Test with allowed IP
curl -H "X-Forwarded-For: YOUR_ALLOWED_IP" http://localhost:5000/api/auth/profile
```

### Test Face Recognition

```bash
# Register face
curl -X POST http://localhost:8000/api/extract-embedding \
  -H "Content-Type: application/json" \
  -d '{"image_data": "data:image/jpeg;base64,..."}'

# Match face
curl -X POST http://localhost:8000/api/match-face \
  -H "Content-Type: application/json" \
  -d '{
    "image_data": "data:image/jpeg;base64,...",
    "stored_embedding": [...]
  }'
```

## 🔄 Backup and Restore

### MongoDB Backup

```bash
# Backup
docker exec frs-mongodb mongodump --out /backup

# Export backup
docker cp frs-mongodb:/backup ./mongodb-backup

# Restore
docker exec -i frs-mongodb mongorestore /backup
```

## 🛠️ Troubleshooting

### Common Issues

**1. Face not detected**
- Ensure good lighting
- Face should be centered and clearly visible
- Try different detector backend (mtcnn, retinaface)

**2. Geo-restriction not working**
- Check if X-Forwarded-For header is being passed
- Verify IP is not in local range
- Test with external IP: `curl ipinfo.io/ip`

**3. High memory usage (AI service)**
- AI service requires 2GB+ RAM
- Consider using lighter model (OpenFace instead of Facenet512)
- Adjust Docker memory limits

**4. MongoDB connection issues**
- Check MongoDB is running: `docker-compose ps`
- Verify connection string in .env
- Check MongoDB logs: `docker-compose logs mongodb`

### Debug Mode

Enable debug logging:

```bash
# Backend
NODE_ENV=development
LOG_LEVEL=debug

# AI Service
DEBUG=true
```

## 📝 License

This project is licensed under the MIT License.

## 🤝 Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open Pull Request

## 📧 Support

For issues and questions:
- Create an issue on GitHub
- Check existing documentation
- Review troubleshooting section

## 🔐 Security Considerations

- Change all default passwords and secrets
- Use HTTPS in production
- Regularly update dependencies
- Monitor access logs
- Implement backup strategy
- Use strong JWT secrets
- Configure rate limiting appropriately
- Regularly update GeoIP database
- Use firewall rules in addition to geo-restriction
- Implement monitoring and alerting

## 🎯 Performance Tips

- Use CDN for static assets
- Enable Redis for session management (optional enhancement)
- Implement database indexing
- Use Nginx caching
- Monitor and optimize database queries
- Consider horizontal scaling for high traffic
- Use load balancer for multiple backend instances
