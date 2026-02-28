# Production Deployment Guide

## Pre-Deployment Checklist

### Security
- [ ] Change all default passwords in `.env`
- [ ] Generate strong JWT secrets (minimum 32 characters)
- [ ] Configure SSL/TLS certificates
- [ ] Enable HTTPS redirect in Nginx
- [ ] Set up firewall rules
- [ ] Configure geo-restriction settings
- [ ] Review and adjust rate limiting
- [ ] Enable HSTS headers
- [ ] Set `NODE_ENV=production`

### Configuration
- [ ] Configure allowed CORS origins
- [ ] Set up MongoDB authentication
- [ ] Configure backup strategy
- [ ] Set appropriate log levels
- [ ] Configure monitoring and alerting
- [ ] Review and adjust Docker resource limits

### Testing
- [ ] Test user registration and login
- [ ] Test face registration and recognition
- [ ] Test attendance check-in/check-out
- [ ] Test geo-restriction from different IPs
- [ ] Load testing with expected traffic
- [ ] Test backup and restore procedures

## AWS Deployment

### 1. Launch EC2 Instance

```bash
# Recommended instance types:
# - Development: t3.medium (2 vCPU, 4GB RAM)
# - Production: t3.large or m5.large (2 vCPU, 8GB RAM)

# Create instance with AWS CLI
aws ec2 run-instances \
  --image-id ami-0c55b159cbfafe1f0 \
  --instance-type t3.large \
  --key-name your-key-pair \
  --security-group-ids sg-xxxxx \
  --subnet-id subnet-xxxxx \
  --block-device-mappings '[{"DeviceName":"/dev/sda1","Ebs":{"VolumeSize":50,"VolumeType":"gp3"}}]' \
  --tag-specifications 'ResourceType=instance,Tags=[{Key=Name,Value=FRS-Production}]'
```

### 2. Configure Security Group

```bash
# Inbound Rules
aws ec2 authorize-security-group-ingress \
  --group-id sg-xxxxx \
  --protocol tcp --port 22 --cidr YOUR_IP/32

aws ec2 authorize-security-group-ingress \
  --group-id sg-xxxxx \
  --protocol tcp --port 80 --cidr 0.0.0.0/0

aws ec2 authorize-security-group-ingress \
  --group-id sg-xxxxx \
  --protocol tcp --port 443 --cidr 0.0.0.0/0
```

### 3. Connect and Setup

```bash
# Connect to instance
ssh -i your-key.pem ubuntu@your-instance-ip

# Update system
sudo apt-get update && sudo apt-get upgrade -y

# Install Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo usermod -aG docker ubuntu

# Install Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# Logout and login again
exit
```

### 4. Deploy Application

```bash
# Clone repository
git clone your-repo-url
cd frs-system

# Configure environment
cp .env.example .env
nano .env  # Edit with production values

# Generate SSL certificate with Let's Encrypt
sudo apt-get install certbot python3-certbot-nginx
sudo certbot certonly --standalone -d yourdomain.com

# Copy certificates
sudo cp /etc/letsencrypt/live/yourdomain.com/fullchain.pem nginx/ssl/cert.pem
sudo cp /etc/letsencrypt/live/yourdomain.com/privkey.pem nginx/ssl/key.pem
sudo chown ubuntu:ubuntu nginx/ssl/*

# Start services
docker-compose up -d

# View logs
docker-compose logs -f
```

### 5. Configure Auto-Renewal for SSL

```bash
# Test renewal
sudo certbot renew --dry-run

# Add cron job
sudo crontab -e

# Add this line:
0 0 1 * * certbot renew --quiet && docker-compose restart nginx
```

## GCP Deployment

### 1. Create VM Instance

```bash
# Create instance
gcloud compute instances create frs-production \
  --zone=us-central1-a \
  --machine-type=n1-standard-2 \
  --image-family=ubuntu-2204-lts \
  --image-project=ubuntu-os-cloud \
  --boot-disk-size=50GB \
  --boot-disk-type=pd-standard \
  --tags=http-server,https-server

# Create firewall rules
gcloud compute firewall-rules create allow-http \
  --allow=tcp:80 \
  --target-tags=http-server

gcloud compute firewall-rules create allow-https \
  --allow=tcp:443 \
  --target-tags=https-server
```

### 2. Connect and Setup

```bash
# SSH into instance
gcloud compute ssh frs-production --zone=us-central1-a

# Follow same setup steps as AWS (steps 3-5)
```

## IP-Based Geo-Restriction

### Using Cloud Firewall Rules

#### AWS Security Group Rules

```bash
# Allow specific IP ranges only
aws ec2 authorize-security-group-ingress \
  --group-id sg-xxxxx \
  --protocol tcp --port 80 \
  --cidr 203.0.113.0/24

aws ec2 authorize-security-group-ingress \
  --group-id sg-xxxxx \
  --protocol tcp --port 443 \
  --cidr 203.0.113.0/24

# Repeat for each allowed IP range
```

#### GCP Firewall Rules

```bash
# Allow specific IP ranges
gcloud compute firewall-rules create allow-http-geo \
  --allow=tcp:80 \
  --source-ranges=203.0.113.0/24,198.51.100.0/24 \
  --target-tags=http-server

gcloud compute firewall-rules create allow-https-geo \
  --allow=tcp:443 \
  --source-ranges=203.0.113.0/24,198.51.100.0/24 \
  --target-tags=https-server
```

### Using Application-Level Geo-Restriction

Configure in `.env`:

