from flask import Flask, render_template, request, jsonify
from serial_manager import SerialManager
import time

app = Flask(__name__)
serial_mgr = SerialManager()

# Experiment Logging
is_recording = False
experiment_start_time = 0
experiment_data = []

# Motor Configuration
MOTORS = [
    {"id": 1, "name": "Flywheel X", "type": "Motor"},
    {"id": 2, "name": "Flywheel Z", "type": "Motor"},
    {"id": 3, "name": "Thruster", "type": "Motor"}
]

@app.route('/')
def index():
    return render_template('index.html', motors=MOTORS)

@app.route('/api/ports', methods=['GET'])
def get_ports():
    ports = serial_mgr.get_available_ports()
    return jsonify({"ports": ports, "connected": serial_mgr.is_connected})

@app.route('/api/connect', methods=['POST'])
def connect():
    data = request.json
    port = data.get('port')
    if port:
        success = serial_mgr.connect(port)
        return jsonify({"success": success})
    return jsonify({"success": False, "error": "No port specified"})

@app.route('/api/motor', methods=['POST'])
def set_motor():
    global experiment_data
    data = request.json
    motor_id = data.get('id')
    power = data.get('power') # 0-100
    
    if motor_id is not None and power is not None:
        serial_mgr.send_command(motor_id, power)
        
        # Log if recording
        if is_recording:
            timestamp = time.time() - experiment_start_time
            experiment_data.append({
                "time": round(timestamp, 3),
                "motor": motor_id,
                "pwm_signal": power
            })
            
        return jsonify({"success": True, "motor": motor_id, "power": power})
    
    return jsonify({"success": False, "error": "Invalid parameters"})

@app.route('/api/experiment/start', methods=['POST'])
def start_experiment():
    global is_recording, experiment_start_time, experiment_data
    is_recording = True
    experiment_start_time = time.time()
    experiment_data = [] # Reset data
    return jsonify({"success": True, "message": "Experiment started"})

@app.route('/api/experiment/stop', methods=['POST'])
def stop_experiment():
    global is_recording
    is_recording = False
    return jsonify({"success": True, "message": "Experiment stopped", "count": len(experiment_data)})

@app.route('/api/experiment/export', methods=['GET'])
def export_experiment():
    # Generate CSV
    def generate():
        yield "time,motor,pwm_signal\n"
        for row in experiment_data:
            yield f"{row['time']},{row['motor']},{row['pwm_signal']}\n"
            
    return app.response_class(generate(), mimetype='text/csv', headers={"Content-Disposition": "attachment;filename=experiment_data.csv"})

if __name__ == '__main__':
    # Host 0.0.0.0 allows access from other devices on the network (like the iPad)
    app.run(host='0.0.0.0', port=5000, debug=True)
