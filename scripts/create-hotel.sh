#!/bin/bash

API_URL="http://localhost:3000/api/v1/hotels/"

curl -s -X POST "$API_URL" \
  -H "Content-Type: application/json" \
  -d '{
          "hotel": {
              "name": "demo hotel & suites",
              "email": "test@demo.com",
              "address": "demo street, denomi Akwalu, Nigan.",
              "isActive": true,
              "phone": "08100345677",
	      "subdomain": "demo-hotel",
	      "endDate": "2026-10-27"
           },
           "admin": {
               "password": "12345aA@",
               "userName": "demo",
               "firstName": "Demo",
               "lastName": "Test",
               "role": "superAdmin",
               "portfolio": "Software Engineer",
               "email": "test@demo.com",
	       "gender": "male",
	       "phone": "08102143286"
            }
      }'
