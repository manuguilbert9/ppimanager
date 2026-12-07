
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
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { getGroups, deleteGroup } from '@/lib/groups-repository';
import { useAuth } from '@/hooks/use-auth';
import type { Group } from '@/types';
import { Loader2, Trash2, FileDown, User, Calendar, PlusCircle, Edit } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { useToast } from '@/hooks/use-toast';
import { generateGroupDocx } from '@/lib/group-docx-exporter';
import { GroupForm } from './group-form';

export default function GroupsPage() {
  const { user } = useAuth();
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [exportingId, setExportingId] = useState<string | null>(null);

  const fetchGroups = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const data = await getGroups(user.uid);
      setGroups(data);
    } catch (error) {
      console.error("Failed to fetch groups:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGroups();
  }, []);

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await deleteGroup(id);
      toast({
        title: 'Groupe supprimé',
        description: 'Le groupe de travail a été supprimé avec succès.',
      });
      fetchGroups();
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Erreur',
        description: 'Une erreur est survenue lors de la suppression du groupe.',
      });
    } finally {
      setDeletingId(null);
    }
  };
  
  const handleExport = async (group: Group) => {
    setExportingId(group.id);
    try {
        const blob = await generateGroupDocx(group);
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = "Groupe.docx";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
    } catch (error) {
        console.error(error);
        toast({
            variant: 'destructive',
            title: "Erreur lors de l'exportation",
            description: "Une erreur est survenue. Veuillez réessayer.",
        });
    } finally {
        setExportingId(null);
    }
  }

  return (
    <>
      <PageHeader
        title="Groupes de travail sauvegardés"
        description="Gérez et exportez les groupes de travail créés à partir des suggestions de l'IA."
      >
        <GroupForm onSuccess={fetchGroups}>
            <Button>
                <PlusCircle className="mr-2 h-4 w-4" />
                Ajouter un groupe
            </Button>
        </GroupForm>
      </PageHeader>

      {loading ? (
        <div className="flex h-full w-full items-center justify-center py-10">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      ) : groups.length === 0 ? (
        <Card>
          <CardContent className="pt-6 text-center text-muted-foreground">
            <p>Aucun groupe de travail sauvegardé pour le moment.</p>
            <Button asChild variant="link">
              <Link href="/pilotage">Analyser les objectifs pour créer des groupes</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="max-md:p-3 md:p-0">
            <Table responsive aria-label="Groupes de travail">
              <TableHeader>
                <TableRow>
                  <TableHead>Titre du groupe</TableHead>
                  <TableHead>Nombre d'élèves</TableHead>
                  <TableHead>Date de création</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {groups.map((group) => {
                  const isDeleting = deletingId === group.id;
                  const isExporting = exportingId === group.id;
                  return (
                    <TableRow key={group.id}>
                      <TableCell className="font-medium">
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button type="button" variant="link" className="justify-start px-0 text-left text-base font-semibold md:whitespace-normal">
                                  {group.groupTitle}
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-80">
                                <div className="grid gap-4">
                                    <div className="space-y-2">
                                        <h4 className="font-medium leading-none">{group.groupTitle}</h4>
                                        <p className="text-sm text-muted-foreground">
                                            {group.rationale}
                                        </p>
                                    </div>
                                    <div className="space-y-2">
                                        <h5 className="font-medium leading-none text-sm">Élèves</h5>
                                        <ul className="space-y-2">
                                            {group.students.map(student => (
                                                <li key={student.id} className="text-sm">
                                                    <div className="font-semibold flex items-center gap-1.5">
                                                        <User className="h-3 w-3" /> {student.name}
                                                    </div>
                                                    <p className="pl-5 text-muted-foreground text-xs italic">
                                                        {student.objectiveTitle}
                                                    </p>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                </div>
                            </PopoverContent>
                        </Popover>
                      </TableCell>
                      <TableCell mobileLabel="Élèves">{group.students.length}</TableCell>
                      <TableCell mobileLabel="Création">{group.createdAt}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex flex-wrap items-center gap-2 md:justify-end">
                             <GroupForm group={group} onSuccess={fetchGroups}>
                                <Button variant="outline" size="sm">
                                    <Edit className="mr-2 h-4 w-4" /> Modifier
                                </Button>
                            </GroupForm>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleExport(group)}
                                disabled={isExporting}
                            >
                                {isExporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileDown className="mr-2 h-4 w-4" />}
                                Exporter
                            </Button>
                            <Button
                                variant="destructive"
                                size="sm"
                                onClick={() => handleDelete(group.id)}
                                disabled={isDeleting}
                            >
                                {isDeleting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />}
                                Supprimer
                            </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </>
  );
}
