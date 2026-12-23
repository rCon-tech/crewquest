import type { SceneId } from '@crewquest/pack-schema';
import { Backdrop } from '../Backdrop';

/** The picture at the top of every story screen: a painted place, with whatever's in it on top. */
export function Place({
  scene,
  onTap,
  children,
}: {
  scene: SceneId;
  onTap?: () => void;
  children?: React.ReactNode;
}) {
  return (
    <div className="gb-screen relative isolate aspect-[10/11] overflow-hidden" onClick={onTap}>
      <Backdrop scene={scene} className="absolute inset-0 -z-10 h-full w-full" />
      {children}
    </div>
  );
}
