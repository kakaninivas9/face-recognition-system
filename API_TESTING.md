# API Testing Guide

This guide provides examples for testing all API endpoints using cURL and other tools.

## Base URL

```
Local: http://localhost:5000/api
Production: https://yourdomain.com/api
```

## Authentication Flow

### 1. Register User

```bash
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "john.doe@example.com",
    "password": "SecurePass123!",
    "firstName": "John",
    "lastName": "Doe"
  }'
```

Response:
```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "user": {
      "id": "507f1f77bcf86cd799439011",
      "email": "john.doe@example.com",
      "firstName": "John",
      "lastName": "Doe",
      "role": "user",
      "hasFaceRegistered": false
    },
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

### 2. Login with Password

```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "john.doe@example.com",
    "password": "SecurePass123!"
  }'
```

### 3. Register Face

```bash
# First, capture image and convert to base64
# Use the webcam in browser or:
# base64 -i face.jpg -o face.txt

curl -X POST http://localhost:5000/api/auth/face/register \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN" \
  -d '{
    "imageData": "data:image/jpeg;base64,/9j/4AAQSkZJRg..."
  }'
```

Response:
```json
{
  "success": true,
  "message": "Face registered successfully",
  "data": {
    "confidence": 0.95
  }
}
```

### 4. Login with Face

```bash
curl -X POST http://localhost:5000/api/auth/face/login \
  -H "Content-Type: application/json" \
  -d '{
    "imageData": "data:image/jpeg;base64,/9j/4AAQSkZJRg..."
  }'
```

### 5. Get Profile

```bash
curl -X GET http://localhost:5000/api/auth/profile \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```

### 6. Refresh Token

```bash
curl -X POST http://localhost:5000/api/auth/refresh \
  -H "Content-Type: application/json" \
  -d '{
    "refreshToken": "YOUR_REFRESH_TOKEN"
  }'
```

### 7. Logout

```bash
curl -X POST http://localhost:5000/api/auth/logout \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```

## Attendance Management

### 1. Check In

```bash
curl -X POST http://localhost:5000/api/attendance/checkin \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN" \
  -d '{
    "imageData": "data:image/jpeg;base64,/9j/4AAQSkZJRg..."
  }'
```

Response:
```json
{
  "success": true,
  "message": "Check-in successful",
  "data": {
    "attendance": {
      "id": "507f1f77bcf86cd799439012",
      "checkInTime": "2024-01-15T09:00:00.000Z",
      "date": "2024-01-15T00:00:00.000Z",
      "status": "present",
      "matchConfidence": 0.92
    }
  }
}
```

### 2. Check Out

```bash
curl -X POST http://localhost:5000/api/attendance/checkout \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```

### 3. Get Today's Attendance

```bash
curl -X GET http://localhost:5000/api/attendance/today \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```

### 4. Get Attendance History

```bash
# Basic request
curl -X GET http://localhost:5000/api/attendance/history \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"

# With date range
curl -X GET "http://localhost:5000/api/attendance/history?startDate=2024-01-01&endDate=2024-01-31&page=1&limit=30" \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```

### 5. Get Monthly Report

```bash
curl -X GET "http://localhost:5000/api/attendance/monthly-report?year=2024&month=1" \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```

Response:
```json
{
  "success": true,
  "data": {
    "year": 2024,
    "month": 1,
    "summary": {
      "present": 20,
      "late": 3,
      "absent": 2,
      "halfDay": 0,
      "totalWorkingHours": 168.5
    }
  }
}
```

### 6. Get All Users' Attendance (Admin Only)

```bash
curl -X GET "http://localhost:5000/api/attendance/all?date=2024-01-15" \
  -H "Authorization: Bearer ADMIN_ACCESS_TOKEN"
```

### 7. Manual Attendance Entry (Admin Only)

