// scripts/build-prisma-schema.js
const fs = require('fs');
const path = require('path');

const modelsDir = path.join(__dirname, '../prisma/models');
const schemaPath = path.join(__dirname, '../prisma/schema.prisma');

const header = `
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider              = "mysql"
  url                   = env("DATABASE_URL")
  shadowDatabaseUrl     = env("SHADOW_DATABASE_URL")
}
`;

const modelFiles = fs.readdirSync(modelsDir)
  .filter(f => f.endsWith('.prisma'))
  .map(f => fs.readFileSync(path.join(modelsDir, f), 'utf-8'))
  .join('\n\n');

fs.writeFileSync(schemaPath, header + '\n\n' + modelFiles);
console.log('schema.prisma generated!');
