'use client';

import { useState } from 'react';
import { Plus, Loader2, Users, MapPin, Package, Lightbulb } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useEntities, type Entity } from '@/lib/hooks/use-entities';
import type { EntityType } from '@/lib/types/database';

const ENTITY_TYPES: { value: EntityType; label: string; icon: React.ReactNode }[] = [
  { value: 'PERSON', label: 'Person', icon: <Users className="h-4 w-4" /> },
  { value: 'LOCATION', label: 'Location', icon: <MapPin className="h-4 w-4" /> },
  { value: 'OBJECT', label: 'Object', icon: <Package className="h-4 w-4" /> },
  { value: 'CONCEPT', label: 'Concept', icon: <Lightbulb className="h-4 w-4" /> },
];

export default function EntitiesPage() {
  const [typeFilter, setTypeFilter] = useState<EntityType | 'all'>('all');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingEntity, setEditingEntity] = useState<Entity | null>(null);
  const { entities, loading, error, refetch } = useEntities(typeFilter);

  const [formData, setFormData] = useState({
    name: '',
    type: 'PERSON' as EntityType,
    description: '',
    aliases: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const url = editingEntity ? `/api/entities/${editingEntity.id}` : '/api/entities';
    const method = editingEntity ? 'PATCH' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          aliases: formData.aliases.split(',').map(a => a.trim()).filter(Boolean),
        }),
      });

      if (!res.ok) throw new Error('Failed to save entity');

      setIsDialogOpen(false);
      setEditingEntity(null);
      setFormData({ name: '', type: 'PERSON', description: '', aliases: '' });
      refetch();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to save entity');
    }
  };

  const handleEdit = (entity: Entity) => {
    setEditingEntity(entity);
    setFormData({
      name: entity.name,
      type: entity.type,
      description: entity.description || '',
      aliases: entity.aliases.join(', '),
    });
    setIsDialogOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this entity?')) return;

    try {
      const res = await fetch(`/api/entities/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete');
      refetch();
    } catch (err) {
      alert('Failed to delete entity');
    }
  };

  return (
    <div className="container py-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold">Cast List</h1>
          <p className="text-muted-foreground mt-2">Manage people, places, and concepts</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => { setEditingEntity(null); setFormData({ name: '', type: 'PERSON', description: '', aliases: '' }); }}>
              <Plus className="h-4 w-4 mr-2" />
              Add Entity
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingEntity ? 'Edit' : 'Add'} Entity</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="name">Name *</Label>
                <Input id="name" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} required />
              </div>
              <div>
                <Label htmlFor="type">Type *</Label>
                <Select value={formData.type} onValueChange={(value) => setFormData({ ...formData, type: value as EntityType })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ENTITY_TYPES.map((t) => (
                      <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="description">Description</Label>
                <Input id="description" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="aliases">Aliases (comma-separated)</Label>
                <Input id="aliases" value={formData.aliases} onChange={(e) => setFormData({ ...formData, aliases: e.target.value })} placeholder="e.g., Bob, Robert" />
              </div>
              <div className="flex gap-2">
                <Button type="submit" className="flex-1">Save</Button>
                <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex gap-2 mb-6">
        <Button variant={typeFilter === 'all' ? 'default' : 'outline'} onClick={() => setTypeFilter('all')}>All</Button>
        {ENTITY_TYPES.map((t) => (
          <Button key={t.value} variant={typeFilter === t.value ? 'default' : 'outline'} onClick={() => setTypeFilter(t.value)}>
            {t.icon} <span className="ml-2">{t.label}</span>
          </Button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      ) : error ? (
        <Card><CardContent className="py-8 text-center text-destructive">{error}</CardContent></Card>
      ) : entities.length === 0 ? (
        <Card><CardContent className="py-16 text-center"><p className="text-muted-foreground">No entities found. Add your first entity to get started.</p></CardContent></Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {entities.map((entity) => (
            <Card key={entity.id} className="hover:border-primary transition-colors">
              <CardContent className="p-4">
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center gap-2">
                    {ENTITY_TYPES.find(t => t.value === entity.type)?.icon}
                    <h3 className="font-semibold">{entity.name}</h3>
                  </div>
                  <Badge variant="outline">{entity.type}</Badge>
                </div>
                {entity.description && <p className="text-sm text-muted-foreground mb-2">{entity.description}</p>}
                {entity.aliases.length > 0 && (
                  <div className="flex flex-wrap gap-1 mb-3">
                    {entity.aliases.map((alias) => (
                      <Badge key={alias} variant="secondary" className="text-xs">{alias}</Badge>
                    ))}
                  </div>
                )}
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => handleEdit(entity)}>Edit</Button>
                  <Button size="sm" variant="destructive" onClick={() => handleDelete(entity.id)}>Delete</Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
