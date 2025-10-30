import json
from flask import Flask, jsonify, request
from flask_cors import CORS

app = Flask(__name__)
# Allow requests from your React app (which will run on port 3000)
CORS(app, resources={r"/api/*": {"origins": "http://localhost:3000"}})

DB_FILE = 'students.json'

def load_data():
    """Helper function to load data from the JSON file."""
    try:
        with open(DB_FILE, 'r') as f:
            return json.load(f)
    except FileNotFoundError:
        return []

def save_data(data):
    """Helper function to save data to the JSON file."""
    with open(DB_FILE, 'w') as f:
        json.dump(data, f, indent=2)

@app.route('/api/students', methods=['GET'])
def get_students():
    """API endpoint to get the list of all students."""
    data = load_data()
    return jsonify(data)

@app.route('/api/students/<student_id>', methods=['POST'])
def update_student(student_id):
    """API endpoint to update a specific student's details."""
    if not request.json:
        return jsonify({"error": "No data provided"}), 400

    updated_details = request.json
    data = load_data()
    
    student_found = False
    for i, student in enumerate(data):
        if student['id'] == student_id:
            # Update the student's record with new details
            data[i].update(updated_details)
            student_found = True
            break
            
    if not student_found:
        return jsonify({"error": "Student not found"}), 404

    save_data(data)
    # Return the updated student record
    return jsonify(data[i])

if __name__ == '__main__':
    app.run(debug=True, port=5000)