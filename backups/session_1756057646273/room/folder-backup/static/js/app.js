// Folder Backup Web Application
class FolderBackupApp {
    constructor() {
        this.socket = null;
        this.currentUpload = null;
        this.uploadQueue = [];
        this.isUploading = false;
        
        this.initializeSocket();
        this.initializeEventListeners();
        this.loadStorageInfo();
        this.loadSessions();
    }

    // Initialize Socket.IO connection
    initializeSocket() {
        this.socket = io();
        
        this.socket.on('connect', () => {
            this.updateStatus('Connected', true);
        });
        
        this.socket.on('disconnect', () => {
            this.updateStatus('Disconnected', false);
        });
        
        this.socket.on('progress_update', (data) => {
            this.updateProgress(data);
        });
    }

    // Initialize event listeners
    initializeEventListeners() {
        // Upload area events
        const uploadArea = document.getElementById('uploadArea');
        const fileInput = document.getElementById('fileInput');
        const browseBtn = document.getElementById('browseBtn');

        uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadArea.classList.add('dragover');
        });

        uploadArea.addEventListener('dragleave', (e) => {
            e.preventDefault();
            uploadArea.classList.remove('dragover');
        });

        uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadArea.classList.remove('dragover');
            this.handleFileDrop(e.dataTransfer.items);
        });

        uploadArea.addEventListener('click', () => {
            fileInput.click();
        });

        browseBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            fileInput.click();
        });

        fileInput.addEventListener('change', (e) => {
            this.handleFileSelect(e.target.files);
        });

        // Progress section events
        document.getElementById('closeProgress').addEventListener('click', () => {
            this.hideProgress();
        });

        // Sessions events
        document.getElementById('refreshSessions').addEventListener('click', () => {
            this.loadSessions();
        });

        // Modal events
        document.getElementById('closeModal').addEventListener('click', () => {
            this.closeModal();
        });

        document.getElementById('sessionModal').addEventListener('click', (e) => {
            if (e.target.id === 'sessionModal') {
                this.closeModal();
            }
        });
    }

    // Handle file drop from drag and drop
    async handleFileDrop(items) {
        const files = [];
        
        for (let item of items) {
            if (item.kind === 'file') {
                const entry = item.webkitGetAsEntry();
                if (entry) {
                    await this.traverseFileTree(entry, files);
                }
            }
        }
        
        if (files.length > 0) {
            this.uploadFiles(files);
        }
    }

    // Handle file selection from file input
    handleFileSelect(fileList) {
        const files = Array.from(fileList);
        if (files.length > 0) {
            this.uploadFiles(files);
        }
    }

    // Traverse file tree for drag and drop
    async traverseFileTree(item, files, path = '') {
        if (item.isFile) {
            const file = await new Promise((resolve) => {
                item.file(resolve);
            });
            
            // Create a new File object with the correct path
            const fileWithPath = new File([file], path + file.name, {
                type: file.type,
                lastModified: file.lastModified
            });
            
            files.push(fileWithPath);
        } else if (item.isDirectory) {
            const dirReader = item.createReader();
            const entries = await new Promise((resolve) => {
                dirReader.readEntries(resolve);
            });
            
            for (let entry of entries) {
                await this.traverseFileTree(entry, files, path + item.name + '/');
            }
        }
    }

    // Upload files
    async uploadFiles(files) {
        if (files.length === 0) return;

        this.showProgress();
        this.isUploading = true;
        
        const sessionId = `session_${Date.now()}`;
        const totalFiles = files.length;
        let uploadedFiles = 0;
        let totalSize = 0;

        // Calculate total size
        for (let file of files) {
            totalSize += file.size;
        }

        this.updateProgress({
            current: 0,
            total: totalFiles,
            percentage: 0,
            uploadedSize: 0,
            totalSize: totalSize
        });

        try {
            for (let i = 0; i < files.length; i++) {
                const file = files[i];
                
                if (!this.isUploading) break; // Check if upload was cancelled

                const formData = new FormData();
                formData.append('files', file);
                formData.append('session_id', sessionId);

                try {
                    const response = await fetch('/api/upload-folder', {
                        method: 'POST',
                        body: formData
                    });

                    if (response.ok) {
                        uploadedFiles++;
                        const uploadedSize = files.slice(0, i + 1).reduce((sum, f) => sum + f.size, 0);
                        
                        this.updateProgress({
                            current: uploadedFiles,
                            total: totalFiles,
                            percentage: Math.round((uploadedFiles / totalFiles) * 100),
                            uploadedSize: uploadedSize,
                            totalSize: totalSize,
                            currentFile: file.name
                        });

                        this.addUploadItem(file.name, file.size);
                    } else {
                        throw new Error(`Failed to upload ${file.name}`);
                    }
                } catch (error) {
                    console.error('Upload error:', error);
                    this.showToast(`Failed to upload ${file.name}`, 'error');
                }
            }

            if (uploadedFiles === totalFiles) {
                this.showToast(`Successfully uploaded ${uploadedFiles} files`, 'success');
                this.loadSessions(); // Refresh sessions list
            }

        } catch (error) {
            console.error('Upload failed:', error);
            this.showToast('Upload failed', 'error');
        } finally {
            this.isUploading = false;
        }
    }

    // Show progress section
    showProgress() {
        document.getElementById('progressSection').style.display = 'block';
        document.getElementById('uploadArea').style.display = 'none';
    }

    // Hide progress section
    hideProgress() {
        document.getElementById('progressSection').style.display = 'none';
        document.getElementById('uploadArea').style.display = 'block';
        this.resetProgress();
    }

    // Reset progress
    resetProgress() {
        document.getElementById('progressFill').style.width = '0%';
        document.getElementById('progressText').textContent = '0%';
        document.getElementById('progressDetails').textContent = '0 files uploaded';
        document.getElementById('uploadList').innerHTML = '';
    }

    // Update progress
    updateProgress(data) {
        const progressFill = document.getElementById('progressFill');
        const progressText = document.getElementById('progressText');
        const progressDetails = document.getElementById('progressDetails');

        progressFill.style.width = `${data.percentage}%`;
        progressText.textContent = `${data.percentage}%`;
        
        const uploadedSize = this.formatBytes(data.uploadedSize);
        const totalSize = this.formatBytes(data.totalSize);
        progressDetails.textContent = `${data.current}/${data.total} files (${uploadedSize}/${totalSize})`;
    }

    // Add upload item to list
    addUploadItem(filename, size) {
        const uploadList = document.getElementById('uploadList');
        const item = document.createElement('div');
        item.className = 'upload-item';
        item.innerHTML = `
            <span class="upload-item-name">${filename}</span>
            <span class="upload-item-size">${this.formatBytes(size)}</span>
        `;
        uploadList.appendChild(item);
    }

    // Load storage information
    async loadStorageInfo() {
        try {
            const response = await fetch('/api/storage');
            const data = await response.json();
            
            document.getElementById('totalSpace').textContent = data.total_human;
            document.getElementById('usedSpace').textContent = data.used_human;
            document.getElementById('freeSpace').textContent = data.free_human;
            document.getElementById('usageText').textContent = `${data.usage_percent}%`;
            document.getElementById('usageFill').style.width = `${data.usage_percent}%`;
        } catch (error) {
            console.error('Failed to load storage info:', error);
        }
    }

    // Load sessions
    async loadSessions() {
        const sessionsGrid = document.getElementById('sessionsGrid');
        const loadingSpinner = document.getElementById('sessionsLoading');
        
        loadingSpinner.style.display = 'flex';
        sessionsGrid.innerHTML = '';

        try {
            const response = await fetch('/api/sessions');
            const sessions = await response.json();
            
            loadingSpinner.style.display = 'none';
            
            if (sessions.length === 0) {
                sessionsGrid.innerHTML = `
                    <div class="empty-state">
                        <i class="fas fa-folder-open"></i>
                        <p>No backup sessions found</p>
                    </div>
                `;
                return;
            }

            sessions.forEach(session => {
                const sessionCard = this.createSessionCard(session);
                sessionsGrid.appendChild(sessionCard);
            });

        } catch (error) {
            console.error('Failed to load sessions:', error);
            loadingSpinner.style.display = 'none';
            sessionsGrid.innerHTML = `
                <div class="error-state">
                    <i class="fas fa-exclamation-triangle"></i>
                    <p>Failed to load sessions</p>
                </div>
            `;
        }
    }

    // Create session card
    createSessionCard(session) {
        const card = document.createElement('div');
        card.className = 'session-card';
        card.innerHTML = `
            <div class="session-header">
                <div>
                    <div class="session-name">${session.name}</div>
                    <div class="session-date">${new Date(session.created).toLocaleDateString()}</div>
                </div>
                <div class="session-actions">
                    <button class="action-btn download" title="Download all files" onclick="app.downloadSession('${session.id}')">
                        <i class="fas fa-download"></i>
                    </button>
                    <button class="action-btn delete" title="Delete session" onclick="app.deleteSession('${session.id}')">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
            <div class="session-stats">
                <div class="stat-item">
                    <div class="stat-value">${session.file_count}</div>
                    <div class="stat-label">Files</div>
                </div>
                <div class="stat-item">
                    <div class="stat-value">${session.total_size_human}</div>
                    <div class="stat-label">Size</div>
                </div>
            </div>
        `;
        
        card.addEventListener('click', (e) => {
            if (!e.target.closest('.action-btn')) {
                this.openSessionModal(session.id);
            }
        });
        
        return card;
    }

    // Open session modal
    async openSessionModal(sessionId) {
        try {
            const response = await fetch(`/api/sessions/${sessionId}`);
            const session = await response.json();
            
            document.getElementById('modalTitle').textContent = `Session: ${session.name}`;
            
            const modalBody = document.getElementById('modalBody');
            modalBody.innerHTML = `
                <div class="session-details">
                    <div class="detail-row">
                        <span class="label">Created:</span>
                        <span class="value">${new Date(session.created).toLocaleString()}</span>
                    </div>
                    <div class="detail-row">
                        <span class="label">Modified:</span>
                        <span class="value">${new Date(session.modified).toLocaleString()}</span>
                    </div>
                    <div class="detail-row">
                        <span class="label">Files:</span>
                        <span class="value">${session.file_count}</span>
                    </div>
                    <div class="detail-row">
                        <span class="label">Total Size:</span>
                        <span class="value">${session.total_size_human}</span>
                    </div>
                </div>
                <div class="files-list">
                    <h4>Files in this session:</h4>
                    <div class="files-container">
                        ${session.files.map(file => `
                            <div class="file-item">
                                <i class="fas ${file.type === 'directory' ? 'fa-folder' : 'fa-file'}"></i>
                                <span class="file-name">${file.name}</span>
                                <span class="file-size">${file.size_human}</span>
                            </div>
                        `).join('')}
                    </div>
                </div>
            `;
            
            document.getElementById('sessionModal').classList.add('show');
            
        } catch (error) {
            console.error('Failed to load session details:', error);
            this.showToast('Failed to load session details', 'error');
        }
    }

    // Close modal
    closeModal() {
        document.getElementById('sessionModal').classList.remove('show');
    }

    // Download session
    async downloadSession(sessionId) {
        try {
            window.open(`/api/sessions/${sessionId}/download-all`, '_blank');
            this.showToast('Download started', 'success');
        } catch (error) {
            console.error('Download failed:', error);
            this.showToast('Download failed', 'error');
        }
    }

    // Delete session
    async deleteSession(sessionId) {
        if (!confirm('Are you sure you want to delete this session? This action cannot be undone.')) {
            return;
        }

        try {
            const response = await fetch(`/api/sessions/${sessionId}`, {
                method: 'DELETE'
            });

            if (response.ok) {
                this.showToast('Session deleted successfully', 'success');
                this.loadSessions();
            } else {
                throw new Error('Failed to delete session');
            }
        } catch (error) {
            console.error('Delete failed:', error);
            this.showToast('Failed to delete session', 'error');
        }
    }

    // Update connection status
    updateStatus(text, isOnline) {
        const statusIndicator = document.getElementById('statusIndicator');
        const statusText = document.getElementById('statusText');
        
        statusText.textContent = text;
        
        if (isOnline) {
            statusIndicator.classList.remove('offline');
        } else {
            statusIndicator.classList.add('offline');
        }
    }

    // Show toast notification
    showToast(message, type = 'success') {
        const toast = document.getElementById('toast');
        const toastIcon = document.getElementById('toastIcon');
        const toastMessage = document.getElementById('toastMessage');
        
        // Set icon based on type
        const icons = {
            success: 'fas fa-check-circle',
            error: 'fas fa-exclamation-circle',
            warning: 'fas fa-exclamation-triangle'
        };
        
        toastIcon.className = icons[type] || icons.success;
        toastMessage.textContent = message;
        
        // Set toast type
        toast.className = `toast ${type}`;
        
        // Show toast
        setTimeout(() => {
            toast.classList.add('show');
        }, 100);
        
        // Hide toast after 3 seconds
        setTimeout(() => {
            toast.classList.remove('show');
        }, 3000);
    }

    // Format bytes to human readable format
    formatBytes(bytes, decimals = 2) {
        if (bytes === 0) return '0 Bytes';
        
        const k = 1024;
        const dm = decimals < 0 ? 0 : decimals;
        const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB'];
        
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        
        return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
    }
}

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.app = new FolderBackupApp();
});

