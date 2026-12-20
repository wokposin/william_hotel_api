#!/bin/bash

# Script to create a test user via API

API_URL="http://localhost:3000/api/v1/users"

# Prompt for JWT token
read -p "Enter your JWT token: " TOKEN

# Send POST request with token in JSON body
curl -s -X POST "$API_URL" \
  -H "Content-Type: application/json" \
  -d "{\"token\": \"$TOKEN\"}" | jq

