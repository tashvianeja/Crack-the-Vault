'use client';

import { game } from '@/config/game';
import { S, t } from '@/content/strings';
import { audio } from '../audio';
import { useGame } from '../state';
import { CrypticButton, Dialog } from '../ui/bits';
import { Icon } from '../ui/Icon';
import { Sigil } from '../ui/Sigil';

/**
 * How to play: the practice vaults, the basics, things to try, the rules and a
 * short glossary. The same content is a page (#/help) and a panel that opens
 * over any screen from the "?" button, so a level in progress is never lost.
 */
function HelpContent({ headingLevel, idPrefix }: { headingLevel: 1 | 2; idPrefix: string }) {
  const { trials, save, energy, route, startTrial } = useGame();
  const Heading = headingLevel === 1 ? 'h1' : 'h2';
  const Sub = headingLevel === 1 ? 'h2' : 'h3';
  const inLevel = route.name === 'play' && !route.levelId.startsWith('trial-');
  const id = (name: string) => `${idPrefix}-${name}`;

  return (
    <>
      <Heading id={id('heading')} className="help-heading" tabIndex={-1}>
        {S.help.heading}
      </Heading>
      <p className="lede">{S.help.lede}</p>

      <section className="help-section" aria-labelledby={id('practice')}>
        <Sub id={id('practice')}>{S.help.practiceHeading}</Sub>
        <p>{S.help.practiceBody}</p>
        {inLevel ? <p className="fine">{S.help.practiceKeep}</p> : null}
        <ol className="trial-list">
          {trials.map((trial) => {
            const done = save.trialsDone.includes(trial.number);
            return (
              <li key={trial.id} className={done ? 'trial-card is-done' : 'trial-card'}>
                <Sigil shape={trial.guard.sigil.shape} color={trial.guard.sigil.color} size={48} />
                <div className="trial-card-body">
                  <p className="mono-label">
                    {t(S.trial.label, { n: trial.number })}
                    {done ? (
                      <span className="trial-done">
                        <Icon name="check" size={14} />
                        {S.help.practiceDone}
                      </span>
                    ) : null}
                  </p>
                  <p className="trial-card-title">{trial.title}</p>
                  <p className="trial-card-text">{trial.briefing}</p>
                </div>
                <CrypticButton
                  copy={S.help.practiceStart}
                  vars={{ n: trial.number, title: trial.title }}
                  variant={!done && save.trialsDone.length === trial.number - 1 ? 'primary' : 'ghost'}
                  onClick={() => {
                    audio.play('select');
                    startTrial(trial.number);
                  }}
                />
              </li>
            );
          })}
        </ol>
      </section>

      <section className="help-section" aria-labelledby={id('basics')}>
        <Sub id={id('basics')}>{S.help.stepsHeading}</Sub>
        <ol className="help-steps">
          {S.help.steps.map((step, i) => (
            <li key={step.title}>
              <span className="help-step-n" aria-hidden="true">
                {i + 1}
              </span>
              <div>
                <p className="help-step-title">{step.title}</p>
                <p>{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="help-section" aria-labelledby={id('tips')}>
        <Sub id={id('tips')}>{S.help.tipsHeading}</Sub>
        <ul className="help-bullets">
          {S.help.tips.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
      </section>

      <section className="help-section" aria-labelledby={id('rules')}>
        <Sub id={id('rules')}>{S.help.rulesHeading}</Sub>
        <ul className="help-bullets">
          {S.help.rules.map((rule) => (
            <li key={rule}>{t(rule, { energy: energy?.max ?? game.energy.perDay, time: game.energy.resetLabel })}</li>
          ))}
        </ul>
      </section>

      <section className="help-section" aria-labelledby={id('words')}>
        <Sub id={id('words')}>{S.help.glossaryHeading}</Sub>
        <dl className="glossary">
          {S.help.glossary.map((entry) => (
            <div key={entry.term}>
              <dt>{entry.term}</dt>
              <dd>{entry.def}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}

/** The page at #/help. */
export function HelpScreen() {
  return (
    <article className="page help" aria-labelledby="help-page-heading">
      <HelpContent headingLevel={1} idPrefix="help-page" />
    </article>
  );
}

/** The same help as a panel over whatever screen is open. */
export function HelpDialog() {
  const { helpOpen, closeHelp } = useGame();
  return (
    <Dialog open={helpOpen} onClose={closeHelp} labelledBy="help-panel-heading" className="dialog-help">
      <div className="help-panel">
        <div className="help-panel-bar">
          <CrypticButton copy={S.help.close} variant="quiet" icon="close" onClick={closeHelp} data-autofocus />
        </div>
        <div className="help-panel-body page help">
          <HelpContent headingLevel={2} idPrefix="help-panel" />
        </div>
      </div>
    </Dialog>
  );
}

/** The "?" button: opens the help panel from anywhere. */
export function HelpButton({ className }: { className?: string }) {
  const { openHelp } = useGame();
  return (
    <button
      type="button"
      className={className ? `icon-btn help-btn ${className}` : 'icon-btn help-btn'}
      aria-label={S.help.open.label}
      aria-haspopup="dialog"
      title={S.help.open.label}
      onClick={() => {
        audio.play('select');
        openHelp();
      }}
    >
      <Icon name="help" size={22} />
    </button>
  );
}
