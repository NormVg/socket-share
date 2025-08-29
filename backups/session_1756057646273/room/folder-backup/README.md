# 📁 Folder Backup Web Server

A modern, feature-rich web application for uploading and managing folder backups over a network. Built with Python Flask and a beautiful responsive UI.

## ✨ Features

### 🚀 Core Features
- **Drag & Drop Upload**: Intuitive folder upload with drag-and-drop support
- **Progress Tracking**: Real-time upload progress with detailed file information
- **Session Management**: Organize uploads into sessions with metadata
- **File Integrity**: SHA256 hash verification for uploaded files
- **Network Access**: Accessible from any device on the same network
- **Responsive Design**: Beautiful UI that works on desktop, tablet, and mobile

### 📊 Management Features
- **Storage Monitoring**: Real-time disk space usage information
- **Session Overview**: View all backup sessions with file counts and sizes
- **File Browser**: Detailed view of files within each session
- **Download Options**: Download individual files or entire sessions as ZIP
- **Session Deletion**: Remove old backup sessions to free up space

### 🔧 Technical Features
- **Large File Support**: Handles files up to 16GB
- **Directory Preservation**: Maintains original folder structure
- **Real-time Updates**: WebSocket-based live updates
- **Cross-platform**: Works on Windows, macOS, and Linux
- **Secure**: File validation and secure filename handling

## 🛠️ Installation

### Prerequisites
- Python 3.7 or higher
- pip (Python package installer)

### Quick Start

1. **Clone or download the project**
   ```bash
   git clone <repository-url>
   cd folder-backup
   ```

2. **Install dependencies**
   ```bash
   pip install -r requirements.txt
   ```

3. **Run the server**
   ```bash
   python main.py
   ```

4. **Access the application**
   - Open your browser and go to: `http://localhost:8080`
   - For network access, use your computer's IP address: `http://YOUR_IP:8080`

## 📖 Usage Guide

### Starting the Server

1. Open a terminal/command prompt
2. Navigate to the project directory
3. Run: `python main.py`
4. The server will start and display connection information

### Uploading Folders

#### Method 1: Drag & Drop
1. Open the web interface in your browser
2. Drag a folder from your file explorer directly onto the upload area
3. The folder and all its contents will be uploaded automatically

#### Method 2: Browse Button
1. Click the "Browse Folders" button
2. Select a folder from the file dialog
3. The folder will be uploaded with progress tracking

### Managing Sessions

- **View Sessions**: All backup sessions are displayed in the main interface
- **Session Details**: Click on any session card to view detailed information
- **Download Session**: Click the download icon to download the entire session as a ZIP file
- **Delete Session**: Click the trash icon to remove a session and free up space

### Storage Information

The application displays real-time storage information including:
- Total disk space
- Used space
- Available space
- Usage percentage

## 🌐 Network Access

### Finding Your IP Address

**Windows:**
```cmd
ipconfig
```

**macOS/Linux:**
```bash
ifconfig
# or
ip addr
```

### Accessing from Other Devices

1. Find your computer's IP address (e.g., 192.168.1.100)
2. On other devices on the same network, open a browser
3. Navigate to: `http://192.168.1.100:8080`

### Firewall Configuration

You may need to allow the application through your firewall:

**Windows:**
- Allow Python through Windows Firewall when prompted

**macOS:**
- Go to System Preferences > Security & Privacy > Firewall
- Add Python to the allowed applications

**Linux:**
```bash
sudo ufw allow 8080
```

## 📁 File Structure

```
folder-backup/
├── main.py              # Main Flask application
├── requirements.txt     # Python dependencies
├── README.md           # This file
├── templates/
│   └── index.html      # Main HTML template
├── static/
│   ├── css/
│   │   └── style.css   # Stylesheet
│   └── js/
│       └── app.js      # JavaScript functionality
└── backups/            # Uploaded files (created automatically)
```

## ⚙️ Configuration

### Server Settings

You can modify these settings in `main.py`:

```python
UPLOAD_FOLDER = 'backups'                    # Upload directory
MAX_CONTENT_LENGTH = 16 * 1024 * 1024 * 1024  # Max file size (16GB)
HOST = '0.0.0.0'                            # Listen on all interfaces
PORT = 8080                                 # Server port
```

### Customization

- **Upload Directory**: Change `UPLOAD_FOLDER` to store files elsewhere
- **Port**: Modify `PORT` if 5000 is already in use
- **File Size Limit**: Adjust `MAX_CONTENT_LENGTH` for larger/smaller files
- **UI Colors**: Modify the CSS variables in `static/css/style.css`

## 🔒 Security Considerations

- The server listens on all network interfaces (`0.0.0.0`)
- Only use on trusted networks
- Consider adding authentication for production use
- Files are stored locally on the server machine
- No data is transmitted to external services

## 🐛 Troubleshooting

### Common Issues

**Port Already in Use:**
```bash
# Find process using port 8080
lsof -i :8080
# Kill the process or change PORT in main.py
```

**Permission Denied:**
```bash
# Ensure write permissions to the upload directory
chmod 755 backups/
```

**Network Access Not Working:**
- Check firewall settings
- Verify devices are on the same network
- Try using the computer's IP address instead of localhost

**Large File Uploads Failing:**
- Check available disk space
- Verify file size is within limits
- Ensure stable network connection

### Logs

The application provides console output for debugging:
- Server startup information
- Upload progress
- Error messages
- Connection status

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## 📄 License

This project is open source and available under the MIT License.

## 🙏 Acknowledgments

- Built with Flask and Socket.IO
- UI inspired by modern web design principles
- Icons from Font Awesome
- Fonts from Google Fonts

---

**Happy Backing Up! 🚀**
