#!/bin/bash

API_URL="http://localhost:3001/api/v2"

# Prompt for values
read -p "Enter permission name (e.g., guests_delete, guests_update): " PERM_NAME
read -p "Enter permission type (e.g., action, view): " PERM_TYPE
read -p "Enter your JWT token: " TOKEN

# Send request
curl -s -X POST "$API_URL/hotels/admins" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d "{
        \"name\": \"$PERM_NAME\",
        \"type\": \"$PERM_TYPE\"
      }"