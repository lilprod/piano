import { href, type ScreenProps } from '../app/router';
import { fr } from '../i18n/fr';
import { ProfileGate } from './common/ProfileGate';
import { LatencyTool } from './tools/LatencyTool';
import { MetronomeTool } from './tools/MetronomeTool';
import { TunerTool } from './tools/TunerTool';
import './screens.css';
import './tools.css';

const TOOLS = ['tuner', 'metronome', 'latency'] as const;
type Tool = (typeof TOOLS)[number];
const SLUG: Record<Tool, string> = { tuner: 'accordeur', metronome: 'metronome', latency: 'latence' };

/** #/outils/<accordeur|metronome|latence> : un seul outil à la fois. */
export default function ToolsScreen({ param }: ScreenProps) {
  const tool = TOOLS.find((name) => SLUG[name] === param) ?? 'tuner';
  return (
    <ProfileGate>
      {(profile, settings) => (
        <div className="tools">
          <h1>{fr.tools.title}</h1>
          <nav className="worlds" aria-label={fr.tools.tabs}>
            {TOOLS.map((name) => (
              <a key={name} href={href('tools', SLUG[name])} aria-current={name === tool ? 'page' : undefined}>
                {fr.tools[name]}
              </a>
            ))}
          </nav>
          <h2 className="visually-hidden">{fr.tools[tool]}</h2>
          {tool === 'tuner' && <TunerTool instrument={profile.instrument} />}
          {tool === 'metronome' && <MetronomeTool />}
          {tool === 'latency' && <LatencyTool settings={settings} />}
        </div>
      )}
    </ProfileGate>
  );
}
