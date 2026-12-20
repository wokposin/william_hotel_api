#!/bin/bash

API_URL="http://localhost:3001/api/v2/users"

# Prompt for values
read -p "Enter User ID: " USER_ID
read -p "Enter permission name (e.g., guests_delete, guests_update): " PERM_NAME
read -p "Enter permission type (e.g., action, view): " PERM_TYPE
read -p "Enter permission value (true/false): " PERM_VALUE
read -p "Enter your JWT token: " TOKEN

# Send request
curl -s -X POST "$API_URL/$USER_ID/permissions" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d "{
        \"permissions\": [
          {
            \"name\": \"$PERM_NAME\",
            \"type\": \"$PERM_TYPE\",
            \"value\": $PERM_VALUE
          }
        ]
      }" | jq

