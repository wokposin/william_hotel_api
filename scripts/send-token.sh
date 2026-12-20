#!/bin/bash

# Script to create a test user via API

API_URL="http://localhost:3000/api/v1/auth/verify-account/request"

# Sample user data (modify as needed)
curl -s -X POST "$API_URL" \
  -H "Content-Type: application/json" \
  -d '{
       "email": "wisdomokposin@gmail.com",
       "password": "12345",
       "name": "wisdom"
  }' | jq
