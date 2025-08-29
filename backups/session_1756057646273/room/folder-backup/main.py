#!/usr/bin/env python3
"""
Folder Backup Web Server
A comprehensive web application for uploading and managing folder backups over a network.
"""

import os
import json
import hashlib
import shutil
import time
import threading
from datetime import datetime
from pathlib import Path
from typing import Dict, List, Optional, Tuple
import mimetypes

from flask import Flask, request, jsonify, render_template, send_from_directory, abort
from flask_socketio import SocketIO, emit
from werkzeug.utils import secure_filename
import humanize

# Configuration
UPLOAD_FOLDER = 'backups'
MAX_CONTENT_LENGTH = 16 * 1024 * 1024 * 1024  # 16GB max file size
ALLOWED_EXTENSIONS = {'*'}  # Allow all file types
HOST = '0.0.0.0'  # Listen on all interfaces
PORT = 8080

# Ensure upload directory exists
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

app = Flask(__name__)
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['MAX_CONTENT_LENGTH'] = MAX_CONTENT_LENGTH
app.secret_key = os.urandom(24)

socketio = SocketIO(app, cors_allowed_origins="*")

# Global state for tracking uploads
upload_sessions = {}
file_hashes = {}

def allowed_file(filename):
    """Check if file extension is allowed."""
    return True  # Allow all files

def get_file_info(filepath: str) -> Dict:
    """Get comprehensive file information."""
    stat = os.stat(filepath)
    return {
        'name': os.path.basename(filepath),
        'size': stat.st_size,
        'size_human': humanize.naturalsize(stat.st_size),
        'modified': datetime.fromtimestamp(stat.st_mtime).isoformat(),
        'type': 'directory' if os.path.isdir(filepath) else 'file',
        'mime_type': mimetypes.guess_type(filepath)[0] or 'application/octet-stream'
    }

def calculate_file_hash(filepath: str) -> str:
    """Calculate SHA256 hash of a file."""
    hash_sha256 = hashlib.sha256()
    with open(filepath, "rb") as f:
        for chunk in iter(lambda: f.read(4096), b""):
            hash_sha256.update(chunk)
    return hash_sha256.hexdigest()

def scan_directory(directory: str) -> List[Dict]:
    """Recursively scan directory and return file list."""
    files = []
    try:
        for root, dirs, filenames in os.walk(directory):
            # Add directories
            for dirname in dirs:
                dirpath = os.path.join(root, dirname)
                files.append(get_file_info(dirpath))
            
            # Add files
            for filename in filenames:
                filepath = os.path.join(root, filename)
                files.append(get_file_info(filepath))
    except Exception as e:
        print(f"Error scanning directory: {e}")
    
    return files

@app.route('/')
def index():
    """Main application page."""
    return render_template('index.html')

@app.route('/api/upload', methods=['POST'])
def upload_file():
    """Handle file uploads."""
    try:
        if 'file' not in request.files:
            return jsonify({'error': 'No file part'}), 400
        
        file = request.files['file']
        if file.filename == '':
            return jsonify({'error': 'No selected file'}), 400
        
        if file and allowed_file(file.filename):
            filename = secure_filename(file.filename)
            
            # Create session directory if provided
            session_id = request.form.get('session_id', 'default')
            session_dir = os.path.join(app.config['UPLOAD_FOLDER'], session_id)
            os.makedirs(session_dir, exist_ok=True)
            
            filepath = os.path.join(session_dir, filename)
            
            # Save file
            file.save(filepath)
            
            # Calculate hash
            file_hash = calculate_file_hash(filepath)
            file_hashes[filepath] = file_hash
            
            # Get file info
            file_info = get_file_info(filepath)
            file_info['hash'] = file_hash
            
            return jsonify({
                'success': True,
                'file': file_info,
                'message': f'File {filename} uploaded successfully'
            })
        
        return jsonify({'error': 'File type not allowed'}), 400
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/upload-folder', methods=['POST'])
def upload_folder():
    """Handle folder uploads."""
    try:
        files = request.files.getlist('files')
        session_id = request.form.get('session_id', f'session_{int(time.time())}')
        
        if not files:
            return jsonify({'error': 'No files provided'}), 400
        
        session_dir = os.path.join(app.config['UPLOAD_FOLDER'], session_id)
        os.makedirs(session_dir, exist_ok=True)
        
        uploaded_files = []
        total_size = 0
        
        for file in files:
            if file.filename:
                # Preserve directory structure
                filepath = os.path.join(session_dir, file.filename)
                os.makedirs(os.path.dirname(filepath), exist_ok=True)
                
                file.save(filepath)
                
                # Calculate hash
                file_hash = calculate_file_hash(filepath)
                file_hashes[filepath] = file_hash
                
                # Get file info
                file_info = get_file_info(filepath)
                file_info['hash'] = file_hash
                uploaded_files.append(file_info)
                total_size += file_info['size']
        
        upload_sessions[session_id] = {
            'files': uploaded_files,
            'total_size': total_size,
            'created': datetime.now().isoformat(),
            'status': 'completed'
        }
        
        return jsonify({
            'success': True,
            'session_id': session_id,
            'files': uploaded_files,
            'total_size': total_size,
            'total_size_human': humanize.naturalsize(total_size),
            'message': f'Folder uploaded successfully with {len(uploaded_files)} files'
        })
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/sessions')
def list_sessions():
    """List all upload sessions."""
    sessions = []
    for session_id in os.listdir(app.config['UPLOAD_FOLDER']):
        session_path = os.path.join(app.config['UPLOAD_FOLDER'], session_id)
        if os.path.isdir(session_path):
            files = scan_directory(session_path)
            total_size = sum(f['size'] for f in files if f['type'] == 'file')
            
            sessions.append({
                'id': session_id,
                'name': session_id,
                'file_count': len([f for f in files if f['type'] == 'file']),
                'total_size': total_size,
                'total_size_human': humanize.naturalsize(total_size),
                'created': datetime.fromtimestamp(os.path.getctime(session_path)).isoformat(),
                'modified': datetime.fromtimestamp(os.path.getmtime(session_path)).isoformat()
            })
    
    return jsonify(sessions)

