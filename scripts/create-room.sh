#!/bin/bash

API_URL="http://localhost:5000/api/v1/rooms"

# Prompt for values
read -p "Enter Room Name: " NAME
read -p "Enter Room Number: " ROOM_NUMBER
read -p "Enter your JWT token: " TOKEN

# Send request
curl -s -X POST "$API_URL" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d "{
        \"name\": \"$NAME\",
        \"number\": \"$ROOM_NUMBER\",
        \"cashPrice\": 20000,
	\"creditPrice\": 25000
      }" | jq

