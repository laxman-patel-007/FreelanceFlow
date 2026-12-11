const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');

dotenv.config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// MongoDB Connection (cached across serverless invocations)
const PORT = process.env.PORT || 5001;
const MONGODB_URI =
  process.env.MONGODB_URI ||
  (process.env.VERCEL ? '' : 'mongodb://localhost:27017/freelanceflow');

let cached = global.__mongooseConnection;
if (!cached) {
  cached = global.__mongooseConnection = { conn: null, promise: null };
}

/**
 * Establish and reuse a single Mongoose connection across serverless requests.
 */
async function connectDB() {
  if (!MONGODB_URI) {
    throw new Error('MONGODB_URI environment variable is not configured');
  }

  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  if (!cached.promise) {
    cached.promise = mongoose.connect(MONGODB_URI).then((mongooseInstance) => mongooseInstance);
  }

  try {
    cached.conn = await cached.promise;
  } catch (error) {
    cached.promise = null;
    throw error;
  }

  return cached.conn;
}

// Health check endpoint
app.get('/api/health', async (req, res) => {
  try {
    await connectDB();

    if (mongoose.connection.readyState === 1) {
      return res.status(200).json({
        status: 'ok',
        database: 'connected'
      });
    }

    console.error('Health check failed: database not connected (readyState=%d)', mongoose.connection.readyState);
    return res.status(503).json({
      status: 'error',
      database: 'disconnected'
    });
  } catch (error) {
    const safeMessage = (error && error.message ? error.message : 'Unknown database error')
      .replace(/mongodb(\+srv)?:\/\/\S+/gi, '[redacted]');
    console.error('Health check database connection error:', safeMessage);
    return res.status(503).json({
      status: 'error',
      database: 'disconnected'
    });
  }
});

// Ensure MongoDB connection is ready before handling API routes
app.use('/api', async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (error) {
    next(error);
  }
});

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/clients', require('./routes/clients'));
app.use('/api/projects', require('./routes/projects'));
app.use('/api/time-entries', require('./routes/timeEntries'));
app.use('/api/invoices', require('./routes/invoices'));
app.use('/api/payments', require('./routes/payments'));
app.use('/api/expenses', require('./routes/expenses'));
app.use('/api/reports', require('./routes/reports'));
app.use('/api/admin', require('./routes/admin'));

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: 'Something went wrong!', error: err.message });
});

if (require.main === module) {
  connectDB()
    .then(() => {
      console.log('MongoDB Connected');
      app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
      });
    })
    .catch((err) => {
      console.error('MongoDB connection error:', err);
      process.exit(1);
    });
}

module.exports = app;

