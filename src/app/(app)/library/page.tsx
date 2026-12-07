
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { getAllLibraryItems } from '@/lib/library-repository';
import { useAuth } from '@/hooks/use-auth';
import type { LibraryItem } from '@/types';
import { Loader2 } from 'lucide-react';

const LibraryContent = ({ items }: { items: LibraryItem[] }) => (
  <ul>
    {items.map((item) => (
      <li key={item.id} className="p-2 border-b">
        {item.text}
      </li>
    ))}
    {items.length === 0 && <p className="text-muted-foreground p-2">Aucun élément dans cette catégorie pour le moment.</p>}
  </ul>
);

interface LibraryCategory {
  key: LibraryItem['category'];
  label: string;
  title?: string;
  description: string;
}

const categoryGroups: { title: string; categories: LibraryCategory[] }[] = [
  { title: "Profil de l'élève", categories: [
    { key: "disabilityNatures", label: "Diagnostics", description: "Diagnostics réutilisables." },
    { key: "associatedDisorders", label: "Troubles associés", description: "Troubles associés réutilisables." },
    { key: "medicalNeeds", label: "Besoins médicaux", description: "Besoins médicaux réutilisables." },
    { key: "equipment", label: "Équipements", description: "Équipements réutilisables." },
    { key: "hobbies", label: "Centres d'intérêt", description: "Centres d'intérêt réutilisables." },
  ] },
  { title: "Points forts", categories: [
    { key: "academicSkills", label: "Compétences acquises", description: "Compétences acquises réutilisables." },
    { key: "cognitiveStrengths", label: "Forces cognitives", title: "Forces cognitives et comportementales", description: "Forces cognitives réutilisables." },
    { key: "socialSkills", label: "Habiletés sociales", title: "Habiletés sociales et communicationnelles", description: "Habiletés sociales réutilisables." },
    { key: "exploitableInterests", label: "Intérêts exploitables", title: "Intérêts spécifiques exploitables", description: "Intérêts spécifiques réutilisables." },
  ] },
  { title: "Difficultés", categories: [
    { key: "cognitiveDifficulties", label: "Difficultés cognitives", description: "Difficultés cognitives réutilisables." },
    { key: "schoolDifficulties", label: "Difficultés scolaires", description: "Difficultés scolaires réutilisables." },
    { key: "motorDifficulties", label: "Difficultés motrices", title: "Difficultés motrices et fonctionnelles", description: "Difficultés motrices et fonctionnelles réutilisables." },
    { key: "socioEmotionalDifficulties", label: "Difficultés socio-émotionnelles", title: "Difficultés socio-émotionnelles ou comportementales", description: "Difficultés socio-émotionnelles ou comportementales réutilisables." },
    { key: "disabilityConstraints", label: "Contraintes du handicap", title: "Contraintes liées au handicap", description: "Contraintes liées au handicap réutilisables." },
  ] },
  { title: "Besoins", categories: [
    { key: "pedagogicalAccommodations", label: "Aménagements pédagogiques", description: "Liste des aménagements pédagogiques réutilisables." },
    { key: "humanAssistance", label: "Aide humaine", description: "Liste des types d'aide humaine réutilisables." },
    { key: "compensatoryTools", label: "Outils de compensation", description: "Liste des outils de compensation réutilisables." },
    { key: "specialEducationalApproach", label: "Approche éducative", title: "Approche éducative particulière", description: "Liste des approches éducatives réutilisables." },
    { key: "complementaryCare", label: "Soins et rééducations", title: "Soins ou rééducations complémentaires", description: "Liste des soins ou rééducations réutilisables." },
  ] },
  { title: "Objectifs du PPI", categories: [
    { key: "objectives", label: "Objectifs", description: "Objectifs communs pouvant être assignés aux élèves." },
    { key: "adaptations", label: "Moyens et Adaptations", description: "Moyens et adaptations communs pouvant être assignés aux élèves." },
    { key: "indicators", label: "Indicateurs", description: "Indicateurs communs pour le suivi des objectifs." },
  ] },
];

export default function LibraryPage() {
  const { user } = useAuth();
  const [libraryItems, setLibraryItems] = useState<LibraryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState<LibraryItem['category']>('pedagogicalAccommodations');

  useEffect(() => {
    const fetchData = async () => {
      if (!user) return;
      try {
        const items = await getAllLibraryItems(user.uid);
        setLibraryItems(items);
      } catch (error) {
        console.error("Failed to fetch library items:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [user]);

  const getItemsByCategory = (category: LibraryItem['category']) => {
    return libraryItems.filter(item => item.category === category);
  }

  if (loading) {
    return (
        <div className="flex h-full w-full items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin" />
        </div>
    );
  }

  return (
    <>
      <PageHeader
        title="Gestion de la bibliothèque"
        description="Centralisez les éléments réutilisables pour une insertion rapide dans les PPI."
      />
      <div className="mb-4 text-sm font-medium md:hidden">
        <label htmlFor="library-category">Catégorie</label>
        <select id="library-category" className="mt-1 min-h-11 w-full rounded-md border bg-background px-2 text-base" value={category}
          onChange={event => {
            const selected = categoryGroups.flatMap(group => group.categories).find(item => item.key === event.target.value);
            if (selected) setCategory(selected.key);
          }}>
          {categoryGroups.map(group => <optgroup key={group.title} label={group.title}>
            {group.categories.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}
          </optgroup>)}
        </select>
      </div>
      <Tabs value={category} onValueChange={value => setCategory(value as LibraryItem['category'])} orientation="vertical">
        <div className="grid gap-5 md:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]">
          <TabsList aria-label="Catégories de la bibliothèque" className="hidden h-auto flex-col items-stretch gap-1 self-start p-2 md:flex">
            {categoryGroups.map(group => <div key={group.title} className="grid gap-1 border-b pb-2 last:border-b-0">
              <h2 className="px-2 pt-2 text-sm font-semibold text-muted-foreground">{group.title}</h2>
              {group.categories.map(item => <TabsTrigger key={item.key} value={item.key}
                className="justify-start whitespace-normal text-left">{item.label}</TabsTrigger>)}
            </div>)}
          </TabsList>
          <div className="min-w-0">
            {categoryGroups.flatMap(group => group.categories).map(item => (
              <TabsContent key={item.key} value={item.key} className="mt-0">
                <Card>
                  <CardHeader>
                    <CardTitle>{item.title ?? item.label}</CardTitle>
                    <CardDescription>{item.description}</CardDescription>
                  </CardHeader>
                  <CardContent><LibraryContent items={getItemsByCategory(item.key)} /></CardContent>
                </Card>
              </TabsContent>
            ))}
          </div>
        </div>
      </Tabs>
    </>
  );
}
