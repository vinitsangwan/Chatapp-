export function notFoundHandler(req, res) {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
}

export function errorHandler(err, req, res, _next) {
  const status = err.statusCode || (err.name === 'ZodError' ? 400 : 500);
  const message =
    err.name === 'ZodError'
      ? err.issues.map((i) => `${i.path.join('.') || 'field'}: ${i.message}`).join(', ')
      : err.message || 'Internal server error';

  if (status >= 500) {
    console.error('[ChatApp Error]', err);
  }

  res.status(status).json({
    message,
    ...(process.env.NODE_ENV === 'development' && status >= 500 ? { stack: err.stack } : {}),
  });
}
