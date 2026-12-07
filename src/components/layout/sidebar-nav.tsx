
'use client';

import { useState, useEffect } from 'react';
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  useSidebar,
} from '@/components/ui/sidebar';
import { FileText, LayoutDashboard, Library, Settings, Users, School, ClipboardList, Group as GroupIcon, Maximize, Minimize } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function SidebarNav() {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();
  const [isPilotageOpen, setIsPilotageOpen] = useState(pathname.startsWith('/pilotage') || pathname.startsWith('/groups'));
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const toggleFullScreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      }
    }
  };

  const isActive = (path: string, exact: boolean = false) => {
    if (exact) {
      return pathname === path;
    }
    return pathname.startsWith(path);
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-2 p-2" onClick={event => {
      if (event.target instanceof Element && event.target.closest('a[href]')) setOpenMobile(false);
    }}>
    <SidebarMenu className="flex-1">
      <SidebarMenuItem>
        <SidebarMenuButton asChild isActive={isActive('/dashboard', true)} tooltip="Tableau de bord">
          <Link href="/dashboard">
            <LayoutDashboard />
            Tableau de bord
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
       <SidebarMenuItem>
        <SidebarMenuButton 
            isActive={isActive('/pilotage') || isActive('/groups')} 
            tooltip="Pilotage"
            aria-expanded={isPilotageOpen}
            onClick={() => setIsPilotageOpen(prev => !prev)}
        >
            <ClipboardList />
            Pilotage
        </SidebarMenuButton>
        {isPilotageOpen && (
             <SidebarMenuSub>
                <li>
                    <SidebarMenuSubButton asChild isActive={isActive('/pilotage', true)}>
                        <Link href="/pilotage">Suggestions IA</Link>
                    </SidebarMenuSubButton>
                </li>
                <li>
                     <SidebarMenuSubButton asChild isActive={isActive('/groups')}>
                        <Link href="/groups">Groupes de travail</Link>
                    </SidebarMenuSubButton>
                </li>
             </SidebarMenuSub>
        )}
      </SidebarMenuItem>
      <SidebarMenuItem>
        <SidebarMenuButton asChild isActive={isActive('/students')} tooltip="Élèves">
          <Link href="/students">
            <Users />
            Élèves
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
       <SidebarMenuItem>
        <SidebarMenuButton asChild isActive={isActive('/classes')} tooltip="Classes">
          <Link href="/classes">
            <School />
            Classes
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
      <SidebarMenuItem>
        <SidebarMenuButton asChild isActive={isActive('/ppi')} tooltip="PPI">
          <Link href="/ppi">
            <FileText />
            PPI
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
      <SidebarMenuItem>
        <SidebarMenuButton asChild isActive={isActive('/library')} tooltip="Bibliothèque">
          <Link href="/library">
            <Library />
            Bibliothèque
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
      <SidebarMenuItem>
        <SidebarMenuButton asChild isActive={isActive('/settings')} tooltip="Paramètres">
          <Link href="/settings">
            <Settings />
            Paramètres
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>

    <SidebarMenu className="hidden md:flex">
<SidebarMenuItem>
            <SidebarMenuButton onClick={toggleFullScreen} tooltip={isFullscreen ? "Quitter le mode plein écran" : "Passer en mode plein écran"}>
                {isFullscreen ? <Minimize /> : <Maximize />}
                {isFullscreen ? "Plein écran" : "Plein écran"}
            </SidebarMenuButton>
        </SidebarMenuItem>
    </SidebarMenu>
    </div>
  );
}