```bash
curl -X POST http://localhost:5000/api/attendance/manual \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ADMIN_ACCESS_TOKEN" \
  -d '{
    "userId": "507f1f77bcf86cd799439011",
    "date": "2024-01-15",
    "checkInTime": "2024-01-15T09:00:00.000Z",
    "checkOutTime": "2024-01-15T17:00:00.000Z",
    "status": "present",
    "notes": "Manual entry due to system maintenance"
  }'
```

## AI Service Testing

### 1. Health Check

```bash
curl -X GET http://localhost:8000/health
```

Response:
```json
{
  "status": "healthy",
  "model": "Facenet512",
  "detector": "opencv",
  "version": "1.0.0"
}
```

### 2. Extract Embedding

```bash
curl -X POST http://localhost:8000/api/extract-embedding \
  -H "Content-Type: application/json" \
  -d '{
    "image_data": "data:image/jpeg;base64,/9j/4AAQSkZJRg..."
  }'
```

Response:
```json
{
  "success": true,
  "embedding": [0.123, -0.456, 0.789, ...],
  "confidence": 0.95,
  "face_detected": true,
  "metadata": {
    "facial_area": {"x": 100, "y": 150, "w": 200, "h": 250},
    "embedding_dimension": 512,
    "quality": "high"
  }
}
```

### 3. Match Face

```bash
curl -X POST http://localhost:8000/api/match-face \
  -H "Content-Type: application/json" \
  -d '{
    "image_data": "data:image/jpeg;base64,/9j/4AAQSkZJRg...",
    "stored_embedding": [0.123, -0.456, 0.789, ...]
  }'
```

### 4. Verify Face Quality

```bash
curl -X POST http://localhost:8000/api/verify-quality \
  -H "Content-Type: application/json" \
  -d '{
    "image_data": "data:image/jpeg;base64,/9j/4AAQSkZJRg..."
  }'
```

Response:
```json
{
  "success": true,
  "is_good_quality": true,
  "issues": [],
  "recommendations": []
}
```

## Testing Geo-Restriction

### Test with Different IP Addresses

```bash
# Test with US IP (should be allowed if configured)
curl -H "X-Forwarded-For: 8.8.8.8" \
  http://localhost:5000/api/auth/profile \
  -H "Authorization: Bearer YOUR_TOKEN"

# Test with non-US IP (should be blocked if restricted to US)
curl -H "X-Forwarded-For: 212.58.246.79" \
  http://localhost:5000/api/auth/profile \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### Check Geo-Location

```bash
# Your current public IP
curl ipinfo.io/ip

# Get geo-location info
curl ipinfo.io/8.8.8.8
```

## Testing Rate Limiting

### Test Auth Rate Limit (5 requests per 15 minutes)

```bash
# Run this 6 times quickly
for i in {1..6}; do
  curl -X POST http://localhost:5000/api/auth/login \
    -H "Content-Type: application/json" \
    -d '{"email":"test@example.com","password":"wrong"}' \
    -w "\nRequest $i - Status: %{http_code}\n"
  sleep 1
done
```

Expected: First 5 requests return 401, 6th returns 429 (Too Many Requests)

### Test Face Recognition Rate Limit (10 per minute)

```bash
# Run this 11 times
for i in {1..11}; do
  curl -X POST http://localhost:5000/api/attendance/checkin \
    -H "Authorization: Bearer YOUR_TOKEN" \
    -H "Content-Type: application/json" \
    -d '{"imageData":"data:image/jpeg;base64,test"}' \
    -w "\nRequest $i - Status: %{http_code}\n"
  sleep 1
