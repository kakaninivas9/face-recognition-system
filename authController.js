const User = require('../models/User');
const FaceEmbedding = require('../models/FaceEmbedding');
const { generateAccessToken, generateRefreshToken, verifyRefreshToken } = require('../config/jwt');
const { extractEmbedding, matchFace, findBestMatch } = require('../services/faceService');
const logger = require('../utils/logger');

/**
 * Register new user
 */
const register = async (req, res) => {
  try {
    const { email, password, firstName, lastName } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'User with this email already exists',
      });
    }

    // Create new user
    const user = await User.create({
      email,
      password,
      firstName,
      lastName,
      role: 'user',
    });

    // Generate tokens
    const accessToken = generateAccessToken({ userId: user._id, role: user.role });
    const refreshToken = generateRefreshToken({ userId: user._id });

    // Save refresh token
    user.refreshToken = refreshToken;
    await user.save();

    logger.info(`New user registered: ${email}`);

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      data: {
        user: {
          id: user._id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          hasFaceRegistered: user.hasFaceRegistered,
        },
        accessToken,
        refreshToken,
      },
    });

  } catch (error) {
    logger.error('Registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Error during registration',
      error: error.message,
    });
  }
};

/**
 * Login with email and password
 */
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Find user and include password
    const user = await User.findOne({ email }).select('+password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    // Check if account is locked
    if (user.isLocked()) {
      return res.status(423).json({
        success: false,
        message: 'Account is temporarily locked due to too many failed login attempts',
      });
    }

    // Check if account is active
    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Account is inactive. Please contact administrator',
      });
    }

    // Verify password
    const isPasswordValid = await user.comparePassword(password);

    if (!isPasswordValid) {
      await user.incLoginAttempts();
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    // Reset login attempts on successful login
    if (user.loginAttempts > 0 || user.lockUntil) {
      await user.resetLoginAttempts();
    }

    // Update last login
    user.lastLogin = Date.now();
    await user.save();

    // Generate tokens
    const accessToken = generateAccessToken({ userId: user._id, role: user.role });
    const refreshToken = generateRefreshToken({ userId: user._id });

    // Save refresh token
    await User.findByIdAndUpdate(user._id, { refreshToken });

    logger.info(`User logged in: ${email}`);

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        user: {
          id: user._id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          hasFaceRegistered: user.hasFaceRegistered,
        },
        accessToken,
        refreshToken,
      },
    });

  } catch (error) {
    logger.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Error during login',
      error: error.message,
    });
  }
};

/**
 * Register face for existing user
 */
const registerFace = async (req, res) => {
  try {
    const { imageData } = req.body;
    const userId = req.user.userId;

    // Check if face already registered
    const existingEmbedding = await FaceEmbedding.findOne({ userId });
    if (existingEmbedding) {
      return res.status(400).json({
        success: false,
        message: 'Face already registered. Use update endpoint to change.',
      });
    }

    // Extract face embedding
    const embeddingResult = await extractEmbedding(imageData);

    if (!embeddingResult.faceDetected) {
      return res.status(400).json({
        success: false,
        message: 'No face detected in the image',
      });
    }

    // Save embedding
    await FaceEmbedding.create({
      userId,
      embedding: embeddingResult.embedding,
      embeddingModel: 'Facenet512',
      captureMetadata: {
        faceDetectionConfidence: embeddingResult.confidence,
        imageQuality: embeddingResult.metadata?.quality || 'medium',
      },
    });

    // Update user
    await User.findByIdAndUpdate(userId, { hasFaceRegistered: true });

    logger.info(`Face registered for user: ${userId}`);

    res.json({
      success: true,
      message: 'Face registered successfully',
      data: {
        confidence: embeddingResult.confidence,
      },
    });

  } catch (error) {
    logger.error('Face registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Error during face registration',
      error: error.message,
    });
  }
};

/**
 * Login with face recognition
 */
