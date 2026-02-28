const mongoose = require('mongoose');

const faceEmbeddingSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true,
  },
  embedding: {
    type: [Number],
    required: true,
  },
  embeddingModel: {
    type: String,
    default: 'Facenet512', // or 'VGG-Face', 'OpenFace', etc.
  },
  captureMetadata: {
    captureDate: {
      type: Date,
      default: Date.now,
    },
    imageQuality: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'medium',
    },
    faceDetectionConfidence: {
      type: Number,
      min: 0,
      max: 1,
    },
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  lastUpdated: {
    type: Date,
    default: Date.now,
  },
}, {
  timestamps: true,
});

// Indexes
faceEmbeddingSchema.index({ userId: 1 });
faceEmbeddingSchema.index({ isActive: 1 });

// Pre-save middleware
faceEmbeddingSchema.pre('save', function(next) {
  this.lastUpdated = Date.now();
  next();
});

// Method to update embedding
faceEmbeddingSchema.methods.updateEmbedding = async function(newEmbedding, metadata = {}) {
  this.embedding = newEmbedding;
  this.captureMetadata = {
    ...this.captureMetadata,
    ...metadata,
    captureDate: Date.now(),
  };
  this.lastUpdated = Date.now();
  return await this.save();
};

// Static method to find by user ID
faceEmbeddingSchema.statics.findByUserId = function(userId) {
  return this.findOne({ userId, isActive: true });
};

// Static method to get all active embeddings for matching
faceEmbeddingSchema.statics.getAllActiveEmbeddings = function() {
  return this.find({ isActive: true }).populate('userId', 'email firstName lastName');
};

const FaceEmbedding = mongoose.model('FaceEmbedding', faceEmbeddingSchema);

module.exports = FaceEmbedding;
