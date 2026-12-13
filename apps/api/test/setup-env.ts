// Deterministic, non-secret defaults so AppModule boots under test.
process.env.JWT_SECRET ??= 'test-only-jwt-secret-with-32-chars-minimum!!';
process.env.JWT_EXPIRES_IN ??= '15m';
process.env.GOOGLE_CLIENT_ID ??= 'test-client-id.apps.googleusercontent.com';
process.env.GOOGLE_CLIENT_SECRET ??= 'test-client-secret';
process.env.GOOGLE_CALLBACK_URL ??= 'https://app.example/api/auth/google/callback';
process.env.APP_URL ??= 'https://app.example';
