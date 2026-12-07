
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
import { getClasses } from '@/lib/classes-repository';
import { useAuth } from '@/hooks/use-auth';
import type { Classe } from '@/types';
import { AddClasseForm } from './add-classe-form';
import { ClasseActions } from './classe-actions';
import { Loader2 } from 'lucide-react';

export default function ClassesPage() {
  const { user } = useAuth();
  const [classes, setClasses] = useState<Classe[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchClasses = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const data = await getClasses(user.uid);
      setClasses(data);
    } catch (error) {
      console.error("Failed to fetch classes:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchClasses();
  }, []);


  return (
    <>
      <PageHeader
        title="Gestion des classes"
        description="Gérez les classes de votre établissement."
      >
        <AddClasseForm onClasseAdded={fetchClasses} />
      </PageHeader>

      <Card>
        <CardHeader>
          <CardTitle>Liste des classes</CardTitle>
          <CardDescription>
            Une liste de toutes les classes de votre établissement.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center items-center py-10">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
          ) : (
            <Table responsive aria-label="Liste des classes">
              <TableHeader>
                <TableRow>
                  <TableHead>Nom</TableHead>
                  <TableHead>Enseignant</TableHead>
                  <TableHead>
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {classes.map((classe: Classe) => (
                  <TableRow key={classe.id}>
                    <TableCell className="font-medium">
                        {classe.name}
                    </TableCell>
                    <TableCell mobileLabel="Enseignant">
                        {classe.teacherName || '—'}
                    </TableCell>
                    <TableCell mobileLabel="Actions">
                      <div className="flex md:justify-end">
                        <ClasseActions classe={classe} />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </>
  );
}
