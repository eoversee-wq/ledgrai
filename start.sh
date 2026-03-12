#!/bin/bash
# ============================================================
# LedgrAI — ONE COMMAND DEPLOY
# Run this once. Everything deploys automatically.
# ============================================================

echo "🚀 LedgrAI Deployment Script"
echo "================================"

# Check node is installed
if ! command -v node &> /dev/null; then
  echo "❌ Node.js not found. Install from nodejs.org first."
  exit 1
fi

# Check npm
if ! command -v npm &> /dev/null; then
  echo "❌ npm not found. Install from nodejs.org first."
  exit 1
fi

# Install dependencies
echo "📦 Installing dependencies..."
npm install --production

# Create data directory
mkdir -p data

# Check .env exists
if [ ! -f .env ]; then
  echo ""
  echo "⚠️  No .env file found!"
  echo "   Copy .env.example to .env and fill in your keys:"
  echo "   cp .env.example .env"
  echo "   Then run this script again."
  exit 1
fi

# Check critical env vars
source .env
if [ -z "$ANTHROPIC_API_KEY" ] || [ "$ANTHROPIC_API_KEY" = "sk-ant-XXXXXXXXXXXXXXXXXXXXXXXXXXXX" ]; then
  echo "❌ ANTHROPIC_API_KEY not set in .env"
  exit 1
fi
if [ -z "$SMTP_USER" ] || [ "$SMTP_USER" = "your@gmail.com" ]; then
  echo "❌ SMTP_USER not set in .env"
  exit 1
fi
if [ -z "$OWNER_EMAIL" ] || [ "$OWNER_EMAIL" = "your@email.com" ]; then
  echo "❌ OWNER_EMAIL not set in .env"
  exit 1
fi

echo ""
echo "✅ All checks passed!"
echo ""
echo "Starting LedgrAI..."
echo ""

# Start the server
node src/server.js
