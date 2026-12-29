import { existsSync } from 'node:fs';
import { join } from 'node:path';
import Experience from '../components/Experience.tsx';
import { presentations } from '../lib/ia/index.ts';

export const dynamic = 'force-static';

/** La page connaît le nom des IA branchées, jamais leurs clés. Sans clé, le sixième papier n'est pas proposé. */
export default function Page() {
  const film = existsSync(join(process.cwd(), 'public/film/film.mp4'));
  return <Experience ias={presentations()} film={film} />;
}
