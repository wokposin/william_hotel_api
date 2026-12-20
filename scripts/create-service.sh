#!/bin/bash

API_URL="http://localhost:5000/api/v1/services/drinks/foods"

# Prompt for values
read -p "Enter name (e.g., Rice, Fanta, Snooker): " NAME
read -p "Enter categoryType (e.g., food, drink, game, laundry): " CATEGORY_TYPE
read -p "Enter category ID: " CATEGORY_ID
read -p "Enter your JWT token: " TOKEN

# Send request
curl -s -X POST "$API_URL" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d "{
        \"name\": \"$NAME\",
        \"categoryType\": \"$CATEGORY_TYPE\",
	\"categoryId\": \"$CATEGORY_ID\",
        \"costPrice\": 500,
        \"cashPrice\": 700,
	\"creditPrice\": 700,
	\"quantity\": 30
      }" | jq

