'use client';

import Link from 'next/link';
import { useState } from 'react';
import { BRAND, FEATURES, GRADIENTS, COLORS } from '@/lib/constants/brand';

export default function LandingPage() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const handleWaitlistSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('loading');

    try {
      const response = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });

      const data = await response.json();

      if (data.success) {
        setStatus('success');
        setMessage('Thanks for joining! We\'ll be in touch soon.');
        setEmail('');
      } else {
        setStatus('error');
        setMessage(data.error || 'Something went wrong. Please try again.');
      }
    } catch (error) {
      setStatus('error');
      setMessage('Network error. Please try again.');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-green-50 to-white">
      {/* Navigation */}
      <nav className="border-b bg-white/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="text-2xl font-bold" style={{ color: COLORS.primary[700] }}>
                {BRAND.name}
              </span>
              <span className="text-sm text-gray-500 font-medium">.ai</span>
            </div>
            <Link href="/gate" className="text-sm text-gray-600 hover:text-gray-900">
              Admin
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="container mx-auto px-6 py-24">
        <div className="max-w-4xl mx-auto text-center">
          <div className="inline-block mb-6 px-4 py-2 bg-green-100 text-green-800 rounded-full text-sm font-medium">
            {BRAND.tagline}
          </div>

          <h1 className="text-5xl md:text-7xl font-bold mb-6" style={{ color: COLORS.primary[900] }}>
            Your Video Library,{' '}
            <span style={{
              background: GRADIENTS.accent,
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text',
            }}>
              Instantly Searchable
            </span>
          </h1>

          <p className="text-xl text-gray-600 mb-12 max-w-2xl mx-auto leading-relaxed">
            {FEATURES.subheadline}
          </p>

          {/* Stats */}
          <div className="flex justify-center gap-12 mb-12">
            {FEATURES.stats.map((stat) => (
              <div key={stat.label}>
                <div className="text-3xl font-bold" style={{ color: COLORS.primary[600] }}>
                  {stat.value}
                </div>
                <div className="text-sm text-gray-600">{stat.label}</div>
              </div>
            ))}
          </div>

          {/* Coming Soon Badge */}
          <div className="inline-block px-8 py-4 bg-white rounded-2xl shadow-lg border-2" style={{ borderColor: COLORS.primary[200] }}>
            <div className="text-2xl font-semibold mb-2" style={{ color: COLORS.primary[700] }}>
              Coming Soon
            </div>
            <p className="text-gray-600">
              Transform your video archives into an intelligent, searchable database.
            </p>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="container mx-auto px-6 py-24 bg-white">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-4xl font-bold text-center mb-4" style={{ color: COLORS.primary[900] }}>
            {FEATURES.headline}
          </h2>
          <p className="text-xl text-gray-600 text-center mb-16 max-w-3xl mx-auto">
            From bulk uploads to AI-powered search that understands context, emotion, and meaning.
          </p>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {FEATURES.core.map((feature) => (
              <div
                key={feature.title}
                className="p-6 rounded-xl border-2 hover:shadow-lg transition-shadow"
                style={{ borderColor: COLORS.primary[100] }}
              >
                <div
                  className="w-12 h-12 rounded-lg flex items-center justify-center mb-4"
                  style={{ background: GRADIENTS.hero }}
                >
                  <div className="w-6 h-6 rounded-full" style={{ backgroundColor: COLORS.primary[500] }} />
                </div>
                <h3 className="text-xl font-semibold mb-2" style={{ color: COLORS.primary[900] }}>
                  {feature.title}
                </h3>
                <p className="text-gray-600">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA / Waitlist Section */}
      <section
        className="py-24"
        style={{ background: GRADIENTS.primary }}
      >
        <div className="container mx-auto px-6 text-center">
          <h2 className="text-4xl font-bold text-white mb-6">
            Join the Waitlist
          </h2>
          <p className="text-xl text-green-50 mb-8 max-w-2xl mx-auto">
            Be the first to know when Haiya.ai launches. Get early access to transform your video library into an intelligent search engine.
          </p>
          <form onSubmit={handleWaitlistSubmit} className="max-w-md mx-auto">
            <div className="flex gap-3 mb-4">
              <input
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="flex-1 px-6 py-4 rounded-lg text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-white"
                required
                disabled={status === 'loading'}
              />
              <button
                type="submit"
                disabled={status === 'loading'}
                className="px-8 py-4 bg-white text-green-700 font-semibold rounded-lg hover:bg-green-50 transition-colors disabled:opacity-50"
              >
                {status === 'loading' ? 'Joining...' : 'Join Waitlist'}
              </button>
            </div>
            {message && (
              <p className={`text-sm ${status === 'success' ? 'text-green-100' : 'text-red-200'}`}>
                {message}
              </p>
            )}
          </form>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t bg-gray-50">
        <div className="container mx-auto px-6 py-12">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="text-gray-600">
              © 2026 {BRAND.fullName}. All rights reserved.
            </div>
            <div className="flex gap-6">
              <Link href="/gate" className="text-gray-600 hover:text-gray-900 text-sm">
                Admin Login
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
