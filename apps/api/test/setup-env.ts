// Deterministic, non-secret defaults so AppModule boots under test.
process.env.JWT_SECRET ??= 'test-only-jwt-secret-with-32-chars-minimum!!';
process.env.JWT_EXPIRES_IN ??= '15m';
