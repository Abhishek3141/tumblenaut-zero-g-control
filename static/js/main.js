document.addEventListener('DOMContentLoaded', () => {
    fetchPorts();
});

let debounceTimer;
let experimentTimer;
let startTime;

// ... existing fetchPorts ...


async function fetchPorts() {
    try {
        const response = await fetch('/api/ports');
        const data = await response.json();
        const select = document.getElementById('port-select');
        const status = document.getElementById('status-indicator');

        select.innerHTML = '<option value="" disabled selected>Select Serial Port...</option>';
        data.ports.forEach(port => {
            const option = document.createElement('option');
            option.value = port;
            option.text = port;
            select.appendChild(option);
        });

        if (data.connected) {
            status.className = 'status-connected';
            document.getElementById('connect-btn').innerText = 'Disconnect';
        }
    } catch (e) {
        console.error("Error fetching ports:", e);
    }
}

async function connectSerial() {
    const select = document.getElementById('port-select');
    const port = select.value;

    if (!port) return;

    const response = await fetch('/api/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ port: port })
    });

    const data = await response.json();
    const status = document.getElementById('status-indicator');

    if (data.success) {
        status.className = 'status-connected';
        document.getElementById('connect-btn').innerText = 'Connected';
    } else {
        alert('Connection Failed');
        status.className = 'status-disconnected';
    }
}

function toggleMotor(id) {
    const btn = document.getElementById(`toggle-btn-${id}`);
    const slider = document.getElementById(`slider-${id}`);
    const sendBtn = document.getElementById(`send-btn-${id}`);

    // Check current state based on class
    const isOn = btn.classList.contains('btn-on');

    if (!isOn) {
        // Toggling ON
        btn.classList.remove('btn-off');
        btn.classList.add('btn-on');
        btn.innerText = "ON";
        slider.disabled = false;
        sendBtn.disabled = false;
        // Don't auto-send on toggle ON, let user decide
        logSerial(`Motor ${id} ENABLED (Waiting for SEND)`);
    } else {
        // Toggling OFF
        btn.classList.remove('btn-on');
        btn.classList.add('btn-off');
        btn.innerText = "OFF";

        // Reset slider to 0
        slider.value = 0;
        document.getElementById(`val-${id}`).innerText = "0";

        slider.disabled = true;
        sendBtn.disabled = true;
        sendMotorCommand(id, 0); // Force 0 when off immediately
        logSerial(`Motor ${id} DISABLED (Reset to 0)`);
    }
}

// ... existing updateMotor ...

// Experiment Functions
async function startExperiment() {
    console.log("Start Experiment Clicked");
    try {
        const res = await fetch('/api/experiment/start', { method: 'POST' });
        const data = await res.json();
        console.log("Start Response:", data);

        if (data.success) {
            document.getElementById('start-exp-btn').disabled = true;
            document.getElementById('stop-exp-btn').disabled = false;
            document.getElementById('export-btn').classList.add('disabled');

            startTime = Date.now();
            experimentTimer = setInterval(updateTimer, 100);
            logSerial("Experiment STARTED");
        }
    } catch (e) { console.error("Start Exp Error:", e); }
}

async function stopExperiment() {
    try {
        const res = await fetch('/api/experiment/stop', { method: 'POST' });
        const data = await res.json();
        if (data.success) {
            clearInterval(experimentTimer);
            document.getElementById('start-exp-btn').disabled = false;
            document.getElementById('stop-exp-btn').disabled = true;
            document.getElementById('export-btn').classList.remove('disabled');
            logSerial(`Experiment STOPPED (${data.count} records)`);
        }
    } catch (e) { console.error(e); }
}

function updateTimer() {
    const elapsed = Date.now() - startTime;
    const seconds = Math.floor(elapsed / 1000);
    const ms = Math.floor((elapsed % 1000) / 10);
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    document.getElementById('timer-display').innerText =
        `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}


function updateMotor(id) {
    const slider = document.getElementById(`slider-${id}`);
    const valDisplay = document.getElementById(`val-${id}`);
    valDisplay.innerText = slider.value;
    // No networking here anymore
}

function commitMotor(id) {
    const slider = document.getElementById(`slider-${id}`);
    const value = parseInt(slider.value);
    sendMotorCommand(id, value);
}

async function sendMotorCommand(id, power) {
    const command = `${id} ${power}`;
    logSerial(`Sending: ${command}`);

    try {
        await fetch('/api/motor', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: id, power: power })
        });
    } catch (e) {
        logSerial(`Error: ${e}`);
        console.error("Error sending motor command:", e);
    }
}

function toggleMonitor() {
    const log = document.getElementById('serial-log');
    const btn = document.getElementById('toggle-monitor-btn');
    if (log.classList.contains('hidden')) {
        log.classList.remove('hidden');
        btn.innerText = "Hide Serial Log";
    } else {
        log.classList.add('hidden');
        btn.innerText = "Show Serial Log";
    }
}

function logSerial(msg) {
    const log = document.getElementById('serial-log');
    const entry = document.createElement('div');
    entry.className = 'log-entry';
    const time = new Date().toLocaleTimeString();
    entry.innerHTML = `<span class="log-time">[${time}]</span> ${msg}`;
    log.insertBefore(entry, log.firstChild);

    // Limit log size
    if (log.children.length > 50) {
        log.removeChild(log.lastChild);
    }
}
