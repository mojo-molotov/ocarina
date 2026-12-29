type Project = (index: number, row: number) => Point;
type Point = { x: number; y: number };
type Sheet = { turned: number };

export function coverAir(host: HTMLElement, sheets: Sheet[]) {
  const layer = document.createElement('div');
  layer.className = 'ocarina-air';
  layer.setAttribute('aria-hidden', 'true');
  host.append(layer);
  let width = host.clientWidth;
  let height = host.clientHeight;
  const dust = Array.from({ length: 28 }, (_, i) => {
    const node = document.createElement('span');
    const side = i % 2 ? 1 : -1;
    const phase = (i * 0.618 + Math.random() * 0.12) % 1;
    const duration = 3600 + Math.random() * 1800;
    const offset = (Math.random() - 0.5) * 0.25;
    const lane = 0.5 + side * (0.18 + Math.random() * 0.22);
    node.textContent = i % 6 === 0 ? '✦' : '';
    node.style.fontSize = (i % 6 === 0 ? 11 : 4) * (0.7 + Math.random() * 0.48) + 'px';
    layer.append(node);
    return (time: number, strength: number) => {
      const t = (time / duration + phase) % 1;
      const air = Math.sin(Math.PI * t);
      const curl = Math.sin(2 * Math.PI * t);
      const x = lane + offset * curl;
      const y = 1.05 - 1.15 * t;
      node.style.opacity = String(strength * 0.68 * air ** 0.8);
      node.style.transform = `translate3d(${x * width}px,${y * height}px,0) rotate(${side * (27 * curl - 8)}deg) scale(${0.54 + 0.5 * air})`;
    };
  });

  // One release per group of passing sheets, never from the title or lining.
  // Keep the leaf reference as the stack sheds pages.
  const groups = sheets.length > 5 && Math.random() < 0.5 ? 3 : 2;
  const notes = Array.from({ length: groups + 2 }, (_, i) => {
    const leaf = i < groups ? sheets[Math.floor(((i + Math.random()) * sheets.length) / groups)] : undefined;
    const threshold = 0.26 + Math.random() * 0.09;
    const row = 0.38 + Math.random() * 0.36;
    const duration = 830 + Math.random() * 310;
    const bend = 0.09 + Math.random() * 0.16;
    const node = document.createElement('span');
    node.className = 'note';
    node.textContent = Math.random() < 0.3 ? '♫' : '♪';
    node.style.fontSize = Math.min(54, width * 0.055) * (0.72 + Math.random() * 0.3) + 'px';
    let origin: undefined | Point;
    let age = 0;
    return (dt: number, framing: number, leaves: Sheet[], project: Project) => {
      if (age >= duration) return;
      if (!origin) {
        if (leaf) {
          const index = leaves.indexOf(leaf);
          if (index < 0 || leaf.turned < threshold || leaf.turned >= 0.5) return;
          origin = project(index, row);
        } else {
          // A last pair crosses the margins only during the camera retreat.
          if (framing < (i === groups ? 0.19 : 0.34)) return;
          origin = { x: i === groups ? 0.08 : 0.92, y: row + 0.19 };
        }
        layer.append(node);
      }
      age += dt;
      if (age >= duration || framing >= 0.97) {
        age = duration;
        node.remove();
        return;
      }
      const t = age / duration;
      const { x, y } = origin;
      const side = x < 0.5 ? -1 : 1;
      const dx = bezier(t, x, x - side * bend, x + side * bend, x + side * 0.17);
      const dy = bezier(t, y, y - 0.18, y - 0.22, y - 0.54);
      const air = Math.sin(Math.PI * t);
      node.style.opacity = String(0.78 * air * Math.min(1, (0.97 - framing) * 6));
      node.style.transform = `translate3d(${dx * width}px,${dy * height}px,0) translate(-50%,-50%) rotate(${side * (34 * t - 18)}deg) scale(${0.38 + air * 0.62})`;
    };
  });
  let elapsed = 0;
  return (dt: number, spread: number, framing: number, closing: boolean, leaves: Sheet[], project: Project, viewport: DOMRect) => {
    width = viewport.width;
    height = viewport.height;
    elapsed += dt;
    for (const move of dust) move(elapsed, spread * (0.52 + 0.48 * framing));
    if (closing) for (const move of notes) move(dt, framing, leaves, project);
    else for (const node of layer.querySelectorAll('.note')) node.remove();
  };
}

function bezier(t: number, a: number, b: number, c: number, d: number): number {
  const u = 1 - t;
  return u ** 3 * a + 3 * u ** 2 * t * b + 3 * u * t ** 2 * c + t ** 3 * d;
}
