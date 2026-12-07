import { ArrowDown, ArrowUp } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function ReorderButtons({ label, moveUp, moveDown }: { label: string; moveUp?: () => void; moveDown?: () => void }) {
  if (!moveUp && !moveDown) return null;

  return <div className="flex items-center gap-1 md:hidden">
    <Button type="button" size="icon" variant="outline" aria-label={`Monter ${label}`} disabled={!moveUp} onClick={moveUp}>
      <ArrowUp />
    </Button>
    <Button type="button" size="icon" variant="outline" aria-label={`Descendre ${label}`} disabled={!moveDown} onClick={moveDown}>
      <ArrowDown />
    </Button>
  </div>;
}
