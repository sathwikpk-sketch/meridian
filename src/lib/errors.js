/** An error we expect and can describe to the client (bad input, unknown layer...). */
export class AppError extends Error {
  constructor(status, code, message, extra = undefined) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}
/** Async route wrapper: forwards rejected promises to the error middleware. */
export const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
