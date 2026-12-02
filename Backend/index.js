const express = require('express');
const path = require('path');
const dotenv = require('dotenv');
const cors = require('cors');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const userRoutes = require('./routes/auth');
const products = require('./routes/product');
const orders = require('./routes/orders');
const analytics = require('./routes/analyatics');
const storefront = require('./routes/storefront');
const assistant = require('./routes/assistant');

dotenv.config({ path: path.resolve(__dirname, '.env') });
const app = express();
let databaseConnectionPromise;
const frontendOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin: frontendOrigins.length ? frontendOrigins : '*'
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/api/assistant', assistant);

app.use('/api', async (req, res, next) => {
  if (mongoose.connection.readyState === 1) return next();

  try {
    if (mongoose.connection.readyState === 2) {
      await mongoose.connection.asPromise();
    } else {
      databaseConnectionPromise ||= connectDB().finally(() => {
        databaseConnectionPromise = null;
      });
      await databaseConnectionPromise;
    }
    next();
  } catch (error) {
    console.error('Could not connect to MongoDB for API request:', error.message);
    res.status(503).json({ message: 'Database unavailable' });
  }
});

app.get('/api/health', (req, res) => {
  const databaseConnected = mongoose.connection.readyState === 1;
  res.status(databaseConnected ? 200 : 503).json({
    status: databaseConnected ? 'ok' : 'database unavailable'
  });
});

app.use('/api/auth', userRoutes);
app.use('/api/products', products);
app.use('/api/orders', orders);
app.use('/api/analytics', analytics);
app.use('/api/analyatics', analytics);
app.use('/api/storefront', storefront);

app.use('/api', (req, res) => {
  res.status(404).json({ message: 'API endpoint not found' });
});

if (process.env.NODE_ENV === 'production' && !process.env.VERCEL) {
  const frontendDistPath = path.resolve(__dirname, '../frontend/dist');
  app.use(express.static(frontendDistPath));
  app.get('/{*path}', (req, res, next) => {
    res.sendFile(path.join(frontendDistPath, 'index.html'), (error) => {
      if (error) next(error);
    });
  });
} else {
  app.get('/', (req, res) => {
    res.send('WereValut Backend is working...');
  });
}

if (require.main === module && !process.env.VERCEL) {
  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => {
    console.log(`server is running on ${PORT}`);
  });
}

module.exports = app;
