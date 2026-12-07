'use client';

import { useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { InterviewAudioRecorder } from './interview-audio-recorder';

interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  processLocally?: boolean;
  onresult: ((event: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onaudiostart: (() => void) | null;
  onnomatch: (() => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type LocalSpeechStatus = 'available' | 'downloadable' | 'downloading' | 'unavailable';
type PackStatus = LocalSpeechStatus | 'checking' | 'blocked' | 'legacy';
type SpeechPreference = 'auto' | 'local' | 'browser';
type SpeechPhase = 'idle' | 'starting' | 'listening' | 'stopping';
type Options = { langs: string[]; processLocally: true; quality: 'dictation' };
interface SpeechConstructor {
  new (): Recognition;
  available?(options: Options): Promise<LocalSpeechStatus>;
  install?(options: Options): Promise<boolean>;
}
type SpeechWindow = Window & {
  SpeechRecognition?: SpeechConstructor;
  webkitSpeechRecognition?: SpeechConstructor;
};

const language = 'fr-FR';
const localOptions: Options = { langs: [language], processLocally: true, quality: 'dictation' };
const localReview = process.env.NEXT_PUBLIC_PPI_EMULATORS === '1';
let speechPreference: SpeechPreference = 'auto';

const errors: Record<string, string> = {
  'not-allowed': 'Autorisez le microphone ou utilisez le clavier.',
  'audio-capture': 'Le navigateur n’a pas pu ouvrir le microphone. Essayez l’enregistrement d’un extrait ou le clavier.',
  'language-not-supported': 'Installez la dictée en français si votre navigateur la propose.',
  'service-not-allowed': 'Le service vocal sélectionné est indisponible. Vous pouvez vérifier la configuration ou utiliser le clavier.',
  'network': 'Le service vocal du navigateur est indisponible. Vous pouvez enregistrer un extrait ou utiliser le clavier.',
  'no-speech': 'Aucune parole détectée. Vérifiez le microphone et réessayez.',
};

function releaseRecognition(speech: Recognition, abort: boolean) {
  speech.onend = speech.onresult = speech.onerror = speech.onnomatch = speech.onaudiostart = null;
  if (abort) {
    try { speech.abort(); }
    catch { /* Le navigateur a déjà arrêté cette session. */ }
  }
}

export function InterviewDictation({ append, active, setActive, disabled, onKeyboard }: {
  append: (value: string) => void; active: boolean; setActive: (active: boolean) => void;
  disabled: boolean; onKeyboard: () => void;
}) {
  const recognition = useRef<Recognition | null>(null);
  const constructor = useRef<SpeechConstructor | null>(null);
  const mounted = useRef(false);
  const stopTimer = useRef<ReturnType<typeof setTimeout>>();
  const interimText = useRef('');
  const passageNumber = useRef(0);
  const [supported, setSupported] = useState(false);
  const [pack, setPack] = useState<PackStatus>('unavailable');
  const [preference, setPreference] = useState(speechPreference);
  const [canConfigure, setCanConfigure] = useState(false);
  const [phase, setPhase] = useState<SpeechPhase>('idle');
  const [installing, setInstalling] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [recoverablePassages, setRecoverablePassages] = useState<{ id: number; text: string }[]>([]);
  const packReady = pack === 'available' || pack === 'legacy';
  const useDevice = localReview || preference === 'local' || (preference === 'auto' && pack === 'available');
  const available = supported && (!useDevice || packReady);
  const nativeActive = phase !== 'idle';

  useEffect(() => {
    const browser = window as SpeechWindow;
    const Constructor = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    if (!Constructor) return;
    let speech: Recognition;
    try { speech = new Constructor(); }
    catch { return; }
    mounted.current = true;
    let checking = true;
    constructor.current = Constructor;
    const localSupported = 'processLocally' in speech;
    setSupported(true);
    setCanConfigure(localSupported && !!Constructor.available && !!Constructor.install);
    if (localSupported && Constructor.available) {
      setPack('checking');
      void (async () => {
        try {
          const status = await Constructor.available!(localOptions);
          if (checking) setPack(status);
        } catch { if (checking) setPack('blocked'); }
      })();
    } else if (localSupported) setPack('legacy');
    return () => {
      checking = false;
      mounted.current = false;
      clearTimeout(stopTimer.current);
      if (recognition.current) releaseRecognition(recognition.current, true);
      recognition.current = null;
      constructor.current = null;
    };
  }, []);

  function finish(speech: Recognition, abort = false) {
    if (recognition.current !== speech) return;
    clearTimeout(stopTimer.current);
    recognition.current = null;
    releaseRecognition(speech, abort);
    if (interimText.current) {
      const passage = { id: ++passageNumber.current, text: interimText.current };
      setRecoverablePassages(previous => [...previous, passage]);
    }
    interimText.current = '';
    setActive(false);
    setPhase('idle');
  }

  function toggle() {
    const current = recognition.current;
    if (current) {
      setPhase('stopping');
      stopTimer.current = setTimeout(() => {
        setFeedback('La dictée n’a pas finalisé le dernier passage. Le texte déjà saisi reste modifiable.');
        finish(current, true);
      }, 8000);
      try { current.stop(); }
      catch {
        setFeedback('La dictée a été interrompue. Le texte déjà saisi reste modifiable.');
        finish(current, true);
      }
      return;
    }
    const Constructor = constructor.current;
    if (!Constructor) return;
    let speech: Recognition;
    try { speech = new Constructor(); }
    catch { setFeedback('La dictée du navigateur est indisponible.'); return; }
    const finalSegments = new Set<number>();
    speech.lang = language;
    speech.continuous = true;
    speech.interimResults = true;
    if ('processLocally' in speech) speech.processLocally = useDevice;
    speech.onaudiostart = () => {
      if (recognition.current === speech) setPhase(value => value === 'starting' ? 'listening' : value);
    };
    speech.onresult = e => {
      if (recognition.current !== speech) return;
      const provisional: string[] = [];
      const confirmed: string[] = [];
      for (let i = 0; i < e.results.length; i++) {
        const segment = e.results[i];
        const value = segment[0].transcript.trim();
        if (!value) continue;
        if (!segment.isFinal) provisional.push(value);
        else if (i >= e.resultIndex && !finalSegments.has(i)) {
          finalSegments.add(i);
          confirmed.push(value);
        }
      }
      interimText.current = provisional.join(' ');
      if (confirmed.length) append(confirmed.join(' '));
    };
    speech.onerror = e => {
      if (recognition.current !== speech) return;
      if (useDevice && ['language-not-supported', 'service-not-allowed'].includes(e.error)) {
        speechPreference = 'local';
        setPreference('local');
        setPack('unavailable');
      }
      setFeedback(errors[e.error] || 'La dictée a été interrompue. Vérifiez le microphone ou utilisez le clavier.');
      finish(speech, true);
    };
    speech.onnomatch = () => {
      if (recognition.current === speech && !finalSegments.size) setFeedback('Aucun texte reconnu pour l’instant.');
    };
    speech.onend = () => {
      if (recognition.current !== speech) return;
      setFeedback(interimText.current ? 'Un passage provisoire est disponible après la dictée.'
        : finalSegments.size ? 'Dictée terminée. Relisez le texte dans le champ de réponse.'
        : 'Aucun texte reconnu. Vous pouvez réessayer ou répondre au clavier.');
      finish(speech);
    };
    recognition.current = speech;
    setFeedback('');
    setPhase('starting');
    setActive(true);
    try {
      speech.start();
    } catch {
      setFeedback('Le microphone est indisponible pour la dictée.');
      finish(speech, true);
    }
  }

  async function configureDevice() {
    const Constructor = constructor.current;
    if (!Constructor?.install || !Constructor.available) return;
    setInstalling(true);
    const download = pack === 'downloadable';
    setFeedback(download ? 'Installation de la dictée en français…' : 'Vérification de la dictée sur cet appareil…');
    try {
      // L’installation part directement du clic, qui peut autoriser le téléchargement.
      const status = download
        ? (await Constructor.install(localOptions) ? 'available' : 'downloadable')
        : await Constructor.available(localOptions);
      if (!mounted.current) return;
      setPack(status);
      if (status === 'available') {
        speechPreference = 'local';
        setPreference('local');
        setFeedback('La dictée en français est prête sur cet appareil.');
      } else if (status === 'downloading') setFeedback('Le français est en cours de téléchargement.');
      else if (status === 'unavailable') setFeedback('Le navigateur ne propose pas la dictée sur cet appareil en français.');
      else setFeedback(download ? 'Le téléchargement du français a échoué. Vous pouvez réessayer.' : 'Le français est disponible au téléchargement.');
    } catch {
      if (mounted.current) {
        setPack('blocked');
        setFeedback('Le navigateur a bloqué la configuration de la dictée sur cet appareil.');
      }
    }
    finally { if (mounted.current) setInstalling(false); }
  }

  function chooseMode(mode: SpeechPreference) {
    speechPreference = mode;
    setPreference(mode);
    setFeedback('');
  }

  return <div className="space-y-2">
    <div className="flex flex-wrap gap-2">
      {available && <Button type="button" variant="outline" disabled={disabled || (active && !nativeActive) || phase === 'stopping'} onClick={toggle} aria-pressed={nativeActive}>
        {nativeActive ? <Square /> : <Mic />}
        {phase === 'stopping' ? 'Fin de la dictée…' : nativeActive ? 'Arrêter la dictée' : 'Dicter ma réponse'}
      </Button>}
      {canConfigure && pack !== 'available' && <Button type="button" size="sm" variant="ghost"
        disabled={disabled || active || installing || pack === 'checking'} onClick={configureDevice}>
        {pack === 'downloadable' ? 'Installer la dictée en français' : 'Vérifier la dictée sur cet appareil'}
      </Button>}
      {!localReview && supported && useDevice && !packReady && !active && <Button type="button" size="sm" variant="outline"
        disabled={disabled} onClick={() => chooseMode('browser')}>
        Choisir le service vocal du navigateur
      </Button>}
      {!localReview && !useDevice && pack === 'available' && !active && <Button type="button" size="sm" variant="outline"
        disabled={disabled} onClick={() => chooseMode('local')}>Choisir la dictée sur cet appareil</Button>}
    </div>
    <p className="text-sm text-muted-foreground" role="status">{feedback || (phase === 'starting' ? 'Activation du microphone…'
      : phase === 'listening' ? 'Microphone actif…' : phase === 'stopping' ? 'Finalisation de la dictée…'
      : available ? (useDevice || localReview ? 'Dictée sur cet appareil. Relisez le texte avant de continuer.'
        : 'La dictée utilise le service vocal du navigateur. Relisez le texte avant de continuer.')
        : pack === 'checking' ? 'Vérification de la dictée sur cet appareil…'
        : pack === 'downloading' ? 'Le français est en cours de téléchargement.'
        : 'Dictée du navigateur indisponible. Vous pouvez utiliser la dictée du clavier.')}</p>
    {!active && (feedback || !available) && <Button type="button" size="sm" variant="link" disabled={disabled} onClick={onKeyboard}>
      Revenir au champ de réponse
    </Button>}
    {!active && recoverablePassages.map(passage => <div key={passage.id} className="space-y-2 rounded border bg-muted/40 p-3 text-sm [overflow-wrap:anywhere]">
      <p className="font-medium">Passage provisoire à relire</p>
      <p className="whitespace-pre-wrap">{passage.text}</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={() => {
          append(passage.text);
          setRecoverablePassages(previous => previous.filter(item => item.id !== passage.id));
          onKeyboard();
        }}>Ajouter au champ sélectionné</Button>
        <Button type="button" variant="ghost" size="sm" disabled={disabled}
          onClick={() => setRecoverablePassages(previous => previous.filter(item => item.id !== passage.id))}>Écarter ce passage</Button>
      </div>
    </div>)}
    {!localReview && <InterviewAudioRecorder append={append} setActive={setActive} disabled={disabled || nativeActive} onKeyboard={onKeyboard} />}
  </div>;
}
