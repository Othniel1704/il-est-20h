const ETAPES = ['L’IA prépare', 'Vous vérifiez', 'Vous signez'];

type Props = { active: number; ferme(): void };

export default function Etapes({ active, ferme }: Props) {
  return (
    <header>
      <ol id="etapes">
        {ETAPES.map((nom, i) => (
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