// Add some additional CSS for the new elements
const additionalStyles = `
    .empty-state, .error-state {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 15px;
        padding: 40px;
        color: #666;
        text-align: center;
    }
    
    .empty-state i, .error-state i {
        font-size: 3rem;
        color: #667eea;
    }
    
    .error-state i {
        color: #ef4444;
    }
    
    .session-details {
        margin-bottom: 30px;
    }
    
    .detail-row {
        display: flex;
        justify-content: space-between;
        padding: 10px 0;
        border-bottom: 1px solid #e2e8f0;
    }
    
    .detail-row:last-child {
        border-bottom: none;
    }
    
    .detail-row .label {
        font-weight: 500;
        color: #333;
    }
    
    .detail-row .value {
        color: #666;
        font-weight: 600;
    }
    
    .files-list h4 {
        margin-bottom: 15px;
        color: #333;
        font-weight: 600;
    }
    
    .files-container {
        max-height: 300px;
        overflow-y: auto;
    }
    
    .file-item {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 8px 12px;
        background: #f8fafc;
        border-radius: 8px;
        margin-bottom: 5px;
        border: 1px solid #e2e8f0;
    }
    
    .file-item i {
        color: #667eea;
        width: 16px;
    }
    
    .file-name {
        flex: 1;
        font-weight: 500;
        color: #333;
    }
    
    .file-size {
        color: #666;
        font-size: 0.9rem;
    }
`;

// Inject additional styles
const styleSheet = document.createElement('style');
styleSheet.textContent = additionalStyles;
document.head.appendChild(styleSheet);
