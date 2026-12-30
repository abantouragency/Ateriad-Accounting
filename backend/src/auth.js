'use strict';
/* احراز هویت — کلید API ثابت با مقایسهٔ زمان‌ثابت؛ در حالت توسعه (بدون کلید) خاموش */
const crypto = require('node:crypto');
const { unauthorized } = require('./errors');

function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function requireApiKey(config) {
  return (req, res, next) => {
    if (!config.authEnabled) return next();
    const key = req.get('x-api-key') || '';
    if (key && safeEqual(key, config.apiKey)) return next();
    throw unauthorized();
  };
}

module.exports = { requireApiKey, safeEqual };
