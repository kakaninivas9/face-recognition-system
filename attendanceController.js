const Attendance = require('../models/Attendance');
const FaceEmbedding = require('../models/FaceEmbedding');
const { matchFace } = require('../services/faceService');
const logger = require('../utils/logger');

/**
 * Check in with face recognition
 */
const checkIn = async (req, res) => {
  try {
    const { imageData } = req.body;
    const userId = req.user.userId;

    // Get user's face embedding
    const faceEmbedding = await FaceEmbedding.findByUserId(userId);

    if (!faceEmbedding) {
      return res.status(404).json({
        success: false,
        message: 'No face registered. Please register your face first.',
      });
    }

    // Match face
    const matchResult = await matchFace(imageData, faceEmbedding.embedding);

    if (!matchResult.isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Face verification failed',
        confidence: matchResult.confidence,
      });
    }

    // Prepare location data from geo middleware
    const locationData = req.geoData ? {
      ip: req.geoData.ip,
      country: req.geoData.country,
      region: req.geoData.region,
      city: req.geoData.city,
      coordinates: req.geoData.coordinates,
    } : null;

    // Mark attendance
    const attendance = await Attendance.markCheckIn(
      userId,
      matchResult.confidence,
      locationData
    );

    logger.info(`Check-in successful for user: ${userId}`);

    res.json({
      success: true,
      message: 'Check-in successful',
      data: {
        attendance: {
          id: attendance._id,
          checkInTime: attendance.checkInTime,
          date: attendance.date,
          status: attendance.status,
          matchConfidence: attendance.matchConfidence,
        },
      },
    });

  } catch (error) {
    logger.error('Check-in error:', error);

    if (error.message.includes('Already checked in')) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error during check-in',
      error: error.message,
    });
  }
};

/**
 * Check out
 */
const checkOut = async (req, res) => {
  try {
    const userId = req.user.userId;

    // Mark checkout
    const attendance = await Attendance.markCheckOut(userId);

    logger.info(`Check-out successful for user: ${userId}`);

    res.json({
      success: true,
      message: 'Check-out successful',
      data: {
        attendance: {
          id: attendance._id,
          checkInTime: attendance.checkInTime,
          checkOutTime: attendance.checkOutTime,
          workingHours: attendance.workingHours,
          date: attendance.date,
          status: attendance.status,
        },
      },
    });

  } catch (error) {
    logger.error('Check-out error:', error);

    if (error.message.includes('No check-in record')) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error during check-out',
      error: error.message,
    });
  }
};

/**
 * Get today's attendance status
 */
const getTodayAttendance = async (req, res) => {
  try {
    const userId = req.user.userId;

    const attendance = await Attendance.getTodayAttendance(userId);

    if (!attendance) {
      return res.json({
        success: true,
        data: {
          hasCheckedIn: false,
          attendance: null,
        },
      });
    }

    res.json({
      success: true,
      data: {
        hasCheckedIn: true,
        attendance: {
          id: attendance._id,
          checkInTime: attendance.checkInTime,
          checkOutTime: attendance.checkOutTime,
          workingHours: attendance.workingHours,
          status: attendance.status,
          date: attendance.date,
        },
      },
    });

  } catch (error) {
    logger.error('Get today attendance error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching attendance',
      error: error.message,
    });
  }
};

/**
 * Get attendance history
 */
const getAttendanceHistory = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { startDate, endDate, page = 1, limit = 30 } = req.query;

    const query = { userId };

    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    }

    const skip = (page - 1) * limit;

    const [attendances, total] = await Promise.all([
      Attendance.find(query)
        .sort({ date: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      Attendance.countDocuments(query),
    ]);

    res.json({
      success: true,
      data: {
        attendances,
        pagination: {
          total,
          page: parseInt(page),
          limit: parseInt(limit),
          pages: Math.ceil(total / limit),
        },
      },
    });

  } catch (error) {
    logger.error('Get attendance history error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching attendance history',
      error: error.message,
    });
  }
};

/**
 * Get monthly attendance report
 */
const getMonthlyReport = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { year, month } = req.query;

    const currentYear = year ? parseInt(year) : new Date().getFullYear();
    const currentMonth = month ? parseInt(month) : new Date().getMonth() + 1;

    const report = await Attendance.getMonthlyReport(userId, currentYear, currentMonth);

    const summary = {
      present: 0,
      absent: 0,
      late: 0,
      halfDay: 0,
      totalWorkingHours: 0,
    };

    report.forEach(item => {
      summary[item._id] = item.count;
      summary.totalWorkingHours += item.totalHours || 0;
    });

    res.json({
      success: true,
      data: {
        year: currentYear,
        month: currentMonth,
        summary,
      },
    });

  } catch (error) {
    logger.error('Get monthly report error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching monthly report',
      error: error.message,
    });
  }
};

/**
 * Get all users' attendance (Admin only)
 */
const getAllUsersAttendance = async (req, res) => {
  try {
    const { date, status } = req.query;

    const query = {};

    if (date) {
      const targetDate = new Date(date);
      targetDate.setHours(0, 0, 0, 0);
      query.date = targetDate;
    } else {
      // Default to today
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      query.date = today;
    }

    if (status) {
      query.status = status;
    }

    const attendances = await Attendance.find(query)
      .populate('userId', 'email firstName lastName')
      .sort({ checkInTime: -1 });

    res.json({
      success: true,
      data: {
        date: query.date,
        attendances,
      },
    });

  } catch (error) {
    logger.error('Get all users attendance error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching attendance records',
      error: error.message,
    });
  }
};

/**
 * Manual attendance entry (Admin only)
 */
const manualEntry = async (req, res) => {
  try {
    const { userId, date, checkInTime, checkOutTime, status, notes } = req.body;
    const adminId = req.user.userId;

    const attendanceDate = new Date(date);
    attendanceDate.setHours(0, 0, 0, 0);

    // Check if attendance already exists
    const existing = await Attendance.findOne({ userId, date: attendanceDate });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'Attendance record already exists for this date',
      });
    }

    const attendance = await Attendance.create({
      userId,
      date: attendanceDate,
      checkInTime: new Date(checkInTime),
      checkOutTime: checkOutTime ? new Date(checkOutTime) : null,
      status: status || 'present',
      notes,
      isManualEntry: true,
      manualEntryBy: adminId,
    });

    logger.info(`Manual attendance entry created by admin ${adminId} for user ${userId}`);

    res.json({
      success: true,
      message: 'Manual attendance entry created',
      data: { attendance },
    });

  } catch (error) {
    logger.error('Manual entry error:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating manual entry',
      error: error.message,
    });
  }
};

module.exports = {
  checkIn,
  checkOut,
  getTodayAttendance,
  getAttendanceHistory,
  getMonthlyReport,
  getAllUsersAttendance,
  manualEntry,
};
