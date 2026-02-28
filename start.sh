#!/bin/bash

# Face Recognition System - Quick Start Script

set -e

echo "=================================="
echo "Face Recognition System Setup"
echo "=================================="
echo ""

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    echo "❌ Docker is not installed. Please install Docker first."
    exit 1
fi

# Check if Docker Compose is installed
if ! command -v docker-compose &> /dev/null; then
    echo "❌ Docker Compose is not installed. Please install Docker Compose first."
    exit 1
fi

echo "✅ Docker and Docker Compose are installed"
echo ""

# Create .env file if it doesn't exist
if [ ! -f .env ]; then
    echo "📝 Creating .env file from template..."
    cp .env.example .env
    echo "⚠️  Please edit .env file and configure your settings"
    echo "   Especially change the following:"
    echo "   - MONGO_ROOT_PASSWORD"
    echo "   - JWT_ACCESS_SECRET"
    echo "   - JWT_REFRESH_SECRET"
    echo "   - GEO_RESTRICTION_ENABLED and location settings"
    echo ""
    read -p "Press Enter to continue after editing .env file..."
fi

# Create nginx ssl directory
echo "📁 Creating directories..."
mkdir -p nginx/ssl

# Generate self-signed SSL certificate
if [ ! -f nginx/ssl/cert.pem ]; then
    echo "🔐 Generating self-signed SSL certificate..."
    openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
        -keyout nginx/ssl/key.pem \
        -out nginx/ssl/cert.pem \
        -subj "/C=US/ST=State/L=City/O=Organization/CN=localhost" 2>/dev/null
    echo "✅ SSL certificate generated"
fi

echo ""
echo "🐳 Building Docker images..."
docker-compose build

echo ""
echo "🚀 Starting services..."
docker-compose up -d

echo ""
echo "⏳ Waiting for services to be ready..."
sleep 10

# Check service health
echo ""
echo "🏥 Checking service health..."

# Check backend
if curl -s http://localhost:5000/health > /dev/null 2>&1; then
    echo "✅ Backend is healthy"
else
    echo "⚠️  Backend is not responding yet (may need more time)"
fi

# Check AI service
if curl -s http://localhost:8000/health > /dev/null 2>&1; then
    echo "✅ AI Service is healthy"
else
    echo "⚠️  AI Service is not responding yet (may need more time)"
fi

# Check frontend
if curl -s http://localhost:3000 > /dev/null 2>&1; then
    echo "✅ Frontend is healthy"
else
    echo "⚠️  Frontend is not responding yet (may need more time)"
fi

echo ""
echo "=================================="
echo "✨ Setup Complete!"
echo "=================================="
echo ""
echo "Access your application at:"
echo "  Frontend:  http://localhost:3000"
echo "  Backend:   http://localhost:5000"
echo "  AI Service: http://localhost:8000"
echo ""
echo "Useful commands:"
echo "  View logs:           docker-compose logs -f"
echo "  Stop services:       docker-compose down"
echo "  Restart services:    docker-compose restart"
echo "  View status:         docker-compose ps"
echo ""
echo "📚 Read README.md for detailed documentation"
echo ""
