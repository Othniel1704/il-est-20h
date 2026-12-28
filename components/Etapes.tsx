const ETAPES = ['Vous vérifiez', 'Vous signez'];

type Props = { active: number; ferme(): void; /** Qui prépare le document. */ sujet?: string };

export default function Etapes({ active, ferme, sujet = 'Claude' }: Props) {
  return (
    <header>
      <ol id="etapes">
        {[`${sujet} prépare`, ...ETAPES].map((nom, i) => (
          <li key={nom} className={i === active ? 'on' : undefined} aria-current={i === active ? 'step' : undefined}>
            {nom}
          </li>
        ))}
      </ol>
      <button id="ferme" aria-label="Reposer le papier" onClick={ferme}>
        ×
      </button>
    </header>
  );
}
