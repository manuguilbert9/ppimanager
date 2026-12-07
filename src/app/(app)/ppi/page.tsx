
'use client';

import { useState, useEffect } from 'react';
import { PageHeader } from '@/components/page-header';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { getPpis } from '@/lib/ppi-repository';
import { useAuth } from '@/hooks/use-auth';
import type { Ppi } from '@/types';
import { PpiStatusChanger } from './ppi-status-changer';
import { ExportPpiButton } from './export-ppi-button';
import { Loader2 } from 'lucide-react';

const PpiSection = ({
  title,
  description,
  ppis,
  onStatusChange,
}: {
  title: string;
  description: string;
  ppis: Ppi[];
  onStatusChange: () => void;
}) => {
  if (ppis.length === 0) {
    return null;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <Table responsive aria-label={title}>
          <TableHeader>
            <TableRow>
              <TableHead>Élève</TableHead>
              <TableHead>Statut</TableHead>
              <TableHead>Dernière mise à jour</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {ppis.map((ppi: Ppi) => (
              <TableRow key={ppi.id}>
                <TableCell className="font-medium">{ppi.studentName}</TableCell>
                <TableCell mobileLabel="Statut">
                  <PpiStatusChanger ppi={ppi} onStatusChanged={onStatusChange} />
                </TableCell>
                <TableCell mobileLabel="Dernière mise à jour">{ppi.lastUpdate || '—'}</TableCell>
                <TableCell className="text-right">
                    <div className="flex flex-wrap items-center gap-2 md:justify-end">
                        <Button variant="outline" size="sm" asChild>
                            <Link href={`/ppi/${ppi.studentId}`}>Voir le PPI</Link>
                        </Button>
                        {(ppi.status === 'validated' || ppi.status === 'archived') && <ExportPpiButton studentId={ppi.studentId} />}
                    </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
};

export default function PpiPage() {
  const { user } = useAuth();
  const [ppis, setPpis] = useState<Ppi[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchPpis = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const data = await getPpis(user.uid);
      setPpis(data);
    } catch (error) {
      console.error("Failed to fetch PPIs:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPpis();
  }, []);

  if (loading) {
    return (
        <div className="flex h-full w-full items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin" />
        </div>
    );
  }

  const draftPpis = ppis.filter((p) => p.status === 'draft');
  const validatedPpis = ppis.filter((p) => p.status === 'validated');
  const archivedPpis = ppis.filter((p) => p.status === 'archived');

  return (
    <>
      <PageHeader
        title="Gestion des Projets Pédagogiques Individualisés (PPI)"
        description="Créez, mettez à jour et gérez tous les PPI des élèves."
      />
      <div className="space-y-8">
        <PpiSection
          title="Brouillons"
          description="Les PPI en cours de rédaction ou de modification."
          ppis={draftPpis}
          onStatusChange={fetchPpis}
        />
        <PpiSection
          title="Validés"
          description="Les PPI validés et actuellement en application."
          ppis={validatedPpis}
          onStatusChange={fetchPpis}
        />
        <PpiSection
          title="Archivés"
          description="Les PPI des années précédentes ou des élèves sortis."
          ppis={archivedPpis}
          onStatusChange={fetchPpis}
        />
      </div>
    </>
  );
}
