'use client';

import { useState } from 'react';
import { motsDe } from '../lib/ia/mots.ts';
import type { Presentation } from '../lib/ia/types.ts';
import { PAPIERS, type IdPapier } from '../lib/papiers.ts';
import { son } from '../lib/son.ts';

const CONTACT = 'https://axem-ia.fr/contact';

type Props = { ias: Presentation[]; film: boolean; premier: IdPapier; ecrire(): void; recommence(): void };

/** La partie sous la scène : ce que le dirigeant peut faire chez lui. */
export default function Suite({ ias, film, premier, ecrire, recommence }: Props) {
  const [id, setId] = useState<IdPapier>(premier);
  const [copie, setCopie] = useState('Copier mon plan');
  const p = PAPIERS.find((x) => x.id === id)!;
  const mots = motsDe(ias);

  const copiePlan = async () => {
    const texte = [
      `Mon premier papier à confier à l'IA : ${p.nom}`,
      '',
      `Pour démarrer : ${p.il}`,
      `Claude prépare : ${p.ia}`,
      `Je garde : ${p.vous}`,
      `On mesure : ${p.mesure}`,
      '',
      `En parler avec AXEM IA : ${CONTACT}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(texte);
      setCopie('Plan copié');
    } catch {
      setCopie('Copie impossible ici');
    }
    setTimeout(() => setCopie('Copier mon plan'), 2200);
  };

  return (
    <main id="plan">
      <div className="in">
        <h2>
          Lequel vous prend <i>vos soirées ?</i>
        </h2>
        <fieldset id="papiers">
          <legend className="lu">Choisissez un papier</legend>
          {PAPIERS.map((x, i) => (
            <label key={x.id}>
              <input
                type="radio"
                name="papier"
                value={x.id}
                checked={x.id === id}
                onChange={() => setId(x.id)}
                onClick={() => son.touche(i)}
              />
              <span>{x.nom}</span>
            </label>
          ))}
        </fieldset>
        <div id="premier">
          <article>
            <h3>Pour démarrer</h3>
            <p>{p.il}</p>
          </article>
          <article>
            <h3>Claude prépare</h3>
            <p>{p.ia}</p>
          </article>
          <article>
            <h3>Vous gardez</h3>
            <p>{p.vous}</p>
          </article>
          <article>
            <h3>On mesure</h3>
            <p>{p.mesure}</p>
          </article>
        </div>
      </div>
      {ias.length > 0 && (
        <div id="appel">
          <div>
            <p>
              Essayez avec une vraie note à vous. {mots.sujet} la met au propre en direct, et rien n’est préparé à
              l’avance.
            </p>
            <button onClick={ecrire}>Écrire ma note</button>
          </div>
        </div>
      )}
      <section id="regle">
        <div className="in">
          <h2>
            Claude prépare, vous vérifiez <i>et vous signez.</i>
          </h2>
          <p>
            Ici, chaque papier fait gagner 30 minutes : c&apos;est une histoire. Chez vous, AXEM chronomètre
            d&apos;abord vos vrais dossiers. On parle de gain ensuite.
          </p>
        </div>
      </section>
      <section id="suivi">
        <div className="in">
          <h2>
            AXEM s&apos;en occupe <i>avec vous.</i>
          </h2>
          <ol>
            <li>
              <b className="serif">On regarde</b>
              <p>
                Un diagnostic sur vos dossiers : quels papiers reviennent, combien de temps ils prennent, lequel traiter
                en premier.
              </p>
            </li>
            <li>
              <b className="serif">On branche</b>
              <p>Claude travaille avec vos modèles, vos prix et vos outils actuels. Rien ne part sans votre accord.</p>
            </li>
            <li>
              <b className="serif">On forme</b>
              <p>Votre équipe apprend sur ses propres chantiers, du bureau au conducteur de travaux.</p>
            </li>
          </ol>
          <div className="act">
            <p className="offre">Le premier échange dure 30 minutes, avec Alexis ou Clément. Il est offert.</p>
            <a className="bouton" href={CONTACT} target="_blank" rel="noopener">
              Parler de vos papiers
            </a>
            <button className="nu" id="copie" onClick={copiePlan}>
              {copie}
            </button>
            <button className="nu" id="encore" onClick={recommence}>
              Recommencer
            </button>
          </div>
          <footer>
            Création de Konan Kouakou pour l&apos;épreuve « Carte blanche » d&apos;AXEM IA. Ce n&apos;est pas une page
            officielle d&apos;AXEM.{' '}
            {ias.length > 0 ? (
              <>
                Clients, chantiers et montants des cinq premiers papiers sont inventés, et ces documents ont été
                préparés à l&apos;avance. Seul le sixième, le vôtre, est rédigé en direct : votre note est envoyée à{' '}
                {mots.destinataire}. Ce site ne la garde pas.
              </>
            ) : (
              <>Clients, chantiers et montants sont inventés, et les documents ont été préparés à l&apos;avance.</>
            )}{' '}
            Votre signature reste sur votre écran.
            {film && <> Le film de la maquette et le bruit du chantier ont été créés avec Gemini et Google Flow.</>}
          </footer>
        </div>
      </section>
    </main>
  );
}
