const mongoose = require('mongoose');

function connectDB(uri, { initialDelayMs = 3000, maxDelayMs = 60000 } = {}) {
  let attempt = 0;

  const connectWithRetry = () => {
    attempt += 1;
    mongoose
      .connect(uri)
      .then(() => {
        console.log('MongoDB connected');
      })
      .catch((err) => {
        const delay = Math.min(maxDelayMs, Math.floor(initialDelayMs * Math.pow(1.5, attempt - 1)));
        console.error(`MongoDB connection error (attempt ${attempt}): ${err.message}`);
        console.warn(`Retrying MongoDB connection in ${Math.round(delay / 1000)}s...`);
        setTimeout(connectWithRetry, delay);
      });
  };

  mongoose.connection.on('connected', () => console.log('MongoDB connection established.'));
  mongoose.connection.on('reconnected', () => console.log('MongoDB connection reestablished.'));
  mongoose.connection.on('disconnected', () => console.warn('MongoDB disconnected. Retrying if configured...'));
  mongoose.connection.on('error', (err) => console.error('MongoDB error:', err.message));

  connectWithRetry();
}

module.exports = { connectDB };
