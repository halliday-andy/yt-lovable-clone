'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Video, Clock, Users, Search } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

interface DashboardStats {
  totalVideos: number;
  totalDurationHours: number;
  totalEntities: number;
  totalAtoms: number;
}

export function StatsCards() {
  const [stats, setStats] = useState<DashboardStats>({
    totalVideos: 0,
    totalDurationHours: 0,
    totalEntities: 0,
    totalAtoms: 0,
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function fetchStats() {
      const supabase = createClient();

      try {
        // Fetch all stats in parallel
        const [videosResult, entitiesResult, atomsResult] = await Promise.all([
          supabase
            .from('videos')
            .select('id, duration_seconds'),
          supabase
            .from('entities')
            .select('id', { count: 'exact', head: true }),
          supabase
            .from('atoms')
            .select('id', { count: 'exact', head: true }),
        ]);

        const videos = videosResult.data || [];
        const totalDurationSeconds = videos.reduce(
          (sum, v) => sum + (v.duration_seconds || 0),
          0
        );

        setStats({
          totalVideos: videos.length,
          totalDurationHours: Math.round(totalDurationSeconds / 3600 * 10) / 10,
          totalEntities: entitiesResult.count || 0,
          totalAtoms: atomsResult.count || 0,
        });
      } catch (error) {
        console.error('Error fetching dashboard stats:', error);
      } finally {
        setIsLoading(false);
      }
    }

    fetchStats();
  }, []);

  const formatDuration = (hours: number) => {
    if (hours < 1) {
      const mins = Math.round(hours * 60);
      return `${mins}m`;
    }
    return `${hours}h`;
  };

  const statItems = [
    {
      title: 'Total Videos',
      value: stats.totalVideos.toString(),
      icon: Video,
      description: 'Videos uploaded',
    },
    {
      title: 'Total Duration',
      value: formatDuration(stats.totalDurationHours),
      icon: Clock,
      description: 'Hours of content',
    },
    {
      title: 'Entities',
      value: stats.totalEntities.toString(),
      icon: Users,
      description: 'People & places',
    },
    {
      title: 'Atoms',
      value: stats.totalAtoms.toString(),
      icon: Search,
      description: 'Searchable moments',
    },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {statItems.map((stat) => (
        <Card key={stat.title}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{stat.title}</CardTitle>
            <stat.icon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {isLoading ? (
                <span className="inline-block w-8 h-6 bg-muted animate-pulse rounded" />
              ) : (
                stat.value
              )}
            </div>
            <p className="text-xs text-muted-foreground">{stat.description}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
