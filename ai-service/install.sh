#!/bin/sh
# DentalAI AI Service - Unix install (uses pre-built wheels for consistency)
echo "Installing AI service dependencies..."
python3 -m pip install --upgrade pip
python3 -m pip install --only-binary :all: -r requirements.txt
if [ $? -ne 0 ]; then
  echo ""
  echo "ERROR: Install failed."
  exit 1
fi
echo "Done."
