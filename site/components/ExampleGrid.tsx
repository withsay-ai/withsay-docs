import { exampleIndex, recording, source } from '@/lib/recordings';
import { ExampleGridClient } from './ExampleGridClient';

// Not in the recordings; read from the example sources. These are the ones that honour WITHSAY_EXAMPLE_REAL=1.
const REAL = new Set(
  ['adk', 'claude-agent-sdk', 'deepagents', 'langchain', 'openai-agents'].flatMap((n) => [`${n}-python`, `${n}-typescript`]),
);

function transport(example: string, language: string): string[] {
  if (language === 'shell') return ['cli'];
  if (example === 'mcp') return ['mcp'];
  return example.includes('-mcp-') ? ['daemon', 'mcp'] : ['daemon'];
}

/** The explorer: every example of the recorded index. All cards are in the HTML; the client only filters them. */
export function ExampleGrid() {
  const cards = exampleIndex().map((e) => ({
    ...e,
    command: recording(e.example)?.command ?? '',
    transport: transport(e.example, e.language),
    model: REAL.has(e.example) ? 'real optional' : 'scripted or none',
  }));
  return <ExampleGridClient cards={cards} fixture={source.fixture} />;
}
