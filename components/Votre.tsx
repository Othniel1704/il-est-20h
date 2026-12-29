'use client';

import { useEffect, useRef, useState } from 'react';
import { calme } from '../lib/courbes.ts';
import type { Document } from '../lib/document.ts';
import { EXEMPLES } from '../lib/exemples.ts';
import { LONGUEUR_MAX, LONGUEUR_MIN, nombresDe } from '../lib/garde-fous.ts';
import { motsDe } from '../lib/ia/mots.ts';
import type { Presentation } from '../lib/ia/types.ts';
import type { Evenement } from '../lib/redige.ts';
import { A_CHIFFRER, enDocument, lisMontant, tranche, type Corrigee } from '../lib/reponse.ts';
import { SECOURS } from '../lib/secours.ts';
import type { Trait } from '../lib/signature.ts';
import { son } from '../lib/son.ts';
import { verifie } from '../lib/verifie.ts';
import Etapes from './Etapes.tsx';
import Page from './Page.tsx';
import Signature from './Signature.tsx';

type Props = {
  /** Les IA branchées, dans l'ordre d'essai. */
  ias: Presentation[];
  signature: Trait[] | null;
  ferme(): void;
  signee(traits: Trait[], doc: Document): void;
};

const messages = (sujet: string): Record<string, string> => ({
  pas_une_note: `${sujet} n’a pas reconnu une note de travail. Essayez avec un devis, une relance ou un compte rendu.`,
  longueur: `Il faut une note de ${LONGUEUR_MIN} à ${LONGUEUR_MAX} caractères.`,
  trop: 'Beaucoup d’essais en peu de temps. Réessayez dans dix minutes.',
  illisible: `${sujet} n’a pas réussi à lire cette note. Réessayez, ou écrivez-la autrement.`,
  pause: `${sujet} ne répond pas en ce moment. Votre note est toujours là.`,
  sature: 'Il y a beaucoup de monde en ce moment. Attendez une minute, votre note est toujours là.',
});

