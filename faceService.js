const axios = require('axios');
const logger = require('../utils/logger');

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000';

/**
 * Extract face embedding from image
 * @param {string} imageData - Base64 encoded image
 * @returns {Promise<object>} - Embedding data
 */
const extractEmbedding = async (imageData) => {
  try {
    const response = await axios.post(
      `${AI_SERVICE_URL}/api/extract-embedding`,
      { image_data: imageData },
      {
        timeout: 30000, // 30 seconds timeout
        headers: {
          'Content-Type': 'application/json',
        },
      }
    );

    if (!response.data.success) {
      throw new Error(response.data.message || 'Failed to extract face embedding');
    }

    return {
      embedding: response.data.embedding,
      confidence: response.data.confidence,
      faceDetected: response.data.face_detected,
      metadata: response.data.metadata,
    };

  } catch (error) {
    logger.error('Error extracting face embedding:', error.message);
    
    if (error.response) {
      throw new Error(error.response.data.message || 'AI service error');
    } else if (error.request) {
      throw new Error('AI service is not responding');
    } else {
      throw error;
    }
  }
};

/**
 * Match face against stored embedding
 * @param {string} imageData - Base64 encoded image
 * @param {Array<number>} storedEmbedding - Stored face embedding
 * @returns {Promise<object>} - Match result with confidence
 */
const matchFace = async (imageData, storedEmbedding) => {
  try {
    const response = await axios.post(
      `${AI_SERVICE_URL}/api/match-face`,
      {
        image_data: imageData,
        stored_embedding: storedEmbedding,
      },
      {
        timeout: 30000,
        headers: {
          'Content-Type': 'application/json',
        },
      }
    );

    if (!response.data.success) {
      throw new Error(response.data.message || 'Failed to match face');
    }

    return {
      isMatch: response.data.is_match,
      confidence: response.data.confidence,
      distance: response.data.distance,
      threshold: response.data.threshold,
    };

  } catch (error) {
    logger.error('Error matching face:', error.message);
    
    if (error.response) {
      throw new Error(error.response.data.message || 'AI service error');
    } else if (error.request) {
      throw new Error('AI service is not responding');
    } else {
      throw error;
    }
  }
};

/**
 * Find best match from multiple embeddings
 * @param {string} imageData - Base64 encoded image
 * @param {Array<object>} embeddings - Array of {userId, embedding} objects
 * @returns {Promise<object>} - Best match result
 */
const findBestMatch = async (imageData, embeddings) => {
  try {
    const response = await axios.post(
      `${AI_SERVICE_URL}/api/find-best-match`,
      {
        image_data: imageData,
        embeddings: embeddings,
      },
      {
        timeout: 30000,
        headers: {
          'Content-Type': 'application/json',
        },
      }
    );

    if (!response.data.success) {
      throw new Error(response.data.message || 'Failed to find match');
    }

    return {
      matched: response.data.matched,
      userId: response.data.user_id,
      confidence: response.data.confidence,
      distance: response.data.distance,
    };

  } catch (error) {
    logger.error('Error finding best match:', error.message);
    
    if (error.response) {
      throw new Error(error.response.data.message || 'AI service error');
    } else if (error.request) {
      throw new Error('AI service is not responding');
    } else {
      throw error;
    }
  }
};

/**
 * Verify face quality
 * @param {string} imageData - Base64 encoded image
 * @returns {Promise<object>} - Quality check result
 */
const verifyFaceQuality = async (imageData) => {
  try {
    const response = await axios.post(
      `${AI_SERVICE_URL}/api/verify-quality`,
      { image_data: imageData },
      {
        timeout: 15000,
        headers: {
          'Content-Type': 'application/json',
        },
      }
    );

    if (!response.data.success) {
      throw new Error(response.data.message || 'Failed to verify face quality');
    }

    return {
      isGoodQuality: response.data.is_good_quality,
      issues: response.data.issues || [],
      recommendations: response.data.recommendations || [],
    };

  } catch (error) {
    logger.error('Error verifying face quality:', error.message);
    
    if (error.response) {
      throw new Error(error.response.data.message || 'AI service error');
    } else if (error.request) {
      throw new Error('AI service is not responding');
    } else {
      throw error;
    }
  }
};

/**
 * Check AI service health
 * @returns {Promise<boolean>} - Service health status
 */
const checkServiceHealth = async () => {
  try {
    const response = await axios.get(`${AI_SERVICE_URL}/health`, {
      timeout: 5000,
    });

    return response.data.status === 'healthy';
  } catch (error) {
    logger.error('AI service health check failed:', error.message);
    return false;
  }
};

module.exports = {
  extractEmbedding,
  matchFace,
  findBestMatch,
  verifyFaceQuality,
  checkServiceHealth,
};
