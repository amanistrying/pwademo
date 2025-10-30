import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import * as db from './db'; // Import our IndexedDB functions
import './App.css';

// --- 🛑 PASTE YOUR JSONBIN.IO DETAILS HERE ---
const BIN_ID = '6903b15bd0ea881f40c7af17'; // e.g., '6903b066ae596e708f387280'
const API_KEY = '$2a$10$kRSlDw.TKLvlWgjJeFQbMedYI.FKC3Wa06TtRTgGOOdyL7Xt3LUOi'; // e.g., '$2b$10$...'
// ---

const API_BASE_URL = `https://api.jsonbin.io/v3/b/${BIN_ID}`;

// Axios instance to handle auth and headers automatically
const apiClient = axios.create({
  headers: {
    'Content-Type': 'application/json',
    'X-Master-Key': API_KEY,
  },
});

// --- Components (No changes from before) ---

function OnlineStatusIndicator({ isOnline }) {
  return (
    <div
      className={`status-indicator ${
        isOnline ? 'status-online' : 'status-offline'
      }`}
    >
      Mode: <strong>{isOnline ? 'Online' : 'Offline'}</strong>
      <br />
      <small>(Press 'o' to toggle)</small>
    </div>
  );
}

function StudentList({ students, onEdit }) {
  return (
    <div className="student-list">
      {students.map((student) => (
        <div key={student.id} className="student-card">
          <h3>{student.name}</h3>
          <button onClick={() => onEdit(student)}>Edit Details</button>
        </div>
      ))}
    </div>
  );
}

function EditForm({ student, onSubmit, onCancel }) {
  const [formData, setFormData] = useState(student);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(formData);
  };

  return (
    <form className="edit-form" onSubmit={handleSubmit}>
      <h2>Edit Marks for: {student.name}</h2>
      {['marks1', 'marks2', 'marks3', 'marks4', 'marks5'].map((mark) => (
        <div className="form-group" key={mark}>
          <label htmlFor={mark}>{`Marks ${mark.slice(-1)}`}</label>
          <input
            type="number"
            id={mark}
            name={mark}
            value={formData[mark] || ''} // Handle null/undefined
            onChange={handleChange}
          />
        </div>
      ))}
      <div className="form-actions">
        <button type="submit" className="btn-submit">
          Upload
        </button>
        <button type="button" className="btn-cancel" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

// --- Main App Component ---

function App() {
  const [students, setStudents] = useState([]);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [isOnline, setIsOnline] = useState(true);
  const [syncMessage, setSyncMessage] = useState('');

  // Function to fetch students from jsonbin.io
  const fetchStudents = useCallback(async () => {
    if (!BIN_ID.startsWith('PASTE_') && !API_KEY.startsWith('PASTE_')) {
      try {
        // Use '/latest' to get the latest version
        const response = await apiClient.get(`${API_BASE_URL}/latest`);
        // jsonbin.io nests the data inside a 'record' property
        setStudents(response.data.record);
      } catch (error) {
        console.error('Failed to fetch students:', error);
        setSyncMessage('Error: Could not connect to server.');
      }
    } else {
      setSyncMessage('Please set your BIN_ID and API_KEY in App.js');
    }
  }, []);

  /**
   * This is the core "update" logic for jsonbin.io.
   * It fetches the *entire* list, applies updates, and PUTs the *entire* list back.
   */
  const syncOfflineData = useCallback(async () => {
    const pendingUpdates = await db.getPendingUpdates();
    if (pendingUpdates.length === 0) {
      console.log('No pending updates to sync.');
      return;
    }

    setSyncMessage(`Syncing ${pendingUpdates.length} update(s)...`);

    try {
      // 1. Fetch the current data from the server
      const response = await apiClient.get(`${API_BASE_URL}/latest`);
      let currentStudents = response.data.record;

      // 2. Apply all pending updates to the fetched data
      // We create a Map for efficient lookups
      const updatesMap = new Map(
        pendingUpdates.map((update) => [update.id, update])
      );

      const updatedList = currentStudents.map((student) => {
        if (updatesMap.has(student.id)) {
          return updatesMap.get(student.id); // Replace with the pending update
        }
        return student;
      });

      // 3. PUT the entire modified list back to jsonbin.io
      await apiClient.put(API_BASE_URL, updatedList);

      // 4. If successful, clear all items from IndexedDB
      await db.clearAllPendingUpdates();
      setSyncMessage('All updates synced successfully!');
    } catch (error) {
      console.error('Sync failed:', error);
      setSyncMessage('Sync failed. Will try again when back online.');
    }

    // 5. Refresh local state from the server
    await fetchStudents();
    setTimeout(() => setSyncMessage(''), 3000);
  }, [fetchStudents]);

  // Effect for 'o' key listener
  useEffect(() => {
    const handleKeydown = (e) => {
      if (e.key === 'o' || e.key === 'O') {
        setIsOnline((prevOnline) => !prevOnline);
      }
    };
    window.addEventListener('keydown', handleKeydown);
    return () => window.removeEventListener('keydown', handleKeydown);
  }, []);

  // Effect to trigger sync when coming online
  useEffect(() => {
    if (isOnline) {
      console.log('Came online. Checking for pending updates...');
      syncOfflineData();
    } else {
      console.log('Went offline.');
    }
  }, [isOnline, syncOfflineData]);

  // Initial data fetch
  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  // Form submission handler
  const handleFormSubmit = async (updatedStudent) => {
    // Optimistic UI Update
    setStudents((prev) =>
      prev.map((s) => (s.id === updatedStudent.id ? updatedStudent : s))
    );
    setSelectedStudent(null);

    if (isOnline) {
      // Requirement 5: If online, save to IndexedDB and trigger sync
      // We do this to ensure data consistency
      // It's simpler to use one data flow: always save to DB, then sync
      setSyncMessage('Saving... will sync with server.');
      await db.saveForLater(updatedStudent);
      await syncOfflineData(); // Trigger sync immediately
    } else {
      // Requirement 6: If offline, store in IndexedDB
      setSyncMessage('Offline. Saved update for next sync.');
      await db.saveForLater(updatedStudent);
    }
  };

  return (
    <div className="App">
      <OnlineStatusIndicator isOnline={isOnline} />
      {syncMessage && <div className="sync-message">{syncMessage}</div>}

      {selectedStudent ? (
        <EditForm
          student={selectedStudent}
          onSubmit={handleFormSubmit}
          onCancel={() => setSelectedStudent(null)}
        />
      ) : (
        <>

        <h1>Student Marks Portal</h1>
          
          <StudentList
            students={students}
            onEdit={(student) => setSelectedStudent(student)}
          />
        </>
      )}
    </div>
  );
}

export default App;