@app.route('/api/sessions/<session_id>')
def get_session(session_id):
    """Get detailed information about a session."""
    session_path = os.path.join(app.config['UPLOAD_FOLDER'], session_id)
    
    if not os.path.exists(session_path):
        return jsonify({'error': 'Session not found'}), 404
    
    files = scan_directory(session_path)
    total_size = sum(f['size'] for f in files if f['type'] == 'file')
    
    return jsonify({
        'id': session_id,
        'name': session_id,
        'files': files,
        'file_count': len([f for f in files if f['type'] == 'file']),
        'total_size': total_size,
        'total_size_human': humanize.naturalsize(total_size),
        'created': datetime.fromtimestamp(os.path.getctime(session_path)).isoformat(),
        'modified': datetime.fromtimestamp(os.path.getmtime(session_path)).isoformat()
    })

@app.route('/api/sessions/<session_id>/download/<path:filename>')
def download_file(session_id, filename):
    """Download a specific file from a session."""
    session_path = os.path.join(app.config['UPLOAD_FOLDER'], session_id)
    file_path = os.path.join(session_path, filename)
    
    if not os.path.exists(file_path):
        abort(404)
    
    return send_from_directory(session_path, filename, as_attachment=True)

@app.route('/api/sessions/<session_id>/download-all')
def download_session(session_id):
    """Download entire session as ZIP."""
    session_path = os.path.join(app.config['UPLOAD_FOLDER'], session_id)
    
    if not os.path.exists(session_path):
        return jsonify({'error': 'Session not found'}), 404
    
    # Create ZIP file
    import zipfile
    zip_path = f"{session_path}.zip"
    
    with zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED) as zipf:
        for root, dirs, files in os.walk(session_path):
            for file in files:
                file_path = os.path.join(root, file)
                arcname = os.path.relpath(file_path, session_path)
                zipf.write(file_path, arcname)
    
    return send_from_directory(
        app.config['UPLOAD_FOLDER'], 
        f"{session_id}.zip", 
        as_attachment=True
    )

@app.route('/api/sessions/<session_id>', methods=['DELETE'])
def delete_session(session_id):
    """Delete a session and all its files."""
    session_path = os.path.join(app.config['UPLOAD_FOLDER'], session_id)
    
    if not os.path.exists(session_path):
        return jsonify({'error': 'Session not found'}), 404
    
    try:
        shutil.rmtree(session_path)
        # Also remove ZIP if exists
        zip_path = f"{session_path}.zip"
        if os.path.exists(zip_path):
            os.remove(zip_path)
        
        return jsonify({'success': True, 'message': 'Session deleted successfully'})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/storage')
def get_storage_info():
    """Get storage information."""
    total, used, free = shutil.disk_usage(app.config['UPLOAD_FOLDER'])
    
    return jsonify({
        'total': total,
        'total_human': humanize.naturalsize(total),
        'used': used,
        'used_human': humanize.naturalsize(used),
        'free': free,
        'free_human': humanize.naturalsize(free),
        'usage_percent': round((used / total) * 100, 2)
    })

@socketio.on('connect')
def handle_connect():
    """Handle client connection."""
    emit('connected', {'data': 'Connected to server'})

@socketio.on('upload_progress')
def handle_upload_progress(data):
    """Handle upload progress updates."""
    emit('progress_update', data, broadcast=True)

if __name__ == '__main__':
    print(f"🚀 Starting Folder Backup Server...")
    print(f"📁 Upload folder: {os.path.abspath(UPLOAD_FOLDER)}")
    print(f"🌐 Server will be available at: http://{HOST}:{PORT}")
    print(f"💻 Access from other devices on the network using your computer's IP address")
    print(f"📱 Press Ctrl+C to stop the server")
    print("-" * 60)
    
    socketio.run(app, host=HOST, port=PORT, debug=True)
