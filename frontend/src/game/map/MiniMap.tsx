import { memo, useEffect, useRef } from 'react';
import { POWERS, type PowerState } from '../offline/powerUps';
import { BOT_NAMES, type OfflineParticipant } from '../offline/offlineTypes';
import { canBeFreed } from '../offline/freezeTag';
import { INTERACTIVE_HIDING_SPOTS } from './hidingSpots';
import { townPosition } from './rooms';
import { MAP_HALF_SIZE, SMALL_TOWN_COLLIDERS, TREES } from './smallTownData';

interface MiniMapProps {
  participantsRef: React.MutableRefObject<OfflineParticipant[]>;
  powersRef: React.MutableRefObject<PowerState>;
  showHidingSpots: boolean;
  showSeekers: boolean;
}

const SIZE = MAP_HALF_SIZE * 2;
const OBSTACLES = SMALL_TOWN_COLLIDERS.filter((c) => !c.id.startsWith('tree-'));

/** North-up town map. Markers move by direct DOM updates, so React never re-renders for them. */
export const MiniMap = memo(function MiniMap({
  participantsRef,
  powersRef,
  showHidingSpots,
  showSeekers,
}: MiniMapProps) {
  const meRef = useRef<SVGPathElement>(null);
  const seekersRef = useRef<SVGGElement>(null);
  const iceRef = useRef<SVGGElement>(null);
  const pickupsRef = useRef<SVGGElement>(null);

  useEffect(() => {
    const update = () => {
      const me = participantsRef.current.find((p) => p.isHuman);
      if (me) {
        const { x, z } = townPosition(me);
        const heading = 180 - (me.rotation * 180) / Math.PI;
        meRef.current?.setAttribute(
          'transform',
          `translate(${x.toFixed(1)} ${z.toFixed(1)}) rotate(${heading.toFixed(0)})`
        );
      }
      const seekers = participantsRef.current.filter((p) => p.role === 'seeker' && !p.isHuman);
      Array.from(seekersRef.current?.children ?? []).forEach((dot, i) => {
        const s = seekers[i];
        dot.setAttribute('visibility', s ? 'visible' : 'hidden');
        if (!s) return;
        const { x, z } = townPosition(s);
        dot.setAttribute('transform', `translate(${x.toFixed(1)} ${z.toFixed(1)})`);
      });
      Array.from(iceRef.current?.children ?? []).forEach((dot, i) => {
        const p = participantsRef.current[i];
        const shown = p && canBeFreed(p);
        dot.setAttribute('visibility', shown ? 'visible' : 'hidden');
        if (!shown) return;
        dot.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.z.toFixed(1)})`);
        // Blinks while someone is being freed
        dot.setAttribute('fill', p.thaw > 0 && Date.now() % 400 < 200 ? '#fff' : '#3b82f6');
      });
      Array.from(pickupsRef.current?.children ?? []).forEach((mark, i) => {
        const pickup = powersRef.current.pickups[i];
        const shown = pickup && pickup.hiddenFor === 0;
        mark.setAttribute('visibility', shown ? 'visible' : 'hidden');
        if (!shown) return;
        mark.setAttribute('fill', POWERS[pickup.kind].color);
        mark.setAttribute(
          'transform',
          `translate(${pickup.position.x} ${pickup.position.z}) rotate(45)`
        );
      });
    };
    update();
    const id = window.setInterval(update, 100);
    return () => window.clearInterval(id);
  }, [participantsRef, powersRef, showSeekers]);

  return (
    <svg
      className="mini-map"
      viewBox={`${-MAP_HALF_SIZE} ${-MAP_HALF_SIZE} ${SIZE} ${SIZE}`}
      role="img"
      aria-label="Mini-map"
    >
      <rect x={-50} y={-50} width={SIZE} height={SIZE} fill="#2f6b3a" />
      <rect x={7} y={7} width={42} height={42} fill="#7c8a9c" />
      <rect x={-49} y={7} width={42} height={42} fill="#566376" />
      <rect x={-5} y={-50} width={10} height={SIZE} fill="#334155" />
      <rect x={-50} y={-5} width={SIZE} height={10} fill="#334155" />
      {OBSTACLES.map((c) => (
        <rect
          key={c.id}
          x={c.x - c.halfW}
          y={c.z - c.halfD}
          width={c.halfW * 2}
          height={c.halfD * 2}
          fill="#e2c9a0"
        />
      ))}
      {TREES.map((t) => (
        <circle key={t.id} cx={t.position[0]} cy={t.position[1]} r={2} fill="#4ade80" />
      ))}
      {showHidingSpots &&
        INTERACTIVE_HIDING_SPOTS.map((s) => (
          <circle key={s.id} cx={s.interactX} cy={s.interactZ} r={1.7} fill="#22d3ee" />
        ))}
      <g ref={pickupsRef} stroke="#fff" strokeWidth={0.8}>
        {[0, 1, 2].map((i) => (
          <rect key={i} x={-2.6} y={-2.6} width={5.2} height={5.2} visibility="hidden" />
        ))}
      </g>
      <g ref={iceRef} stroke="#fff" strokeWidth={0.8}>
        {Array.from({ length: BOT_NAMES.length + 1 }, (_, i) => (
          <circle key={i} r={2.8} visibility="hidden" />
        ))}
      </g>
      {showSeekers && (
        <g ref={seekersRef} fill="#ef4444" stroke="#fff" strokeWidth={0.8}>
          <circle r={3} visibility="hidden" />
          <circle r={3} visibility="hidden" />
        </g>
      )}
      <path ref={meRef} d="M0 -5.5 L4 4.5 L0 2.3 L-4 4.5 Z" fill="#facc15" stroke="#111827" strokeWidth={1} />
    </svg>
  );
});
