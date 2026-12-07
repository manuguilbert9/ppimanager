
'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { updatePpiStatus } from '@/lib/ppi-repository';
import { duplicatePpi } from '@/lib/students-repository';
import { useAuth } from '@/hooks/use-auth';
import type { Ppi, PpiStatus } from '@/types';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { ChevronDown, Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

const statusConfig: Record<PpiStatus, { variant: 'default' | 'secondary' | 'outline' | 'destructive', text: string }> = {
  draft: {
    variant: 'secondary',
    text: 'Brouillon',
  },
  validated: {
    variant: 'default',
    text: 'Validé',
  },
  archived: {
    variant: 'outline',
    text: 'Archivé',
  },
  to_create: {
    variant: 'destructive',
    text: 'À créer',
  },
};


export function PpiStatusChanger({ ppi, onStatusChanged, as, children, className }: { ppi: Ppi; onStatusChanged: () => void; as?: 'button'; children?: React.ReactNode, className?: string; }) {
  const { user } = useAuth();
  const [isUpdating, setIsUpdating] = useState(false);
  const { toast } = useToast();
  const router = useRouter();

  const handleStatusChange = async (newStatus: PpiStatus) => {
    setIsUpdating(true);
    try {
      await updatePpiStatus(ppi.studentId, newStatus);
      toast({
        title: 'Statut mis à jour',
        description: `Le statut du PPI de ${ppi.studentName} est maintenant "${statusConfig[newStatus].text}".`,
      });
      onStatusChanged();
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Erreur',
        description: 'Une erreur est survenue lors de la mise à jour du statut.',
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDuplicate = async () => {
    setIsUpdating(true);
    try {
      await duplicatePpi(ppi.studentId, user!.uid);
      toast({
        title: 'Nouveau PPI créé',
        description: `Un nouveau brouillon de PPI a été créé pour ${ppi.studentName}.`,
      });
      router.push('/ppi'); // Redirect to PPI list after duplication
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Erreur',
        description: 'Une erreur est survenue lors de la duplication du PPI.',
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const currentStatus = ppi.status;
  const config = statusConfig[currentStatus];
  
  if (currentStatus === 'to_create') {
    return (
      <AlertDialog>
        <AlertDialogTrigger asChild>
           <Button variant={config.variant} size="sm" className={className} type="button">
             {config.text}
           </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Créer le PPI de {ppi.studentName} ?</AlertDialogTitle>
            <AlertDialogDescription>
              Cela va initialiser le PPI de l'élève en tant que brouillon. Vous pourrez ensuite le modifier.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={() => handleStatusChange('draft')} disabled={isUpdating}>
              {isUpdating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Commencer la rédaction
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    );
  }

  const triggerContent = as === 'button' ? (
    <Button variant="outline" size="lg" className={cn("shadow-lg", className)} disabled={isUpdating} type="button">
        {isUpdating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        Statut : {config.text}
    </Button>
    ) : (
    <Button variant={config.variant} size="sm" className={className} disabled={isUpdating} type="button">
        {isUpdating && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
        {config.text} <ChevronDown />
    </Button>
  );


  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild disabled={isUpdating}>
        {triggerContent}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {Object.entries(statusConfig).filter(([statusKey]) => statusKey !== 'to_create').map(([statusKey, statusValue]) => (
          <DropdownMenuItem
            key={statusKey}
            disabled={currentStatus === statusKey || isUpdating}
            onSelect={() => handleStatusChange(statusKey as PpiStatus)}
          >
            Passer à "{statusValue.text}"
          </DropdownMenuItem>
        ))}
        {currentStatus === 'archived' && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              disabled={isUpdating}
              onSelect={handleDuplicate}
            >
              Créer un nouveau PPI
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
