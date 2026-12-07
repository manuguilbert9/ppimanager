import { genkit } from 'genkit';
import { deepSeek } from '@genkit-ai/compat-oai/deepseek';

const localReview = process.env.NEXT_PUBLIC_PPI_EMULATORS === '1';
const deepseekApiKey = localReview ? undefined :
  process.env.DEEPSEEK_API_KEY ??
  process.env.DEEPSEEK_V4_API_KEY;

// DeepSeek expose une API compatible OpenAI.
// `deepseek-chat` est le modèle de chat rapide (alias pointant toujours vers la
// dernière version du modèle DeepSeek), utilisé ici en remplacement de Gemini.
export const ai = !deepseekApiKey ? genkit({ plugins: [] }) : genkit({
  plugins: [
    deepSeek({
      apiKey: deepseekApiKey,
    }),
  ],
  model: deepSeek.model('deepseek-chat'),
});
