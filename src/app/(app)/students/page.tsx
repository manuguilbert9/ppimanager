
'use client';

import { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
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
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { getStudents } from '@/lib/students-repository';
import { getClasses } from '@/lib/classes-repository';
import { useAuth } from '@/hooks/use-auth';
import type { Student, Classe, PpiStatus, Ppi } from '@/types';
import { AddStudentForm } from './add-student-form';
import { StudentActions } from './student-actions';
import { Loader2, Upload, FileText } from 'lucide-react';
import { orderBy } from 'lodash';
import { SortableHeader, SortDirection } from './sortable-header';
import { StudentImporter } from './student-importer';
import { Button } from '@/components/ui/button';
import { PpiStatusChanger } from '../ppi/ppi-status-changer';
import { ViewNotesDialog } from './view-notes-dialog';
import { displaySchoolDate, parseSchoolDate } from '@/lib/school-date';

type SortKey = 'name' | 'className' | 'age' | 'ppiStatus' | 'mdphNotificationExpiration' | 'lastUpdate';

const studentSortOptions: { key: SortKey; label: string }[] = [
  { key: 'name', label: 'Nom' }, { key: 'className', label: 'Classe' }, { key: 'age', label: 'Âge' },
  { key: 'ppiStatus', label: 'Statut PPI' }, { key: 'mdphNotificationExpiration', label: 'Fin de notification MDPH' },
  { key: 'lastUpdate', label: 'Dernière mise à jour' },
];

const getAge = (birthDate?: string): number | null => {
    const date = parseSchoolDate(birthDate);
    if (!date || date.year < 1900) return null;
    const today = new Date();
    const monthDifference = today.getMonth() + 1 - date.month;
    const birthdayPending = monthDifference < 0 || (monthDifference === 0 && today.getDate() < date.day);
    const age = today.getFullYear() - date.year - Number(birthdayPending);
    return age >= 0 ? age : null;
};

const dateSortValue = (value?: string) => {
    const date = parseSchoolDate(value);
    return date ? date.year * 10000 + date.month * 100 + date.day : 0;
};

export default function StudentsPage() {
  const { user } = useAuth();
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<Classe[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [createdStudent, setCreatedStudent] = useState<{ id: string; name: string; userId: string }>();
  const [sortConfig, setSortConfig] = useState<{ key: SortKey; direction: SortDirection }>({ key: 'name', direction: 'asc' });
  const [isImporterOpen, setIsImporterOpen] = useState(false);

  const fetchData = async () => {
    if (!user) return;
    setLoading(true);
    setLoadError(false);
    try {
      const classesData = await getClasses(user.uid);
      const studentsData = await getStudents(user.uid, classesData);
      setStudents(studentsData);
      setClasses(classesData);
    } catch (error) {
      setLoadError(true);
      setStudents([]);
      setClasses([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [user]);

  const handleSort = (key: SortKey) => {
    let direction: SortDirection = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const sortedStudents = useMemo(() => {
    if (loading || students.length === 0) return [];

    let data = [...students];

    const sortKeys: (string | ((student: Student) => any))[] = [];
    const sortOrders: ('asc' | 'desc')[] = [sortConfig.direction];

    switch (sortConfig.key) {
        case 'name':
            sortKeys.push('lastName', 'firstName');
            sortOrders.push('asc', 'asc');
            break;
        case 'className':
            sortKeys.push('className', 'lastName', 'firstName');
            sortOrders.push(sortConfig.direction, 'asc', 'asc');
            break;
        case 'age':
            sortKeys.push(student => getAge(student.birthDate) ?? -1);
            break;
        case 'mdphNotificationExpiration':
            sortKeys.push(student => dateSortValue(student.mdphNotificationExpiration));
            break;
        case 'lastUpdate':
            sortKeys.push('lastUpdateTimestamp');
            break;
        default:
            sortKeys.push(sortConfig.key);
            break;
    }

    return orderBy(data, sortKeys, sortOrders);
  }, [students, sortConfig, loading]);
  
  const studentToPpi = (student: Student): Ppi => ({
    id: student.id,
    studentId: student.id,
    studentName: `${student.firstName} ${student.lastName}`,
    lastUpdate: student.lastUpdate,
    status: student.ppiStatus,
  });

  return (
    <>
      <PageHeader
        title="Gestion des élèves"
        description="Gérez les profils des élèves et leurs PPI associés."
      >
        <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setIsImporterOpen(true)}>
                <Upload className="mr-2 h-4 w-4"/>
                Importer des élèves
            </Button>
            <AddStudentForm classes={classes} loadingClasses={loading} onRefreshClasses={fetchData} onStudentAdded={student => {
              setCreatedStudent(student);
              void fetchData();
            }} />
        </div>
      </PageHeader>
      {createdStudent && createdStudent.userId === user?.uid && <div className="flex flex-wrap items-center gap-3 rounded-lg border p-3">
        <p role="status" className="text-sm">La fiche de {createdStudent.name} est enregistrée.</p>
        <Button asChild size="sm"><Link href={`/ppi/${createdStudent.id}`}>Ouvrir son PPI</Link></Button>
      </div>}
      
      <StudentImporter 
        open={isImporterOpen} 
        onOpenChange={setIsImporterOpen} 
        onSuccess={fetchData}
      />

      <Card>
        <CardHeader>
          <CardTitle>Liste des élèves</CardTitle>
          <CardDescription>
            Une liste de tous les élèves du système.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center items-center py-10">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
          ) : loadError ? (
            <div className="space-y-3 py-6" role="alert">
              <p>Impossible de charger les élèves de ce compte.</p>
              <Button variant="outline" onClick={fetchData}>Réessayer</Button>
            </div>
          ) : !students.length ? <p>Aucun élève rattaché à ce compte.</p> : (<>
            <div className="mb-4 flex flex-wrap items-end gap-2 md:hidden">
              <div className="min-w-0 flex-1 text-sm font-medium">
                <label htmlFor="student-sort">Trier les élèves</label>
                <select id="student-sort" className="mt-1 min-h-11 w-full rounded-md border bg-background px-2 text-base" value={sortConfig.key}
                  onChange={event => {
                    const option = studentSortOptions.find(option => option.key === event.target.value);
                    if (option) setSortConfig({ key: option.key, direction: 'asc' });
                  }}>
                  {studentSortOptions.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
                </select>
              </div>
              <Button variant="outline" type="button" aria-label="Inverser l’ordre du tri" onClick={() => handleSort(sortConfig.key)}>
                {sortConfig.direction === 'asc' ? 'Croissant' : 'Décroissant'}
              </Button>
            </div>
            <Table responsive aria-label="Liste des élèves">
              <TableHeader>
                <TableRow>
                  <TableHead>
                    <SortableHeader
                        label="Nom"
                        sortKey="name"
                        currentSort={sortConfig}
                        onSort={handleSort}
                    />
                  </TableHead>
                  <TableHead>
                    <SortableHeader
                        label="Classe"
                        sortKey="className"
                        currentSort={sortConfig}
                        onSort={handleSort}
                    />
                  </TableHead>
                  <TableHead>
                    <SortableHeader
                        label="Âge"
                        sortKey="age"
                        currentSort={sortConfig}
                        onSort={handleSort}
                    />
                  </TableHead>
                  <TableHead>
                    <SortableHeader
                        label="Statut PPI"
                        sortKey="ppiStatus"
                        currentSort={sortConfig}
                        onSort={handleSort}
                    />
                  </TableHead>
                   <TableHead>Notes</TableHead>
                  <TableHead>
                    <SortableHeader
                        label="Fin notif. MDPH"
                        sortKey="mdphNotificationExpiration"
                        currentSort={sortConfig}
                        onSort={handleSort}
                    />
                  </TableHead>
                  <TableHead>
                    <SortableHeader
                        label="Dernière mise à jour"
                        sortKey="lastUpdate"
                        currentSort={sortConfig}
                        onSort={handleSort}
                    />
                  </TableHead>
                  <TableHead>
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedStudents.map((student: Student) => (
                  <TableRow key={student.id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-8 w-8" aria-hidden="true">
                          {student.avatarUrl && <AvatarImage src={student.avatarUrl} alt="" />}
                          <AvatarFallback>
                            {student.firstName?.substring(0, 1)}
                            {student.lastName?.substring(0, 1)}
                          </AvatarFallback>
                        </Avatar>
                        <Link className="inline-flex min-w-0 items-center font-medium text-primary underline-offset-4 hover:underline focus-visible:underline max-md:min-h-11"
                          href={`/ppi/${student.id}`}>{student.firstName} {student.lastName}</Link>
                      </div>
                    </TableCell>
                    <TableCell mobileLabel="Classe">{student.className || '—'}</TableCell>
                    <TableCell mobileLabel="Âge">{getAge(student.birthDate) ?? 'N/A'}</TableCell>
                    <TableCell mobileLabel="Statut PPI">
                      <PpiStatusChanger ppi={studentToPpi(student)} onStatusChanged={fetchData} />
                    </TableCell>
                    <TableCell mobileLabel="Notes">
                      <ViewNotesDialog 
                        studentId={student.id}
                        studentName={`${student.firstName} ${student.lastName}`} 
                        notes={student.notes}
                        onSuccess={fetchData}
                      >
                          <Button variant="ghost" size="icon" aria-label={`Notes de ${student.firstName} ${student.lastName}`}>
                              <FileText className="h-4 w-4" />
                          </Button>
                      </ViewNotesDialog>
                    </TableCell>
                    <TableCell mobileLabel="Fin de notification MDPH">{displaySchoolDate(student.mdphNotificationExpiration) || '—'}</TableCell>
                    <TableCell mobileLabel="Dernière mise à jour">{student.lastUpdate || '—'}</TableCell>
                    <TableCell mobileLabel="Actions">
                      <div className="flex md:justify-end">
                        <StudentActions student={student} classes={classes} />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </>
          )}
        </CardContent>
      </Card>
    </>
  );
}
