
'use client';

import { format, parse } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Calendar as CalendarIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { normalizeSchoolDate } from '@/lib/school-date';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useIsMobile } from '@/hooks/use-mobile';
import { Calendar } from '@/components/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';

interface DatePickerProps extends Pick<React.ComponentProps<'input'>, 'id' | 'aria-invalid' | 'aria-describedby'> {
  value?: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

export function DatePicker({ value, onChange, placeholder, ...accessibility }: DatePickerProps) {
  const isMobile = useIsMobile();
  const formatted = normalizeSchoolDate(value);
  const date = formatted ? parse(formatted, 'dd/MM/yyyy', new Date()) : undefined;

  if (isMobile) {
    return <Input {...accessibility} type="date"
      value={date ? format(date, 'yyyy-MM-dd') : ''} onChange={event => onChange(normalizeSchoolDate(event.target.value) ?? '')} />;
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          {...accessibility}
          type="button"
          variant={'outline'}
          className={cn(
            'w-full justify-start text-left font-normal',
            !date && 'text-muted-foreground'
          )}
        >
          <CalendarIcon className="mr-2 h-4 w-4" />
          {date ? format(date, 'PPP', { locale: fr }) : <span>{value?.trim() || placeholder || 'Choisir une date'}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0">
        <Calendar
          mode="single"
          selected={date}
          defaultMonth={date}
          onSelect={selected => onChange(selected ? format(selected, 'dd/MM/yyyy') : '')}
          initialFocus
          locale={fr}
        />
      </PopoverContent>
    </Popover>
  );
}
