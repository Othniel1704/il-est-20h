import Experience from '../components/Experience.tsx';
import { presentations } from '../lib/ia/index.ts';

/** La page connaît le nom des IA branchées, jamais leurs clés. Sans clé, le sixième papier n'est pas proposé. */
export default function Page() {
  return <Experience ias={presentations()} />;
}