done
```

## Error Responses

### 400 Bad Request
```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    {
      "field": "email",
      "message": "Please provide a valid email address"
    }
  ]
}
```

### 401 Unauthorized
```json
{
  "success": false,
  "message": "Invalid token."
}
```

### 403 Forbidden (Geo-Restricted)
```json
{
  "success": false,
  "message": "Access denied. Service not available in your location.",
  "code": "GEO_RESTRICTED",
  "location": {
    "country": "GB",
    "region": "ENG",
    "city": "London"
  }
}
```

### 429 Too Many Requests
```json
{
  "success": false,
  "message": "Too many requests. Please try again later.",
  "retryAfter": 900
}
```

### 500 Internal Server Error
```json
{
  "success": false,
  "message": "Internal server error"
}
```

## Postman Collection

Import this JSON to get started with Postman:

```json
{
  "info": {
    "name": "Face Recognition System API",
    "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
  },
  "item": [
    {
      "name": "Auth",
      "item": [
        {
          "name": "Register",
          "request": {
            "method": "POST",
            "url": "{{base_url}}/auth/register",
            "body": {
              "mode": "raw",
              "raw": "{\n  \"email\": \"test@example.com\",\n  \"password\": \"SecurePass123!\",\n  \"firstName\": \"Test\",\n  \"lastName\": \"User\"\n}"
            }
          }
        },
        {
          "name": "Login",
          "request": {
            "method": "POST",
            "url": "{{base_url}}/auth/login",
            "body": {
              "mode": "raw",
              "raw": "{\n  \"email\": \"test@example.com\",\n  \"password\": \"SecurePass123!\"\n}"
            }
          }
        }
      ]
    }
  ],
  "variable": [
    {
      "key": "base_url",
      "value": "http://localhost:5000/api"
    }
  ]
}
```

## Load Testing with Apache Bench

```bash
# Install Apache Bench
sudo apt-get install apache2-utils

# Test login endpoint
ab -n 100 -c 10 -p login.json -T "application/json" \
  http://localhost:5000/api/auth/login

# Where login.json contains:
# {"email":"test@example.com","password":"SecurePass123!"}

# Test health endpoint
ab -n 1000 -c 50 http://localhost:5000/health
```

## Integration Testing Script

```bash
#!/bin/bash
# test-integration.sh

BASE_URL="http://localhost:5000/api"

# Register user
echo "1. Testing registration..."
REGISTER_RESPONSE=$(curl -s -X POST $BASE_URL/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Test123!@#","firstName":"Test","lastName":"User"}')

echo $REGISTER_RESPONSE | jq .

# Extract token
TOKEN=$(echo $REGISTER_RESPONSE | jq -r '.data.accessToken')

# Get profile
echo "2. Testing get profile..."
curl -s -X GET $BASE_URL/auth/profile \
  -H "Authorization: Bearer $TOKEN" | jq .

# Logout
echo "3. Testing logout..."
curl -s -X POST $BASE_URL/auth/logout \
  -H "Authorization: Bearer $TOKEN" | jq .

echo "Integration tests completed!"
```

## Monitoring and Debugging

### Check Service Health

```bash
# Backend
curl http://localhost:5000/health

# AI Service
curl http://localhost:8000/health

# MongoDB (from inside container)
docker exec frs-mongodb mongosh --eval "db.adminCommand('ping')"
```

### Debug Mode

Enable debug logging:

```bash
# Backend
export LOG_LEVEL=debug
export NODE_ENV=development

# AI Service
export DEBUG=true
```

### View Real-Time Logs

```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f backend

# Filter for errors
docker-compose logs backend | grep -i error
```

## Best Practices

1. **Always test in development first**
2. **Use environment variables for sensitive data**
3. **Test with different user roles (user, admin)**
4. **Test rate limiting behavior**
5. **Verify geo-restriction with multiple IPs**
6. **Check error handling for all edge cases**
7. **Load test before production deployment**
8. **Monitor logs during testing**
9. **Clean up test data after testing**

## Common Test Scenarios

### Scenario 1: Complete User Journey
1. Register user
2. Register face
3. Login with face
4. Check in
5. Check out
6. View attendance history

### Scenario 2: Admin Workflow
1. Login as admin
2. View all users' attendance
3. Create manual attendance entry
4. Generate reports

### Scenario 3: Security Testing
1. Test rate limiting
2. Test geo-restriction
3. Test invalid tokens
4. Test SQL injection attempts
5. Test XSS attempts
