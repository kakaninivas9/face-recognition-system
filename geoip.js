const geoip = require('geoip-lite');

const GEO_CONFIG = {
  // Allowed locations - can be configured via environment variables
  allowedCountries: process.env.ALLOWED_COUNTRIES ? process.env.ALLOWED_COUNTRIES.split(',') : ['US'],
  allowedRegions: process.env.ALLOWED_REGIONS ? process.env.ALLOWED_REGIONS.split(',') : [], // e.g., ['CA', 'NY']
  allowedCities: process.env.ALLOWED_CITIES ? process.env.ALLOWED_CITIES.split(',') : [], // e.g., ['San Francisco', 'New York']
  
  // Whitelist specific IP ranges (CIDR notation)
  whitelistIPs: process.env.WHITELIST_IPS ? process.env.WHITELIST_IPS.split(',') : [],
  
  // Enable/disable geo restriction
  enabled: process.env.GEO_RESTRICTION_ENABLED === 'true',
};

/**
 * Get geolocation information from IP address
 * @param {string} ip - IP address to lookup
 * @returns {object|null} - Geolocation data or null
 */
const getGeoLocation = (ip) => {
  // Handle localhost and private IPs
  if (ip === '::1' || ip === '127.0.0.1' || ip.startsWith('192.168.') || ip.startsWith('10.')) {
    return {
      country: 'LOCAL',
      region: 'LOCAL',
      city: 'LOCAL',
      isLocal: true,
    };
  }

  const geo = geoip.lookup(ip);
  
  if (!geo) {
    return null;
  }

  return {
    country: geo.country,
    region: geo.region,
    city: geo.city,
    timezone: geo.timezone,
    coordinates: geo.ll,
    isLocal: false,
  };
};

/**
 * Check if IP is in whitelist
 * @param {string} ip - IP address to check
 * @returns {boolean} - True if whitelisted
 */
const isWhitelisted = (ip) => {
  if (GEO_CONFIG.whitelistIPs.length === 0) {
    return false;
  }

  // Simple IP matching (can be enhanced with CIDR matching)
  return GEO_CONFIG.whitelistIPs.includes(ip);
};

/**
 * Check if location is allowed
 * @param {object} geoData - Geolocation data
 * @returns {boolean} - True if location is allowed
 */
const isLocationAllowed = (geoData) => {
  if (!geoData) {
    return false;
  }

  // Allow local/private IPs
  if (geoData.isLocal) {
    return true;
  }

  // Check country
  if (GEO_CONFIG.allowedCountries.length > 0) {
    if (!GEO_CONFIG.allowedCountries.includes(geoData.country)) {
      return false;
    }
  }

  // Check region (state) if specified
  if (GEO_CONFIG.allowedRegions.length > 0) {
    if (!GEO_CONFIG.allowedRegions.includes(geoData.region)) {
      return false;
    }
  }

  // Check city if specified
  if (GEO_CONFIG.allowedCities.length > 0) {
    if (!GEO_CONFIG.allowedCities.includes(geoData.city)) {
      return false;
    }
  }

  return true;
};

module.exports = {
  GEO_CONFIG,
  getGeoLocation,
  isWhitelisted,
  isLocationAllowed,
};
