
'use client';

import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Notebook } from 'lucide-react';
import { NotesForm } from './notes-form';

export function PpiNotesDrawer() {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="md:fixed md:bottom-6 md:right-6 md:z-40 md:h-14 md:w-14 md:rounded-full md:p-0 md:shadow-lg"
        >
          <Notebook className="h-6 w-6" />
          <span className="md:sr-only">Notes</span>
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full sm:max-w-2xl flex flex-col">
        <SheetHeader>
          <SheetTitle>Notes de suivi</SheetTitle>
          <SheetDescription>
            Enregistrez le PPI après avoir fermé les notes pour conserver vos modifications.
          </SheetDescription>
        </SheetHeader>
        <div className="flex-1 py-4 min-h-0">
          <NotesForm />
        </div>
      </SheetContent>
    </Sheet>
  );
}
