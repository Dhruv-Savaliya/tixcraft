import { Suspense } from 'react';
import { ResetPasswordForm } from '@/features/auth/reset-password-form';

export default function Page() {
  return (
    <Suspense>
      <ResetPasswordForm />
    </Suspense>
  );
}
