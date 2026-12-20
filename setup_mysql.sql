-- Create database if not exists
CREATE DATABASE IF NOT EXISTS william_v2_db;

-- Create user if not exists
CREATE USER IF NOT EXISTS "william_v2"@"localhost" IDENTIFIED BY "12345aA@";

-- Grant priviledges
GRANT ALL ON william_v2_db.* TO "william_v2"@"localhost";


-- Create and grant priviledge on prisma shadow db.
CREATE DATABASE IF NOT EXISTS william_v2_shadow_db;
GRANT ALL ON william_v2_shadow_db.* TO "william_v2"@"localhost";
