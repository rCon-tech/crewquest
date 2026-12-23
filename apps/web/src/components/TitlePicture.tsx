'use client';

import { drawTitleCrew } from '@/lib/world/title-crew';
import { Backdrop } from './Backdrop';

/** The title screen's picture: the crew out on a rooftop at sunset. */
export function TitlePicture({ className }: { className?: string }) {
  return <Backdrop scene="rooftop" people={drawTitleCrew} className={className} />;
}
