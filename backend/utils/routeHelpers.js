const mongoose = require('mongoose');
const { validationResult } = require('express-validator');

/**
 * Validate whether a route parameter or reference is a valid MongoDB ObjectId.
 */
function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

/**
 * Send a consistent 400 validation error response when express-validator fails.
 * Returns true if a validation error response was sent.
 */
function handleValidation(req, res) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    res.status(400).json({
      message: errors.array()[0].msg,
      errors: errors.array()
    });
    return true;
  }
  return false;
}

/**
 * Pick only whitelisted properties that are defined on the source object.
 */
function pickFields(source, allowedKeys) {
  const result = {};
  for (const key of allowedKeys) {
    if (Object.prototype.hasOwnProperty.call(source, key) && source[key] !== undefined) {
      result[key] = source[key];
    }
  }
  return result;
}

/**
 * Convert empty strings on optional ObjectId/Date fields to null so Mongoose
 * does not attempt to cast "" as an ObjectId or Invalid Date.
 */
function normalizeOptionalValue(value) {
  if (value === '' || value === undefined || value === null) {
    return null;
  }
  return value;
}

/**
 * Parse an optional numeric field, returning defaultValue when blank or null.
 */
function normalizeOptionalNumber(value, defaultValue = null) {
  if (value === '' || value === undefined || value === null) {
    return defaultValue;
  }
  const parsed = Number(value);
  return Number.isNaN(parsed) ? defaultValue : parsed;
}

module.exports = {
  isValidObjectId,
  handleValidation,
  pickFields,
  normalizeOptionalValue,
  normalizeOptionalNumber
};
