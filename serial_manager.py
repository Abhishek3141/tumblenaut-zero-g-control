import serial
import serial.tools.list_ports
import time
import threading

class SerialManager:
    def __init__(self, baudrate=115200):
        self.serial_port = None
        self.baudrate = baudrate
        self.is_connected = False
        self.lock = threading.Lock()

    def get_available_ports(self):
        """Returns a list of available COM ports."""
        ports = serial.tools.list_ports.comports()
        return [port.device for port in ports]

    def connect(self, port_name):
        """Connects to the specified serial port."""
        if self.serial_port and self.serial_port.is_open:
            self.disconnect()

        try:
            self.serial_port = serial.Serial(port_name, self.baudrate, timeout=1)
            self.is_connected = True
            print(f"Connected to {port_name}")
            return True
        except serial.SerialException as e:
            print(f"Error connecting to {port_name}: {e}")
            self.is_connected = False
            return False

    def disconnect(self):
        """Disconnects from the current serial port."""
        if self.serial_port and self.serial_port.is_open:
            self.serial_port.close()
            self.is_connected = False
            print("Disconnected")

    def send_command(self, motor_id, power):
        """
        Sends a command to the ESP32.
        Format: M<id>:<power>\n
        """
        if not self.is_connected:
            print(f"Mock Send -> Motor {motor_id}: {power}% (Not Connected)")
            return False

        command = f"{motor_id} {power}\n"
        try:
            with self.lock:
                self.serial_port.write(command.encode('utf-8'))
                print(f"Sent: {command.strip()}")
            return True
        except serial.SerialException as e:
            print(f"Error sending command: {e}")
            self.disconnect()
            return False
