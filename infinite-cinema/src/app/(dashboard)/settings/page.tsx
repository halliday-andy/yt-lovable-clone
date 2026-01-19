'use client';

/**
 * User Settings Page - P4-009
 */

import { Button } from '@/components/ui/button';

export default function SettingsPage() {
  return (
    <div className="container mx-auto px-4 py-8 max-w-2xl space-y-8">
      <div>
        <h1 className="text-4xl font-bold">Settings</h1>
        <p className="text-muted-foreground mt-2">Manage your account and preferences</p>
      </div>

      <div className="space-y-6">
        {/* Profile */}
        <div className="space-y-4">
          <h2 className="text-2xl font-semibold">Profile</h2>
          <div className="p-4 border rounded-lg">
            <p className="text-sm text-muted-foreground">
              Profile settings coming soon
            </p>
          </div>
        </div>

        {/* API Keys */}
        <div className="space-y-4">
          <h2 className="text-2xl font-semibold">API Configuration</h2>
          <div className="p-4 border rounded-lg space-y-4">
            <div>
              <label className="text-sm font-medium">Google AI API Key</label>
              <p className="text-xs text-muted-foreground">Configure in environment variables</p>
            </div>
            <div>
              <label className="text-sm font-medium">ElevenLabs API Key</label>
              <p className="text-xs text-muted-foreground">Configure in environment variables</p>
            </div>
            <div>
              <label className="text-sm font-medium">OpenAI API Key</label>
              <p className="text-xs text-muted-foreground">Configure in environment variables</p>
            </div>
          </div>
        </div>

        {/* Storage */}
        <div className="space-y-4">
          <h2 className="text-2xl font-semibold">Storage</h2>
          <div className="p-4 border rounded-lg">
            <p className="text-sm text-muted-foreground">
              Storage usage statistics coming soon
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="pt-4 border-t">
          <Button variant="destructive">Delete Account</Button>
        </div>
      </div>
    </div>
  );
}
