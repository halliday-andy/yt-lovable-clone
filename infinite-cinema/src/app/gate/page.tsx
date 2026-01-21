'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { BRAND, COLORS, GRADIENTS } from '@/lib/constants/brand';

export default function AdminGatePage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await fetch('/api/admin/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });

      const data = await response.json();

      if (data.success) {
        // Store token in cookie and localStorage
        document.cookie = `admin_token=${data.token}; path=/; max-age=86400; SameSite=Strict`;
        localStorage.setItem('admin_token', data.token);

        // Redirect to dashboard
        router.push('/dashboard');
      } else {
        setError('Invalid password. Please try again.');
        setPassword('');
      }
    } catch (err) {
      setError('An error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-green-50 to-white flex items-center justify-center px-6">
      <div className="max-w-md w-full">
        {/* Logo/Branding */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold mb-2" style={{ color: COLORS.primary[700] }}>
            {BRAND.name}<span className="text-gray-500">.ai</span>
          </h1>
          <p className="text-gray-600">Admin Access</p>
        </div>

        {/* Password Form */}
        <div className="bg-white rounded-2xl shadow-lg border-2 p-8" style={{ borderColor: COLORS.primary[200] }}>
          <h2 className="text-2xl font-semibold mb-6 text-center" style={{ color: COLORS.primary[900] }}>
            Enter Admin Password
          </h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Admin password"
                className="w-full px-4 py-3 rounded-lg border-2 focus:outline-none focus:ring-2 transition-all"
                style={{
                  borderColor: error ? '#ef4444' : COLORS.primary[200],
                  focusRingColor: COLORS.primary[500]
                }}
                disabled={loading}
                required
              />
              {error && (
                <p className="text-sm text-red-600 mt-2">{error}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full px-6 py-3 text-white font-semibold rounded-lg transition-all hover:shadow-lg disabled:opacity-50"
              style={{ background: GRADIENTS.primary }}
            >
              {loading ? 'Verifying...' : 'Access Application'}
            </button>
          </form>

          <div className="mt-6 pt-6 border-t text-center">
            <a
              href="/"
              className="text-sm hover:underline"
              style={{ color: COLORS.primary[600] }}
            >
              ← Back to home
            </a>
          </div>
        </div>

        {/* Helper text */}
        <p className="text-center text-sm text-gray-500 mt-6">
          This area is restricted to authorized personnel only.
        </p>
      </div>
    </div>
  );
}
