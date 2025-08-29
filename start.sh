#!/bin/bash

# Folder Backup Server Startup Script

echo "🚀 Starting Folder Backup Server..."
echo "📁 Upload folder: $(pwd)/backups"
echo "🌐 Server will be available at: http://localhost:8080"
echo "💻 Access from other devices on the network using your computer's IP address"
echo "📱 Press Ctrl+C to stop the server"
echo "-" * 60

# Check if Python 3 is available
if command -v python3 &> /dev/null; then
    python3 main.py
elif command -v python &> /dev/null; then
    python main.py
else
    echo "❌ Error: Python 3 is not installed or not in PATH"
    echo "Please install Python 3 and try again"
    exit 1
fi
