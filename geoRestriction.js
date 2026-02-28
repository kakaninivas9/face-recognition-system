const { GEO_CONFIG, getGeoLocation, isWhitelisted, isLocationAllowed } = require('../config/geoip');
const logger = require('../utils/logger');

/**
 * Middleware to restrict access based on IP geolocation
 */
const geoRestriction = (req, res, next) => {
  // Skip if geo restriction is disabled
  if (!GEO_CONFIG.enabled) {
    return next();
  }

  try {
    // Get client IP address
    const ip = getClientIp(req);
    
    logger.info(`Geo-restriction check for IP: ${ip}`);

    // Check if IP is whitelisted
    if (isWhitelisted(ip)) {
      logger.info(`IP ${ip} is whitelisted. Access granted.`);
      req.geoData = { isWhitelisted: true, ip };
      return next();
    }

    // Get geolocation data
    const geoData = getGeoLocation(ip);

    if (!geoData) {
      logger.warn(`Could not determine location for IP: ${ip}`);
      return res.status(403).json({
        success: false,
        message: 'Access denied. Unable to verify location.',
        code: 'GEO_LOOKUP_FAILED',
      });
    }

    // Check if location is allowed
    if (!isLocationAllowed(geoData)) {
      logger.warn(`Access denied for IP ${ip} from ${geoData.city}, ${geoData.region}, ${geoData.country}`);
      return res.status(403).json({
        success: false,
        message: 'Access denied. Service not available in your location.',
        code: 'GEO_RESTRICTED',
        location: {
          country: geoData.country,
          region: geoData.region,
          city: geoData.city,
        },
      });
    }

    // Attach geo data to request for logging
    req.geoData = {
      ip,
      ...geoData,
    };

    logger.info(`Access granted for IP ${ip} from ${geoData.city}, ${geoData.region}, ${geoData.country}`);
    next();

  } catch (error) {
    logger.error('Geo-restriction error:', error);
    
    // Fail securely - deny access on error
    return res.status(403).json({
      success: false,
      message: 'Access denied. Location verification failed.',
      code: 'GEO_VERIFICATION_ERROR',
    });
  }
};

/**
 * Get client IP address from request
 * Handles various proxy scenarios
 */
const getClientIp = (req) => {
  // Check for IP from various headers (in order of priority)
  const ip = 
    req.headers['x-real-ip'] ||
    req.headers['x-forwarded-for']?.split(',')[0].trim() ||
    req.headers['cf-connecting-ip'] || // Cloudflare
    req.connection?.remoteAddress ||
    req.socket?.remoteAddress ||
    req.connection?.socket?.remoteAddress;

  // Remove IPv6 prefix if present
  return ip?.replace(/^::ffff:/, '') || 'unknown';
};

/**
 * Middleware to log geo information without restricting
 */
const geoLogger = (req, res, next) => {
  try {
    const ip = getClientIp(req);
    const geoData = getGeoLocation(ip);

    if (geoData) {
      logger.info(`Request from: ${geoData.city}, ${geoData.region}, ${geoData.country} (IP: ${ip})`);
      req.geoData = { ip, ...geoData };
    } else {
      logger.info(`Request from: ${ip} (location unknown)`);
      req.geoData = { ip };
    }

  } catch (error) {
    logger.error('Geo-logging error:', error);
  }

  next();
};

/**
 * Middleware for specific route restrictions
 * Allows fine-grained control per route
 */
const restrictToLocation = (options = {}) => {
  return (req, res, next) => {
    try {
      const ip = getClientIp(req);
      const geoData = getGeoLocation(ip);

      if (!geoData) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. Unable to verify location.',
        });
      }

      // Check custom restrictions
      if (options.countries && !options.countries.includes(geoData.country)) {
        return res.status(403).json({
          success: false,
          message: `Access denied. This feature is only available in: ${options.countries.join(', ')}`,
        });
      }

      if (options.regions && !options.regions.includes(geoData.region)) {
        return res.status(403).json({
          success: false,
          message: `Access denied. This feature is only available in: ${options.regions.join(', ')}`,
        });
      }

      next();
    } catch (error) {
      logger.error('Route restriction error:', error);
      return res.status(403).json({
        success: false,
        message: 'Access denied. Location verification failed.',
      });
    }
  };
};

module.exports = {
  geoRestriction,
  geoLogger,
  restrictToLocation,
  getClientIp,
};
