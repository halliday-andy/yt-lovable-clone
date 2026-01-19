import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Video, Clock, Users, Search } from 'lucide-react';

const stats = [
  {
    title: 'Total Videos',
    value: '0',
    icon: Video,
    description: 'Videos uploaded',
  },
  {
    title: 'Total Duration',
    value: '0h',
    icon: Clock,
    description: 'Hours of content',
  },
  {
    title: 'Entities',
    value: '0',
    icon: Users,
    description: 'People & places',
  },
  {
    title: 'Atoms',
    value: '0',
    icon: Search,
    description: 'Searchable moments',
  },
];

export function StatsCards() {
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {stats.map((stat) => (
        <Card key={stat.title}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{stat.title}</CardTitle>
            <stat.icon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stat.value}</div>
            <p className="text-xs text-muted-foreground">{stat.description}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
