import { Suspense } from 'react';
import { LoginForm } from '@/components/auth/login-form';

function LoginFormFallback() {
  return (
    <div className="w-full max-w-md h-96 animate-pulse bg-card rounded-lg" />
  );
}

export default function LoginPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-4">
      <Suspense fallback={<LoginFormFallback />}>
        <LoginForm />
      </Suspense>
    </main>
  );
}
