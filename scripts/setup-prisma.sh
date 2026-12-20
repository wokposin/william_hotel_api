#!/bin/bash
# Setup Prisma for Node.js project

echo "Installing Prisma client..."
npm install @prisma/client

echo "Installing Prisma CLI..."
npm install prisma --save-dev

echo "Generating Prisma client..."
npx prisma generate

echo "Prisma setup completed."

