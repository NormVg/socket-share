@echo off
echo 🚀 Starting Folder Backup Server...
echo 📁 Upload folder: %cd%\backups
echo 🌐 Server will be available at: http://localhost:8080
echo 💻 Access from other devices on the network using your computer's IP address
echo 📱 Press Ctrl+C to stop the server
echo ------------------------------------------------------------

REM Check if Python 3 is available
python --version >nul 2>&1
if %errorlevel% == 0 (
    python main.py
) else (
    python3 --version >nul 2>&1
    if %errorlevel% == 0 (
        python3 main.py
    ) else (
        echo ❌ Error: Python 3 is not installed or not in PATH
        echo Please install Python 3 and try again
        pause
        exit /b 1
    )
)
