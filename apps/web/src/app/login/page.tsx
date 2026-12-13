import { Suspense } from 'react';
import { LoginForm } from '@/features/auth/login-form';

export default function Page() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
