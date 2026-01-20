import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { BRAND, FEATURES, GRADIENTS, COLORS } from '@/lib/constants/brand';

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-green-50 to-white">
      {/* Navigation */}
      <nav className="border-b bg-white/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {/* Logo will go here */}
              <span className="text-2xl font-bold" style={{ color: COLORS.primary[700] }}>
                {BRAND.name}
              </span>
              <span className="text-sm text-gray-500 font-medium">.ai</span>
            </div>
            <Link href="/admin" className="text-sm text-gray-600 hover:text-gray-900">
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
            Make Every Email Feel Like a{' '}
            <span style={{
              background: GRADIENTS.accent,
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text',
            }}>
              Warm Hello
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
              Join sales reps generating emails that feel like warm conversations.
            </p>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="container mx-auto px-6 py-24 bg-white">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-4xl font-bold text-center mb-4" style={{ color: COLORS.primary[900] }}>
            Everything You Need to Say Hi Smarter
          </h2>
          <p className="text-xl text-gray-600 text-center mb-16 max-w-3xl mx-auto">
            From deep research to warm, personalized emails that feel like they were written just for them.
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

      {/* CTA Section */}
      <section
        className="py-24"
        style={{ background: GRADIENTS.primary }}
      >
        <div className="container mx-auto px-6 text-center">
          <h2 className="text-4xl font-bold text-white mb-6">
            Ready to Make Every Hello Count?
          </h2>
          <p className="text-xl text-green-50 mb-8 max-w-2xl mx-auto">
            Join sales reps generating emails that feel like warm conversations. From prospect list to personal email in minutes.
          </p>
          <div className="text-green-100 text-lg font-medium">
            Launching Soon • Stay Tuned
          </div>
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
              <Link href="/admin" className="text-gray-600 hover:text-gray-900 text-sm">
                Admin Login
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
