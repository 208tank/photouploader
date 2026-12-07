'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Download, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';

// Chrome/Edge (desktop and Android) fire this event when the app can be installed.
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * One-click "Install app" button. Shows only where the browser offers installation (Chrome, Edge, Android);
 * shows "Installed" when the app is already running as an installed app. Renders nothing elsewhere (Safari),
 * where the written steps on the Help page apply.
 */
export function InstallButton() {
  const [prompt, setPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    try {
      const standalone = window.matchMedia?.('(display-mode: standalone)')?.matches
        || (navigator as any)?.standalone === true;
      if (standalone) setInstalled(true);
    } catch { /* ignore */ }
    const onPrompt = (e: Event) => { e.preventDefault(); setPrompt(e as BeforeInstallPromptEvent); };
    const onInstalled = () => { setInstalled(true); setPrompt(null); toast.success('App installed'); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (installed) {
    return (
      <p className="inline-flex items-center gap-2 text-sm font-medium text-primary">
        <CheckCircle2 className="w-4 h-4" /> You&apos;re using the installed app.
      </p>
    );
  }
  if (!prompt) return null;

  const install = async () => {
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice?.outcome === 'accepted') setPrompt(null);
    } catch {
      toast.error('Could not start the install. Use the browser steps below.');
    }
  };

  return (
    <Button onClick={install} className="bg-accent text-accent-foreground hover:bg-accent/90">
      <Download className="w-4 h-4" /> Install app
    </Button>
  );
}
