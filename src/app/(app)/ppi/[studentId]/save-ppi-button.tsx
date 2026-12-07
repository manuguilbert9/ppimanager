
'use client';

import { Button } from '@/components/ui/button';
import { Loader2, Save } from 'lucide-react';

interface SavePpiButtonProps {
  isDirty: boolean;
  isSubmitting: boolean;
}

export function SavePpiButton({ isDirty, isSubmitting }: SavePpiButtonProps) {
  if (!isDirty) {
    return null;
  }

  return (
    <div className="sticky bottom-0 z-10 rounded-t-lg border bg-background/95 p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur md:fixed md:bottom-6 md:right-24 md:z-40 md:border-0 md:bg-transparent md:p-0">
       <Button
            type="submit"
            size="lg"
            className="w-full md:shadow-lg"
            disabled={isSubmitting}
        >
            {isSubmitting ? (
                <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Enregistrement...
                </>
            ) : (
                <>
                    <Save className="mr-2 h-4 w-4" />
                    Enregistrer les modifications
                </>
            )}
       </Button>
    </div>
  );
}
