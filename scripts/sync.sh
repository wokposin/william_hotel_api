#!/bin/bash

# Script to create a test user via API

API_URL="http://localhost:5000/api/v1/services/sync/update-items"

# Sample user data (modify as needed)
curl -s -X POST "$API_URL" \
  -H "Content-Type: application/json" \
  -d '{
  }'
