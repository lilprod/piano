import { useState, type ReactNode } from 'react';
import { href, type ScreenProps } from '../app/router';
import { services } from '../app/services';
import type { Chart, Instrument, Profile } from '../contracts';
import { fr } from '../i18n/fr';
import { chordLabel } from '../i18n/notes';
import { localDay } from '../progress';
import { Art, LinkButton, Mascot, StateMessage } from '../ui';
import { ProfileGate } from './common/ProfileGate';
import { EarGame } from './minigames/EarGame';
import { chordChart, earChart, FLASH_CHORDS, rhythmChart } from './minigames/logic';
import { HUB, RunGame } from './minigames/RunGame';
import { useApp } from './store';
import './screens.css';
import './minigames.css';

const GAMES = ['defi', 'note', 'rythme', 'accord'] as const;
type Game = (typeof GAMES)[number];

const TITLES: Record<Game, string> = {
  defi: fr.mini.daily,
  note: fr.mini.note,
  rythme: fr.mini.rhythm,
  accord: fr.mini.chord,
};

function draw(game: Game, instrument: Instrument): Chart {
  if (game === 'defi') return services.progress.dailyChallenge(instrument, localDay(new Date()));
  if (game === 'note') return earChart(instrument, Math.random);
  if (game === 'rythme') return rhythmChart(instrument, Math.random);
  return chordChart(
    FLASH_CHORDS.flatMap((name) => services.content.chordShape(name) ?? []),
    Math.random,
  );
}

function Poster({ game, text, children }: { game: Game; text: string; children: ReactNode }) {
  return (
    <li className={`poster poster-${game}`}>
      <a href={href('miniGames', game)}>
        <div className="poster-art">{children}</div>
        <h2>{TITLES[game]}</h2>
        <p>{text}</p>
      </a>
    </li>
  );
}

function Hub({ profile }: { profile: Profile }) {
  const noteNames = useApp((s) => s.settings?.noteNames);
  const guitar = profile.instrument === 'guitar';
  return (
    <div className="games">
      <h1>
        {fr.mini.title} · {fr.instrument[profile.instrument]}
      </h1>
      <ul className="posters">
        <Poster game="defi" text={fr.mini.dailyText}>
          <Art name={profile.instrument} />
        </Poster>
        <Poster game="note" text={fr.mini.noteText}>
          <Art name="mic" />
        </Poster>
        <Poster game="rythme" text={fr.mini.rhythmText}>
          <Mascot />
        </Poster>
        {guitar && (
          <Poster game="accord" text={fr.mini.chordText}>
            <span className="poster-chords" aria-hidden="true">
              {['Em', 'C', 'G'].map((name) => (
                <span key={name}>{chordLabel(name as 'Em' | 'C' | 'G', noteNames)}</span>
              ))}
            </span>
          </Poster>
        )}
      </ul>
    </div>
  );
}

function Play({ game, instrument }: { game: Game; instrument: Instrument }) {
  const [round, setRound] = useState(() => ({ n: 0, chart: draw(game, instrument) }));
  const replay = () => setRound((last) => ({ n: last.n + 1, chart: draw(game, instrument) }));
  const Component = game === 'note' ? EarGame : RunGame;
  return <Component key={round.n} title={TITLES[game]} chart={round.chart} onReplay={replay} />;
}

export default function MiniGamesScreen({ param }: ScreenProps) {
  const game = GAMES.find((name) => name === param);
  return (
    <ProfileGate className={game ? 'page page-lesson' : 'page'} lit={!game}>
      {(profile) => {
        if (!param) return <Hub profile={profile} />;
        const wrongInstrument = game === 'accord' && profile.instrument !== 'guitar';
        if (!game || wrongInstrument) {
          return (
            <StateMessage
              level={1}
              title={wrongInstrument ? fr.mini.chord : fr.mini.notFoundTitle}
              text={wrongInstrument ? fr.mini.pianoOnly : fr.mini.title}
            >
              <LinkButton href={HUB} variant="primary">
                {fr.mini.back}
              </LinkButton>
            </StateMessage>
          );
        }
        return <Play key={profile.instrument} game={game} instrument={profile.instrument} />;
      }}
    </ProfileGate>
  );
}