```bash
GEO_RESTRICTION_ENABLED=true

# United States only
ALLOWED_COUNTRIES=US

# California and New York only
ALLOWED_COUNTRIES=US
ALLOWED_REGIONS=CA,NY

# Specific cities
ALLOWED_COUNTRIES=US
ALLOWED_REGIONS=CA
ALLOWED_CITIES=San Francisco,Los Angeles,San Diego

# IP Whitelist (always allowed)
WHITELIST_IPS=203.0.113.42,198.51.100.100
```

## Monitoring and Logging

### 1. CloudWatch (AWS) / Cloud Logging (GCP)

```bash
# Install CloudWatch agent (AWS)
wget https://s3.amazonaws.com/amazoncloudwatch-agent/ubuntu/amd64/latest/amazon-cloudwatch-agent.deb
sudo dpkg -i amazon-cloudwatch-agent.deb

# Configure agent
sudo /opt/aws/amazon-cloudwatch-agent/bin/amazon-cloudwatch-agent-ctl \
  -a fetch-config \
  -m ec2 \
  -s -c file:/path/to/config.json
```

### 2. Application Logging

```bash
# View application logs
docker-compose logs -f backend
docker-compose logs -f ai-service

# Export logs
docker-compose logs backend > backend-logs.txt
docker-compose logs ai-service > ai-service-logs.txt
```

### 3. Set Up Log Rotation

```bash
# Configure Docker log rotation
sudo nano /etc/docker/daemon.json

# Add:
{
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "10m",
    "max-file": "3"
  }
}

# Restart Docker
sudo systemctl restart docker
```

## Database Backup

### Automated Backup Script

```bash
#!/bin/bash
# /usr/local/bin/backup-mongodb.sh

BACKUP_DIR="/var/backups/mongodb"
DATE=$(date +%Y%m%d_%H%M%S)

# Create backup
docker exec frs-mongodb mongodump --out /backup/$DATE

# Copy to host
docker cp frs-mongodb:/backup/$DATE $BACKUP_DIR/

# Upload to S3 (optional)
aws s3 sync $BACKUP_DIR s3://your-bucket/mongodb-backups/

# Cleanup old backups (keep last 7 days)
find $BACKUP_DIR -type d -mtime +7 -exec rm -rf {} +

echo "Backup completed: $DATE"
```

### Schedule with Cron

```bash
# Add to crontab
sudo crontab -e

# Daily backup at 2 AM
0 2 * * * /usr/local/bin/backup-mongodb.sh >> /var/log/mongodb-backup.log 2>&1
```

## Performance Optimization

### 1. MongoDB Indexing

Connect to MongoDB and create indexes:

```javascript
// Connect to MongoDB
docker exec -it frs-mongodb mongosh -u admin -p password

use frs_db

// Create indexes
db.users.createIndex({ email: 1 }, { unique: true })
db.faceembeddings.createIndex({ userId: 1 }, { unique: true })
db.attendances.createIndex({ userId: 1, date: -1 })
db.attendances.createIndex({ date: -1 })
```

### 2. Nginx Caching

Update `nginx/nginx.conf`:

```nginx
# Add cache zone
proxy_cache_path /var/cache/nginx levels=1:2 keys_zone=api_cache:10m max_size=100m inactive=60m;

# In server block
location /api/ {
    proxy_cache api_cache;
    proxy_cache_valid 200 5m;
    proxy_cache_bypass $http_pragma $http_authorization;
}
```

### 3. Docker Resource Limits

Update `docker-compose.yml`:

```yaml
services:
  backend:
    deploy:
      resources:
        limits:
          cpus: '1'
          memory: 1G
        reservations:
          cpus: '0.5'
          memory: 512M
```

## Scaling Considerations

### Horizontal Scaling

1. **Load Balancer**: Use AWS ALB or GCP Load Balancer
2. **Multiple Backend Instances**: Scale backend service
3. **Redis for Sessions**: Implement Redis for shared sessions
4. **MongoDB Replica Set**: Set up MongoDB replication

### Vertical Scaling

1. Upgrade instance type
2. Increase MongoDB storage
3. Optimize AI service model

## Troubleshooting Production Issues

### High CPU Usage

```bash
# Check processes
docker stats

# Check AI service
docker-compose logs ai-service | grep -i error

# Consider lighter model
echo "FACE_MODEL=OpenFace" >> .env
docker-compose restart ai-service
```

### Memory Issues

```bash
# Check memory usage
free -h
docker stats

# Increase swap
sudo fallocate -l 4G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
```

### Database Connection Issues

```bash
# Check MongoDB status
docker-compose ps mongodb
docker-compose logs mongodb

# Restart MongoDB
docker-compose restart mongodb
```

## Security Hardening

### 1. System Updates

```bash
# Enable automatic updates
sudo apt-get install unattended-upgrades
sudo dpkg-reconfigure -plow unattended-upgrades
```

### 2. Fail2Ban

```bash
# Install fail2ban
sudo apt-get install fail2ban

# Configure
sudo nano /etc/fail2ban/jail.local

# Add:
[sshd]
enabled = true
maxretry = 3
```

### 3. Regular Security Audits

```bash
# Update dependencies regularly
cd backend && npm audit fix
cd ai-service && pip list --outdated
```

## Rollback Procedure

```bash
# Stop current deployment
docker-compose down

# Restore from backup
docker cp mongodb-backup/$DATE frs-mongodb:/backup/
docker exec frs-mongodb mongorestore /backup/$DATE

# Deploy previous version
git checkout previous-tag
docker-compose up -d
```

## Maintenance Mode

Create a maintenance page and redirect in Nginx:

```nginx
location / {
    return 503;
}

error_page 503 /maintenance.html;
location = /maintenance.html {
    root /usr/share/nginx/html;
    internal;
}
```

## Support and Documentation

- Keep this guide updated with your changes
- Document custom configurations
- Maintain runbook for common issues
- Set up on-call rotation for critical issues
