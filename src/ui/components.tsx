import type { ComponentPropsWithRef, ReactNode } from 'react';
import { fr } from '../i18n/fr';
import { Icon } from './Icon';
import { Mascot, type Mood } from './Mascot';

type Variant = 'primary' | 'default' | 'quiet';
type ButtonProps = ComponentPropsWithRef<'button'> & { variant?: Variant };

export function Button({ variant = 'default', className = '', ...props }: ButtonProps) {
  return <button type="button" className={`btn btn-${variant} ${className}`} {...props} />;
}

export function LinkButton({
  href,
  variant = 'default',
  className = '',
  children,
}: {
  href: string;
  variant?: Variant;
  className?: string;
  children: ReactNode;
}) {
  return (
    <a className={`btn btn-${variant} ${className}`} href={href}>
      {children}
    </a>
  );
}

export type NoticeTone = 'info' | 'success' | 'warning' | 'danger';

export function Notice({ tone = 'info', children }: { tone?: NoticeTone; children: ReactNode }) {
  const icon = tone === 'success' ? 'check' : tone === 'info' ? 'info' : 'warning';
  return (
    <div className={`notice notice-${tone}`} role={tone === 'danger' ? 'alert' : 'status'}>
      <Icon name={icon} />
      <div>{children}</div>
    </div>
  );
}

export function Loading() {
  return (
    <div className="state" role="status">
      <Mascot />
      <p>{fr.common.loading}</p>
    </div>
  );
}

/** État vide ou erreur : mascotte, titre, explication et sorties possibles. */
export function StateMessage({
  title,
  text,
  mood = 'cheer',
  level = 2,
  alert = false,
  children,
}: {
  title: string;
  text: string;
  mood?: Mood;
  /** 1 quand ce message est le seul contenu de l'écran. */
  level?: 1 | 2;
  alert?: boolean;
  children?: ReactNode;
}) {
  const Title = level === 1 ? 'h1' : 'h2';
  return (
    <div className="state" role={alert ? 'alert' : undefined}>
      <Mascot mood={mood} />
      <Title>{title}</Title>
      <p>{text}</p>
      {children && <div className="actions">{children}</div>}
    </div>
  );
}

export function Stars({ count }: { count: 0 | 1 | 2 | 3 }) {
  return (
    <span className="stars" role="img" aria-label={fr.stars(count)}>
      {[1, 2, 3].map((n) => (
        <svg key={n} className={n <= count ? 'star star-on' : 'star'} viewBox="0 0 24 24" aria-hidden="true">
          <path d="m12 2.500 2.900 6 6.600.9-4.800 4.600 1.200 6.500L12 17.400l-5.900 3.100 1.200-6.500-4.800-4.600 6.600-.9z" />
        </svg>
      ))}
    </span>
  );
}

/** Avancement en petit clavier : touches jouées, touche en cours, touches à venir. Le texte est à côté. */
export function StepKeys({ current, total }: { current: number; total: number }) {
  return (
    <span className="keys" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={i + 1 < current ? 'key key-done' : i + 1 === current ? 'key key-on' : 'key'}>
          {i + 1 < current ? <Icon name="check" /> : i + 1}
        </span>
      ))}
    </span>
  );
}
