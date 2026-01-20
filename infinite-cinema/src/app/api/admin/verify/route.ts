import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';

// Admin password - in production, this should be an environment variable
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'changeme';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { password } = body;

    if (!password) {
      return NextResponse.json({ success: false, error: 'Password required' }, { status: 400 });
    }

    // Verify password
    if (password === ADMIN_PASSWORD) {
      // Generate a simple token (in production, use JWT)
      const token = crypto.randomBytes(32).toString('hex');

      // In production, store this token in Redis or a database with expiration
      // For now, we'll just return it

      return NextResponse.json({
        success: true,
        token,
      });
    } else {
      return NextResponse.json({ success: false, error: 'Invalid password' }, { status: 401 });
    }
  } catch (error) {
    console.error('Admin verify error:', error);
    return NextResponse.json({ success: false, error: 'Authentication failed' }, { status: 500 });
  }
}
