'use client';

import Link from 'next/link';
import { Menu } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useSidebar } from '@/components/ui/sidebar';
import { UserNav } from './user-nav';

export function Header() {
  const { openMobile, setOpenMobile } = useSidebar();
  return (
    <header className="sticky top-0 z-10 flex min-h-14 items-center gap-2 border-b bg-background/95 px-3 backdrop-blur-sm md:h-16 md:px-6">
      <Button variant="ghost" type="button" className="shrink-0 px-2.5 md:hidden" aria-haspopup="dialog"
        aria-expanded={openMobile} onClick={() => setOpenMobile(true)}>
        <Menu />
        Menu
      </Button>
      <div className="min-w-0 flex-1">
        <Link href="/dashboard" className="inline-flex min-h-11 items-center px-1 text-base font-semibold md:hidden">PPIManager</Link>
      </div>
      <UserNav />
    </header>
  );
}
