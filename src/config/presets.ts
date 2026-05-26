// Edit this list freely. Each preset just autofills the prompt box on click —
// there is no preset-editing UI on purpose. Add/remove entries here.
export interface Preset {
  name: string;
  prompt: string;
}

export const PRESETS: Preset[] = [
  {
    name: 'Writing research',
    prompt:
      'You are helping a writer mine Reddit for authentic material. From the provided posts and comments, extract vivid "writing tidbits": real phrasings, emotional beats, recurring situations, and specific concrete details a writer could reuse. Favor the surprising and specific over the generic.',
  },
  {
    name: 'Startup research',
    prompt:
      'Act as a startup researcher. From the provided Reddit posts and comments, identify concrete pain points, unmet needs, and recurring frustrations people express. Prioritize problems mentioned repeatedly or with strong emotion, and note who has the problem.',
  },
];
