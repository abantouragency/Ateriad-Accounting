'use strict';
/* خطاهای HTTP با پیام فارسی — کد وضعیت و code پایدار برای کلاینت */
class HttpError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code || 'error';
    this.expose = true;
  }
}
const badRequest = (message) => new HttpError(400, message, 'bad_request');
const unauthorized = (message) => new HttpError(401, message || 'کلید API معتبر لازم است (x-api-key).', 'unauthorized');
const notFound = (message) => new HttpError(404, message || 'منبع مورد نظر یافت نشد.', 'not_found');
const conflict = (message) => new HttpError(409, message, 'conflict');

module.exports = { HttpError, badRequest, unauthorized, notFound, conflict };
