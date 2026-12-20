#!/bin/bash

API_URL="http://localhost:3001/api/v2/auth/login"

curl -s -X POST "$API_URL" \
  -H "Content-Type: application/json" \
  -d '{
  	  "identifier": "it@williamscourthotel.com",
  	  "password": "445178aA@",
	  "subdomain": "app"
       }'
