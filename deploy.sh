#!/bin/bash
set -e

echo "🚀 Starting deployment for Wiventory API..."

# Navigate to project folder
cd /home/wikki/william_hotel_api

echo "🏗️ Building TypeScript project..."
npm run build

echo "📄 Syncing email templates..."
# -a : archive mode (preserve permissions, timestamps)
# -u : skip files that are newer on the destination
# --delete : remove files in dest that no longer exist in src
rsync -au --delete src/emailTemplates/ dist/src/emailTemplates/

echo "🔁 Restarting Wiventory API service..."
sudo systemctl restart william_v2.service

echo "✅ Deployment completed successfully!"