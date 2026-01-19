import { StatsCards } from '@/components/dashboard/stats-cards';
import { RecentVideos } from '@/components/dashboard/recent-videos';
import { ProcessingQueue } from '@/components/dashboard/processing-queue';
import { Button } from '@/components/ui/button';
import { Upload } from 'lucide-react';
import Link from 'next/link';

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <Button asChild>
          <Link href="/upload">
            <Upload className="mr-2 h-4 w-4" />
            Upload Videos
          </Link>
        </Button>
      </div>

      <StatsCards />

      <div className="grid gap-6 lg:grid-cols-2">
        <RecentVideos />
        <ProcessingQueue />
      </div>
    </div>
  );
}
