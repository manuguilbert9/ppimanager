'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
} from '@/components/ui/card';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import Link from 'next/link';
import { useAuth } from '@/hooks/use-auth';
import { useToast } from '@/hooks/use-toast';
import { ArrowLeft, MailCheck } from 'lucide-react';

const formSchema = z.object({
  email: z.string().trim().email({ message: 'Veuillez saisir une adresse e-mail valide.' }),
});

export default function ForgotPasswordPage() {
  const { resetPassword, loading } = useAuth();
  const { toast } = useToast();
  const [requests, setRequests] = useState(0);
  const [sentTo, setSentTo] = useState('');

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { email: '' },
  });

  async function onSubmit(values: z.infer<typeof formSchema>) {
    try {
      await resetPassword(values.email);
    } catch (error: any) {
      if (error?.code === 'auth/too-many-requests') {
        toast({
          variant: 'destructive',
          title: 'Trop de tentatives',
          description: 'Veuillez patienter quelques minutes avant de réessayer.',
        });
        return;
      }
      // Garder la même confirmation pour une adresse inconnue.
      if (error?.code !== 'auth/user-not-found' && error?.code !== 'auth/invalid-email') {
        toast({
          variant: 'destructive',
          title: 'Erreur',
          description: "La demande de réinitialisation a échoué. Veuillez réessayer.",
        });
        return;
      }
    }
    setSentTo(values.email);
    setRequests(n => n + 1);
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-background p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <h1 className="text-2xl font-semibold leading-tight tracking-tight">Mot de passe oublié</h1>
          <CardDescription>
            Saisissez l'adresse e-mail de votre compte : vous recevrez un lien pour
            définir un nouveau mot de passe.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {requests > 0 ? (
            <Alert>
              <MailCheck className="h-4 w-4" />
              <AlertTitle aria-live="polite">{requests === 1 ? 'Demande prise en compte' : 'Nouvelle demande prise en compte'}</AlertTitle>
              <AlertDescription className="space-y-2">
                <p>
                  Si un compte existe pour <span className="font-medium">{sentTo}</span>,
                  vous recevrez un lien pour choisir votre mot de passe.
                </p>
                <p className="text-sm text-muted-foreground">
                  Utilisez le lien du message le plus récent.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-2"
                  disabled={form.formState.isSubmitting}
                  onClick={form.handleSubmit(onSubmit)}
                >
                  {form.formState.isSubmitting ? 'Demande en cours…' : "Renvoyer l’e-mail"}
                </Button>
                <Button type="button" variant="link" size="sm" disabled={form.formState.isSubmitting}
                  onClick={() => { form.reset({ email: sentTo }); setRequests(0); }}>
                  Corriger l’adresse
                </Button>
              </AlertDescription>
            </Alert>
          ) : (
            <Form {...form}>
              <form method="post" onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>E-mail</FormLabel>
                      <FormControl>
                        <Input type="email" placeholder="nom@exemple.com" autoComplete="email" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="submit" className="w-full" disabled={loading || form.formState.isSubmitting}>
                  {form.formState.isSubmitting
                    ? 'Envoi en cours...'
                    : 'Envoyer le lien de réinitialisation'}
                </Button>
              </form>
            </Form>
          )}
        </CardContent>
        <CardFooter>
          <Link
            href="/login"
            className="flex items-center text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="mr-1 h-4 w-4" />
            Retour à la connexion
          </Link>
        </CardFooter>
      </Card>
    </div>
  );
}
