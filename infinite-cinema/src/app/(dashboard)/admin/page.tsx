'use client';

/**
 * Admin Panel (God Mode) - P4-007
 * View all users, videos, and system stats
 */

export default function AdminPage() {
  return (
    <div className="container mx-auto px-4 py-8 space-y-8">
      <div>
        <h1 className="text-4xl font-bold">Admin Panel</h1>
        <p className="text-muted-foreground mt-2">God Mode - System Overview</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-6 border rounded-lg">
          <h3 className="text-lg font-semibold mb-2">Total Users</h3>
          <p className="text-3xl font-bold">-</p>
        </div>
        <div className="p-6 border rounded-lg">
          <h3 className="text-lg font-semibold mb-2">Total Videos</h3>
          <p className="text-3xl font-bold">-</p>
        </div>
        <div className="p-6 border rounded-lg">
          <h3 className="text-lg font-semibold mb-2">Total Atoms</h3>
          <p className="text-3xl font-bold">-</p>
        </div>
      </div>

      <p className="text-sm text-muted-foreground">
        Full admin functionality can be expanded in future iterations.
      </p>
    </div>
  );
}
