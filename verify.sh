#!/usr/bin/env bash
set -e

echo "=== Places at Raya Backend Verification Script ==="

echo "1. Running TypeScript Type Check..."
npm run typecheck

echo "2. Building application..."
npm run build

echo "3. Running Jest Unit & Integration Tests..."
npm test

echo "=== Verification Completed Successfully! ==="
