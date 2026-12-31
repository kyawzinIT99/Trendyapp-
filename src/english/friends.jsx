// The friends who ask Pip for lunch. Each is one small drawing with three faces: ask, no (still hungry) and yum.
const INK = { stroke: '#000', strokeWidth: 5, strokeLinecap: 'round', strokeLinejoin: 'round' };
const HEADS = {
  cat: { skin: '#ffb35c', ears: <><path d="M38 84 L34 22 L86 52 Z" /><path d="M162 84 L166 22 L114 52 Z" /></>, extra: <path d="M86 52 L90 68 M100 48 L100 66 M114 52 L110 68 M22 112 L4 108 M22 126 L6 132 M178 112 L196 108 M178 126 L194 132" fill="none" /> },
  rabbit: { skin: '#fff6f0', ears: <><path d="M52 70 C22 -56 88 -56 92 56 Z" /><path d="M148 70 C178 -56 112 -56 108 56 Z" /><path d="M64 46 C48 -26 78 -26 80 42 Z M136 46 C152 -26 122 -26 120 42 Z" fill="#ffb3c4" strokeWidth="3" /></> },
  bear: { skin: '#c98a55', ears: <><circle cx="42" cy="56" r="25" /><circle cx="158" cy="56" r="25" /><circle cx="42" cy="56" r="11" fill="#f0c79c" strokeWidth="3" /><circle cx="158" cy="56" r="11" fill="#f0c79c" strokeWidth="3" /></>, under: <ellipse cx="100" cy="136" rx="36" ry="29" fill="#f3d6b4" strokeWidth="3" /> },
  panda: { skin: '#fff', ears: <><circle cx="42" cy="56" r="25" fill="#2b2f36" /><circle cx="158" cy="56" r="25" fill="#2b2f36" /></>, under: <><ellipse cx="68" cy="108" rx="21" ry="26" fill="#cfd5dc" strokeWidth="3" transform="rotate(24 68 108)" /><ellipse cx="132" cy="108" rx="21" ry="26" fill="#cfd5dc" strokeWidth="3" transform="rotate(-24 132 108)" /></> },
  fox: { skin: '#ff8a4c', ears: <><path d="M32 88 L22 18 L84 54 Z" /><path d="M168 88 L178 18 L116 54 Z" /></>, under: <path d="M24 120 C52 118 82 132 100 158 C118 132 148 118 176 120 C172 160 140 184 100 184 C60 184 28 160 24 120 Z" fill="#fff6ea" strokeWidth="3" /> },
  dog: { skin: '#f5d9a8', ears: <><path d="M48 54 C6 40 -4 96 20 128 C36 126 44 104 46 84 Z" fill="#a8703e" /><path d="M152 54 C194 40 204 96 180 128 C164 126 156 104 154 84 Z" fill="#a8703e" /></>, extra: <ellipse cx="100" cy="122" rx="11" ry="8" fill="#000" /> },
};
export default function Friend({ id, mood = 'ask' }) {
  const h = HEADS[id];
  return <svg className={'mb-friend is-' + mood} viewBox="-6 -28 212 220" aria-hidden="true"><g {...INK} fill={h.skin}>{h.ears}<ellipse cx="100" cy="112" rx="80" ry="72" />{h.under}{h.extra}
    <g fill="#ffa3a3" strokeWidth="3"><ellipse cx="44" cy="134" rx="13" ry="9" /><ellipse cx="156" cy="134" rx="13" ry="9" /></g>
    {mood === 'yum' ? <path d="M54 110 C58 96 76 96 80 110 M120 110 C124 96 142 96 146 110" fill="none" /> : <g fill="#000" stroke="none"><ellipse cx="68" cy="108" rx="11" ry="14" /><ellipse cx="132" cy="108" rx="11" ry="14" /><circle cx="72" cy="102" r="4.5" fill="#fff" /><circle cx="136" cy="102" r="4.5" fill="#fff" /></g>}
    <g className="mb-mouth">{mood === 'yum' ? <path d="M76 132 C80 166 120 166 124 132 C110 138 90 138 76 132 Z" fill="#ff6b81" /> : mood === 'no' ? <path d="M88 146 C94 138 106 138 112 146" fill="none" /> : <ellipse cx="100" cy="146" rx="9" ry="11" fill="#ff6b81" strokeWidth="4" />}</g></g></svg>;
}
