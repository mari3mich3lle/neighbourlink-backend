const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
require('dotenv').config();

const sequelize = require('./config/database');
const initializeSocket = require('./config/socket');

// Import models to establish associations
const User = require('./models/User');
const ServiceRequest = require('./models/ServiceRequest');
const Application = require('./models/Application');
const Message = require('./models/Message');
const Review = require('./models/Review');

// Define associations
ServiceRequest.belongsTo(User, { foreignKey: 'clientId', as: 'client' });
User.hasMany(ServiceRequest, { foreignKey: 'clientId', as: 'requests' });

Application.belongsTo(ServiceRequest, { foreignKey: 'requestId', as: 'request' });
Application.belongsTo(User, { foreignKey: 'volunteerId', as: 'volunteer' });
ServiceRequest.hasMany(Application, { foreignKey: 'requestId', as: 'applications' });

Message.belongsTo(User, { foreignKey: 'senderId', as: 'sender' });
Message.belongsTo(User, { foreignKey: 'receiverId', as: 'receiver' });

Review.belongsTo(User, { foreignKey: 'reviewerId', as: 'reviewer' });
Review.belongsTo(User, { foreignKey: 'reviewedUserId', as: 'reviewedUser' });
Review.belongsTo(ServiceRequest, { foreignKey: 'requestId', as: 'request' });
User.hasMany(Review, { foreignKey: 'reviewedUserId', as: 'reviews' });

// Import routes
const authRoutes = require('./routes/auth');
const requestRoutes = require('./routes/requests');
const applicationRoutes = require('./routes/applications');
const chatRoutes = require('./routes/chat');
const reviewRoutes = require('./routes/reviews');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

// Initialize Socket.io
initializeSocket(io);

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve uploaded files
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});
app.use('/api/', limiter);

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/applications', applicationRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/reviews', reviewRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.status(200).json({ 
    success: true, 
    message: 'NeighbourLink API is running',
    timestamp: new Date().toISOString()
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ 
    success: false, 
    message: 'Route not found' 
  });
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal server error'
  });
});

// Database connection and server start
const PORT = process.env.PORT || 3000;

const startServer = async () => {
  try {
    // Test database connection
    await sequelize.authenticate();
    console.log('✅ Database connection established successfully');

    // Sync models (use {force: true} only in development to drop tables)
    await sequelize.sync({ alter: true });
    console.log('✅ Database models synchronized');

    // Start server
    server.listen(PORT, '0.0.0.0', () => {
      console.log(`✅ Server is running on port ${PORT}`);
      console.log(`🌐 API: http://localhost:${PORT}/api`);
      console.log(`💬 WebSocket: ws://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('❌ Unable to start server:', error);
    process.exit(1);
  }
};

startServer();

module.exports = { app, io };