const faceLogin = async (req, res) => {
  try {
    const { imageData, email } = req.body;

    // Get all active embeddings
    let embeddings;
    
    if (email) {
      // If email provided, only check that user
      const user = await User.findOne({ email });
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'User not found',
        });
      }

      const embedding = await FaceEmbedding.findByUserId(user._id);
      if (!embedding) {
        return res.status(404).json({
          success: false,
          message: 'No face registered for this user',
        });
      }

      embeddings = [{ userId: user._id.toString(), embedding: embedding.embedding }];
    } else {
      // Search all users
      const allEmbeddings = await FaceEmbedding.find({ isActive: true }).populate('userId');
      embeddings = allEmbeddings.map(e => ({
        userId: e.userId._id.toString(),
        embedding: e.embedding,
      }));
    }

    // Find best match
    const matchResult = await findBestMatch(imageData, embeddings);

    if (!matchResult.matched) {
      return res.status(401).json({
        success: false,
        message: 'Face not recognized',
      });
    }

    // Get user
    const user = await User.findById(matchResult.userId);

    if (!user || !user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Account is inactive',
      });
    }

    // Update last login
    user.lastLogin = Date.now();
    await user.save();

    // Generate tokens
    const accessToken = generateAccessToken({ userId: user._id, role: user.role });
    const refreshToken = generateRefreshToken({ userId: user._id });

    // Save refresh token
    await User.findByIdAndUpdate(user._id, { refreshToken });

    logger.info(`Face login successful for user: ${user.email}`);

    res.json({
      success: true,
      message: 'Face login successful',
      data: {
        user: {
          id: user._id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          hasFaceRegistered: user.hasFaceRegistered,
        },
        matchConfidence: matchResult.confidence,
        accessToken,
        refreshToken,
      },
    });

  } catch (error) {
    logger.error('Face login error:', error);
    res.status(500).json({
      success: false,
      message: 'Error during face login',
      error: error.message,
    });
  }
};

/**
 * Refresh access token
 */
const refreshToken = async (req, res) => {
  try {
    const { refreshToken: token } = req.body;

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Refresh token is required',
      });
    }

    // Verify refresh token
    const decoded = verifyRefreshToken(token);

    // Find user and verify token
    const user = await User.findById(decoded.userId).select('+refreshToken');

    if (!user || user.refreshToken !== token) {
      return res.status(401).json({
        success: false,
        message: 'Invalid refresh token',
      });
    }

    // Generate new tokens
    const newAccessToken = generateAccessToken({ userId: user._id, role: user.role });
    const newRefreshToken = generateRefreshToken({ userId: user._id });

    // Update refresh token
    user.refreshToken = newRefreshToken;
    await user.save();

    res.json({
      success: true,
      data: {
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
      },
    });

  } catch (error) {
    logger.error('Token refresh error:', error);
    res.status(401).json({
      success: false,
      message: 'Invalid or expired refresh token',
    });
  }
};

/**
 * Logout
 */
const logout = async (req, res) => {
  try {
    const userId = req.user.userId;

    // Clear refresh token
    await User.findByIdAndUpdate(userId, { $unset: { refreshToken: 1 } });

    logger.info(`User logged out: ${userId}`);

    res.json({
      success: true,
      message: 'Logged out successfully',
    });

  } catch (error) {
    logger.error('Logout error:', error);
    res.status(500).json({
      success: false,
      message: 'Error during logout',
      error: error.message,
    });
  }
};

/**
 * Get current user profile
 */
const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);

    res.json({
      success: true,
      data: {
        user: {
          id: user._id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          hasFaceRegistered: user.hasFaceRegistered,
          lastLogin: user.lastLogin,
          createdAt: user.createdAt,
        },
      },
    });

  } catch (error) {
    logger.error('Get profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching profile',
      error: error.message,
    });
  }
};

module.exports = {
  register,
  login,
  registerFace,
  faceLogin,
  refreshToken,
  logout,
  getProfile,
};
