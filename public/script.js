const socket = io();
const compressForm = document.getElementById('compressForm');
const activeJobsList = document.getElementById('activeJobsList');
const historyTableBody = document.getElementById('historyTableBody');
const connectionStatus = document.getElementById('connectionStatus');

const startBtn = document.getElementById('startBtn');
const cancelBtn = document.getElementById('cancelBtn');

const prevPageBtn = document.getElementById('prevPage');
const nextPageBtn = document.getElementById('nextPage');
const pageInfo = document.getElementById('pageInfo');

const batchProgressContainer = document.getElementById('batchProgressContainer');
const batchProgressText = document.getElementById('batchProgressText');
const batchProgressBar = document.getElementById('batchProgressBar');

let currentPage = 1;
const limit = 10;
let isRunning = false;

socket.on('connect', () => {
    connectionStatus.textContent = 'Connected';
    connectionStatus.style.color = '#10b981';
    loadHistory();
});

socket.on('disconnect', () => {
    connectionStatus.textContent = 'Disconnected';
    connectionStatus.style.color = '#ef4444';
});

// System Stats
socket.on('system_stats', (stats) => {
    document.getElementById('cpuVal').textContent = `${stats.cpu}%`;
    const memUsed = (stats.mem.used / 1024 / 1024 / 1024).toFixed(1);
    const memTotal = (stats.mem.total / 1024 / 1024 / 1024).toFixed(1);
    document.getElementById('memVal').textContent = `${memUsed} / ${memTotal} GB`;

    if (stats.gpu && stats.gpu.length > 0) {
        document.getElementById('gpuVal').textContent = `${stats.gpu[0].utilization}%`;
    } else {
        document.getElementById('gpuVal').textContent = 'N/A';
    }
});

function setRunningState(running) {
    isRunning = running;
    startBtn.classList.toggle('hidden', running);
    cancelBtn.classList.toggle('hidden', !running);
    batchProgressContainer.classList.toggle('hidden', !running);
    if (!running) {
        batchProgressBar.style.width = '0%';
        batchProgressText.textContent = '0 / 0';
        startBtn.disabled = false;
    } else {
        startBtn.disabled = true;
    }
}

// Open Folder Buttons
document.getElementById('openSourceBtn').addEventListener('click', () => {
    const path = document.getElementById('roots').value.split(',')[0].trim();
    if (path) openFolder(path);
});

document.getElementById('openDestBtn').addEventListener('click', () => {
    const path = document.getElementById('dest').value.trim();
    if (path) openFolder(path);
});

async function openFolder(path) {
    try {
        const res = await fetch('/api/open-folder', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ path })
        });
        const data = await res.json();
        if (data.error) alert(data.error);
    } catch (err) {
        console.error(err);
    }
}

// Form Submission
compressForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (isRunning) return;

    const roots = document.getElementById('roots').value.split(',').map(s => s.trim()).filter(s => s);
    const dest = document.getElementById('dest').value.trim();
    const mode = document.getElementById('mode').value;
    const concurrency = parseInt(document.getElementById('concurrency').value);

    if (roots.length === 0 || !dest) {
        alert('Please specify source and destination paths.');
        return;
    }

    try {
        const res = await fetch('/api/start', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ roots, dest, mode, concurrency })
        });
        const data = await res.json();
        if (data.error) {
            alert(data.error);
        } else {
            setRunningState(true);
        }
    } catch (err) {
        alert('Failed to start compression: ' + err);
    }
});

// Cancel Button
cancelBtn.addEventListener('click', async () => {
    if (!confirm('Are you sure you want to stop all active jobs?')) return;
    try {
        await fetch('/api/cancel', { method: 'POST' });
    } catch (err) {
        console.error('Failed to cancel', err);
    }
});

// Socket Events
socket.on('log', (msg) => {
    console.log('Server Log:', msg);
});

socket.on('batch_progress', (data) => {
    batchProgressText.textContent = `${data.completed} / ${data.total}`;
    const pct = (data.completed / data.total) * 100;
    batchProgressBar.style.width = `${pct}%`;
});

socket.on('all_complete', () => {
    setRunningState(false);
    loadHistory();
});

socket.on('cancelled', () => {
    setRunningState(false);
    loadHistory();
    alert('Compression batch cancelled.');
});

const activeJobs = new Map();

socket.on('file_start', (data) => {
    const jobEl = document.createElement('div');
    jobEl.className = 'job-card';
    jobEl.id = `job-${data.title}`;
    jobEl.innerHTML = `
        <div class="job-info">
            <strong>${data.title}</strong>
            <span>${data.mode}</span>
        </div>
        <div class="job-status status-processing">Processing...</div>
    `;

    if (activeJobsList.querySelector('.empty-state')) {
        activeJobsList.innerHTML = '';
    }

    activeJobsList.prepend(jobEl);
    activeJobs.set(data.title, jobEl);
});

socket.on('file_complete', (data) => {
    const jobEl = document.getElementById(`job-${data.title}`);
    if (jobEl) {
        jobEl.classList.add('completed');
        jobEl.querySelector('.job-status').textContent = `Done (${data.stats.initialSize} -> ${data.stats.finalSize})`;
        jobEl.querySelector('.job-status').classList.remove('status-processing');
        jobEl.querySelector('.job-status').classList.add('status-completed');

        setTimeout(() => {
            jobEl.remove();
            if (activeJobsList.children.length === 0) {
                activeJobsList.innerHTML = '<div class="empty-state">No active jobs</div>';
            }
            loadHistory();
        }, 5000);
    }
});

socket.on('file_error', (data) => {
    const jobEl = document.getElementById(`job-${data.title}`);
    if (jobEl) {
        jobEl.classList.add('failed');
        jobEl.querySelector('.job-status').textContent = 'Failed';
        jobEl.querySelector('.job-status').classList.remove('status-processing');
        jobEl.querySelector('.job-status').classList.add('status-failed');
    }
    loadHistory();
});

// Pagination
prevPageBtn.addEventListener('click', () => {
    if (currentPage > 1) {
        currentPage--;
        loadHistory();
    }
});

nextPageBtn.addEventListener('click', () => {
    currentPage++;
    loadHistory();
});

async function loadHistory() {
    try {
        const res = await fetch(`/api/history?page=${currentPage}&limit=${limit}`);
        const { data, pagination } = await res.json();

        historyTableBody.innerHTML = data.map(row => `
            <tr>
                <td>${row.id}</td>
                <td>${row.title}</td>
                <td>${row.compressor_type || '-'}</td>
                <td>${formatBytes(row.initial_size)}</td>
                <td>${formatBytes(row.final_size)}</td>
                <td>${formatBytes(row.reduce_size)}</td>
                <td>${row.time_taken || '-'}</td>
                <td><span class="status-badge status-${row.status}">${row.status}</span></td>
            </tr>
        `).join('');

        // Update Pagination Controls
        pageInfo.textContent = `Page ${pagination.page} of ${pagination.pages || 1}`;
        prevPageBtn.disabled = pagination.page <= 1;
        nextPageBtn.disabled = pagination.page >= pagination.pages;

    } catch (err) {
        console.error('Failed to load history', err);
    }
}

function formatBytes(bytes) {
    if (!bytes) return '-';
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}
