const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  checkInTime: {
    type: Date,
    required: true,
  },
  checkOutTime: {
    type: Date,
  },
  date: {
    type: Date,
    required: true,
  },
  status: {
    type: String,
    enum: ['present', 'absent', 'half-day', 'late'],
    default: 'present',
  },
  matchConfidence: {
    type: Number,
    min: 0,
    max: 1,
  },
  location: {
    ip: String,
    country: String,
    region: String,
    city: String,
    coordinates: [Number],
  },
  workingHours: {
    type: Number, // in hours
  },
  notes: {
    type: String,
  },
  isManualEntry: {
    type: Boolean,
    default: false,
  },
  manualEntryBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
}, {
  timestamps: true,
});

// Indexes
attendanceSchema.index({ userId: 1, date: -1 });
attendanceSchema.index({ date: -1 });
attendanceSchema.index({ status: 1 });

// Compound index for unique attendance per user per day
attendanceSchema.index({ userId: 1, date: 1 }, { unique: true });

// Virtual for duration
attendanceSchema.virtual('duration').get(function() {
  if (this.checkOutTime && this.checkInTime) {
    const duration = (this.checkOutTime - this.checkInTime) / (1000 * 60 * 60); // in hours
    return Math.round(duration * 100) / 100;
  }
  return null;
});

// Pre-save middleware to calculate working hours
attendanceSchema.pre('save', function(next) {
  if (this.checkOutTime && this.checkInTime) {
    const duration = (this.checkOutTime - this.checkInTime) / (1000 * 60 * 60);
    this.workingHours = Math.round(duration * 100) / 100;
  }
  next();
});

// Static method to get today's attendance for a user
attendanceSchema.statics.getTodayAttendance = function(userId) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  return this.findOne({
    userId,
    date: today,
  });
};

// Static method to get attendance for a date range
attendanceSchema.statics.getAttendanceRange = function(userId, startDate, endDate) {
  return this.find({
    userId,
    date: {
      $gte: startDate,
      $lte: endDate,
    },
  }).sort({ date: -1 });
};

// Static method to mark check-in
attendanceSchema.statics.markCheckIn = async function(userId, matchConfidence, locationData) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Check if already checked in today
  const existingAttendance = await this.findOne({ userId, date: today });
  
  if (existingAttendance) {
    throw new Error('Already checked in today');
  }

  // Determine status based on time
  const now = new Date();
  const hour = now.getHours();
  let status = 'present';
  
  if (hour >= 10) {
    status = 'late';
  }

  return await this.create({
    userId,
    checkInTime: now,
    date: today,
    status,
    matchConfidence,
    location: locationData,
  });
};

// Static method to mark check-out
attendanceSchema.statics.markCheckOut = async function(userId) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const attendance = await this.findOne({ userId, date: today });
  
  if (!attendance) {
    throw new Error('No check-in record found for today');
  }

  if (attendance.checkOutTime) {
    throw new Error('Already checked out today');
  }

  attendance.checkOutTime = new Date();
  return await attendance.save();
};

// Static method to get monthly report
attendanceSchema.statics.getMonthlyReport = function(userId, year, month) {
  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 0);

  return this.aggregate([
    {
      $match: {
        userId: mongoose.Types.ObjectId(userId),
        date: { $gte: startDate, $lte: endDate },
      },
    },
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 },
        totalHours: { $sum: '$workingHours' },
      },
    },
  ]);
};

// Ensure virtuals are included in JSON
attendanceSchema.set('toJSON', { virtuals: true });
attendanceSchema.set('toObject', { virtuals: true });

const Attendance = mongoose.model('Attendance', attendanceSchema);

module.exports = Attendance;