/** Le sixième papier : la note du visiteur, rédigée en direct par l'IA branchée. */
export default function Votre({ ias, signature, ferme, signee }: Props) {
  const [vue, setVue] = useState<'ecrire' | 'redige' | 'doute' | 'complete' | 'signe'>('ecrire');
  const [note, setNote] = useState('');
  const mots = motsDe(ias);
  const MESSAGES = messages(mots.sujet);
  const [erreur, setErreur] = useState('');
  const [brouillon, setBrouillon] = useState<Document | null>(null);
  const [reponse, setReponse] = useState<Corrigee | null>(null);
  const [inventes, setInventes] = useState<string[]>([]);
  /* qui a rédigé, et en combien de temps ; null pour l'exemple préparé */
  const [auteur, setAuteur] = useState<{ ia: string; secondes: number } | null>(null);
  const [dUnCoup, setDUnCoup] = useState(false);
  const [repondu, setRepondu] = useState(false);
  const demande = useRef<AbortController>(null);
  const minuteur = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(
    () => () => {
      demande.current?.abort();
      clearTimeout(minuteur.current);
    },
    [],
  );

  const arrete = (raison: string) => {
    setErreur(raison in MESSAGES ? raison : 'pause');
    setVue('ecrire');
  };

  async function redige() {
    const stop = new AbortController();
    demande.current?.abort();
    demande.current = stop;
    setErreur('');
    setBrouillon(null);
    setReponse(null);
    setRepondu(false);
    setDUnCoup(false);
    setVue('redige');
    const trop = setTimeout(() => stop.abort('delai'), 45_000);
    let fini = false;
    let enDirect = false;
    const recoit = (e: Evenement | { t: 'non'; raison: string }) => {
      if (e.t === 'ecrit') {
        enDirect = true;
        return setBrouillon(e.doc);
      }
      fini = true;
      if (e.t === 'non') return arrete(e.raison);
      const montre = () => {
        setReponse(e.reponse);
        setInventes(e.inventes);
        setAuteur({ ia: e.ia, secondes: e.secondes });
        setVue('doute');
      };
      if (enDirect || calme()) return montre();
      /* la réponse est arrivée d'un seul coup : on pose les lignes une par une, le temps de les lire */
      const doc = enDocument(e.reponse);
      setDUnCoup(true);
      setBrouillon(doc);
      minuteur.current = setTimeout(montre, doc.lignes.length * 130 + 650);
    };
    try {
      const r = await fetch('/api/papier', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ note }),
        signal: stop.signal,
      });
      const lecteur = r.body!.pipeThrough(new TextDecoderStream()).getReader();
      let reste = '';
      for (;;) {
        const { done, value } = await lecteur.read();
        reste += value ?? '';
        const lignes = reste.split('\n');
        reste = done ? '' : lignes.pop()!;
        for (const l of lignes) if (l.trim()) recoit(JSON.parse(l));
        if (done) break;
      }
      if (!fini) arrete('pause');
    } catch {
      if (demande.current === stop && (!stop.signal.aborted || stop.signal.reason === 'delai')) arrete('pause');
    } finally {
      clearTimeout(trop);
    }
  }

  const planB = () => {
    setNote(EXEMPLES[1].note);
    setErreur('');
    setReponse(verifie(EXEMPLES[1].note, SECOURS)!.reponse);
    setInventes([]);
    setAuteur(null);
    setRepondu(false);
    setVue('doute');
  };

  const repond = (choix: 0 | 1) => {
    son.choix();
    if (!reponse) return;
    setReponse(tranche(reponse, choix));
    setRepondu(true);
    const suite = reponse.doute.sorte === 'prix' && !choix ? 'complete' : 'signe';
    minuteur.current = setTimeout(() => setVue(suite), suite === 'complete' ? 0 : 700);
  };

  /* « Je complète » : on place le visiteur sur le premier prix à écrire */
  useEffect(() => {
    if (vue !== 'complete') return;
    const cases = [...document.querySelectorAll<HTMLElement>('#doc [contenteditable]')];
    cases.find((c) => c.textContent === A_CHIFFRER)?.focus();
  }, [vue]);

  const corrige = (i: number, champ: 'texte' | 'valeur', saisi: string) =>
    setReponse((r) => {
      if (!r) return r;
      const lignes = r.lignes.map((l, j) => {
        if (i !== j) return l;
        if (l.genre !== 'prix') return { ...l, [champ]: saisi.trim() };
        const montant = lisMontant(saisi);
        return montant === null ? { ...l } : { ...l, montant };
      });
      return { ...r, lignes };
    });

  if (vue === 'ecrire') {
    const longueur = note.trim().length;
    return (
      <>
        <header>
          <ol id="etapes">
            <li className="on">Votre papier</li>
          </ol>
          <button id="ferme" aria-label="Fermer" onClick={ferme}>
            ×
          </button>
        </header>
        <form
          id="votre"
          onSubmit={(e) => {
            e.preventDefault();
            redige();
          }}
        >
          <h3>Et le vôtre ?</h3>
          <p>
            Écrivez une note comme en sortant d’un chantier. Cette fois, rien n’est préparé : {mots.milieu} rédige en
            direct.
          </p>
          <textarea
            aria-label="Votre note"
            value={note}
            maxLength={LONGUEUR_MAX}
            placeholder="fautes et abréviations bienvenues"
            onChange={(e) => setNote(e.target.value)}
          />
          <div className="essais">
            {EXEMPLES.map((x) => (
              <button type="button" key={x.nom} onClick={() => setNote(x.note)}>
                {x.nom}
              </button>
            ))}
          </div>
          {erreur && (
            <p className="erreur" role="alert">
              {MESSAGES[erreur]}{' '}
              {(erreur === 'pause' || erreur === 'sature') && (
                <button type="button" className="nu" onClick={planB}>
                  Voir un exemple préparé
                </button>
              )}
            </p>
          )}
          <div className="pied">
            <small>
              Sans vrai nom ni donnée client. La note est envoyée à {mots.destinataire}. Ce site ne la garde pas.
            </small>
            <button className="bouton" disabled={longueur < LONGUEUR_MIN}>
              Mettre au propre
            </button>
          </div>
        </form>
      </>
    );
  }

  const doc = reponse ? enDocument(reponse) : brouillon;
  /* un chiffre corrigé ou supprimé par le visiteur n'a plus à être signalé */
  const presents = nombresDe(doc?.lignes.map((l) => `${l.texte} ${l.valeur ?? ''}`).join(' ; ') ?? '');
  const aVerifier = inventes.filter((n) => presents.includes(nombresDe(n)[0]));
  const etape = vue === 'redige' ? 0 : vue === 'signe' ? 2 : 1;
  const doute = reponse?.doute;
  const surligne =
    doute?.sorte === 'prix'
      ? doute.lignes
      : doute?.sorte === 'choix'
        ? [doute.ligne < 0 && repondu ? reponse!.lignes.length - 1 : doute.ligne]
        : [];
  const manque = doc?.lignes.filter((l) => l.saisie === 'montant' && l.valeur === A_CHIFFRER).length ?? 0;
  return (
    <>
      <Etapes sujet={auteur || vue === 'redige' ? mots.sujet : 'Claude'} active={etape} ferme={ferme} />
      <div id="note" className={vue === 'redige' && !doc ? 'grand' : undefined}>
        {note}
      </div>
      <Page
        doc={doc}
        vu={repondu}
        anime={vue !== 'redige' ? undefined : dUnCoup ? 'decale' : 'direct'}
        surligne={surligne}
        corrige={reponse ? corrige : undefined}
      >
        {vue === 'redige' && doc && !dUnCoup && <span className="curseur" />}
      </Page>
      <div id="bas">
        {vue === 'redige' && <div id="prep">{doc ? `${mots.sujet} rédige` : `${mots.sujet} lit votre note`}</div>}
        {vue === 'doute' && doute && (
          <div id="doute">
            {aVerifier.length > 0 && (
              <div id="alerte">
                À vérifier : {aVerifier.join(', ')}.{' '}
                {aVerifier.length > 1 ? 'Ces chiffres ne sont' : 'Ce chiffre n’est'} pas dans votre note.
              </div>
            )}
            {doute.sorte === 'aucun' ? (
              <p>
                <b>Aucun doute</b> sur cette note. Relisez quand même.
              </p>
            ) : (
              <p>
                <b>Un doute.</b> {doute.question}
              </p>
            )}
            <div id="choix">
              {doute.sorte === 'aucun' ? (
                <button onClick={() => setVue('signe')}>C’est relu</button>
              ) : (
                (doute.sorte === 'prix' ? ['Je complète', 'À demander'] : doute.choix.map((c) => c.bouton)).map(
                  (nom, i) => (
                    <button key={i} disabled={repondu} onClick={() => repond(i as 0 | 1)}>
                      {nom}
                    </button>
                  ),
                )
              )}
            </div>
            <div id="direct">Une erreur ? Touchez une ligne pour la corriger.</div>
          </div>
        )}
        {vue === 'complete' && (
          <div id="doute">
            <p>
              <b>À vous.</b>{' '}
              {manque
                ? `Touchez « ${A_CHIFFRER} » et écrivez ${manque > 1 ? 'chaque prix' : 'le prix'}.`
                : 'Tous les prix y sont, le total est calculé.'}
            </p>
            <div id="choix">
              <button onClick={() => setVue('signe')}>{manque ? 'Laisser ainsi' : 'C’est bon'}</button>
            </div>
          </div>
        )}
        {vue === 'signe' && doc && (
          <Signature
            deja={signature}
            mention={
              auteur
                ? `Rédigé en direct par ${auteur.ia}, en ${auteur.secondes.toLocaleString('fr-FR')} s`
                : 'Exemple préparé à l’avance'
            }
            signee={(t) => signee(t, doc)}
          />
        )}
      </div>
    </>
  );
}
