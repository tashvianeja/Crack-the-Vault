import { GameApp } from '@/client/GameApp';
import { publicLevels, publicTrials } from '@/content/levels';

/** Server component: only the public view of each level reaches the browser. */
export default function Home() {
  return <GameApp levels={publicLevels()} trials={publicTrials()} />;
}
