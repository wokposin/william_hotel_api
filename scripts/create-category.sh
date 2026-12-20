#!/bin/bash

API_URL="http://localhost:5000/api/v1/services/categories"

# Prompt for values
read -p "Enter name of Category(e.g., Wine, Juice, Soup, PS): " NAME
read -p "Enter categoryType (e.g., food, drink, game, laundry): " CATEGORY_TYPE
read -p "Enter your JWT token: " TOKEN

# Send request
curl -s -X POST "$API_URL" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d "{
        \"name\": \"$NAME\",
        \"categoryType\": \"$CATEGORY_TYPE\"
      }" | jq

