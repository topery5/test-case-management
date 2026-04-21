#!/bin/bash
# TCManager Setup Script
# Run this to set up the database and start the application

set -e

echo "🚀 TCManager Setup"
echo "=================="

# Check Node
if ! command -v node &> /dev/null; then
  echo "❌ Node.js not found. Please install Node.js 20+ from https://nodejs.org"
  exit 1
fi
echo "✅ Node.js: $(node -v)"

# Check PostgreSQL
if ! command -v psql &> /dev/null; then
  echo ""
  echo "⚠️  PostgreSQL not found."
  echo ""
  echo "Install options:"
  echo "  Option 1 (Homebrew):  brew install postgresql@15 && brew services start postgresql@15"
  echo "  Option 2 (Postgres.app): https://postgresapp.com"
  echo "  Option 3 (Docker):    docker run -d -p 5432:5432 -e POSTGRES_PASSWORD=tcm_secret -e POSTGRES_USER=tcm_user -e POSTGRES_DB=testcasedb postgres:15"
  echo ""
  echo "After installing PostgreSQL, run this script again."
  exit 1
fi
echo "✅ PostgreSQL: $(psql --version)"

# Create .env if missing
if [ ! -f .env ]; then
  cp .env.example .env
  echo "✅ Created .env from .env.example"
fi

# Create database
echo ""
echo "📦 Setting up database..."
createdb testcasedb 2>/dev/null && echo "✅ Database created: testcasedb" || echo "ℹ️  Database already exists"

# Run migrations
echo "📊 Running migrations..."
cd packages/server
npx knex migrate:latest
echo "✅ Migrations complete"

# Run seeds
echo "🌱 Seeding demo data..."
npx knex seed:run
echo "✅ Seed complete"

cd ../..

echo ""
echo "🎉 Setup complete!"
echo ""
echo "To start the application:"
echo "  Terminal 1: cd packages/server && npm run dev"
echo "  Terminal 2: cd packages/client && npm run dev"
echo ""
echo "Open: http://localhost:3000"
echo ""
echo "Demo accounts:"
echo "  admin@tcm.dev   | Admin@123 (Super Admin)"
echo "  manager@tcm.dev | Admin@123 (Manager)"
echo "  tester@tcm.dev  | Admin@123 (Tester)"
