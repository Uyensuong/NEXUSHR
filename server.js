const express = require('express');
const path = require('path');
const app = express();

// --- III. Requirement 2: Cloud Run Compatibility ---

// 1. Port Handling: Listen on process.env.PORT variable defined by Cloud Run
const PORT = process.env.PORT || 8080;

// 2. Endpoint Health Check: /healthz
// Simple, fast response to indicate the container is alive.
// Cloud Run Health Check configuration: Path: /healthz, Initial Delay: 10s-30s
app.get('/healthz', (req, res) => {
  // In a real backend, check DB connection here:
  // if (db.isConnected()) res.status(200).send('OK');
  // else res.status(500).send('Not Ready');
  res.status(200).send('OK');
});

// Serve Static Assets (React Build)
// Assumes 'build' or 'dist' folder exists after running `npm run build`
app.use(express.static(path.join(__dirname, 'dist')));

// SPA Fallback: Send index.html for any unknown route
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

// 3. Optimize Startup
// Start listening immediately. Avoid heavy synchronous operations before listen().
app.listen(PORT, () => {
  console.log(`Service listening on port ${PORT}`);
  console.log(`Health check available at http://localhost:${PORT}/healthz`);
});