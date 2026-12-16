/** The outline of a slice of a circle around 0, from one share of the circle to another, clockwise from the top. */
export function slicePath(from: number, to: number, radius: number): string {
  const at = (share: number) => [Math.sin(2 * Math.PI * share), -Math.cos(2 * Math.PI * share)]
    .map(value => (value * radius).toFixed(3))
    .join(' ');
  const arc = (start: number, end: number) => (
    `A ${radius} ${radius} 0 ${end - start > 0.5 ? 1 : 0} 1 ${at(end)}`
  );
  // an arc that ends where it starts is none: a whole circle takes two
  if (to - from >= 1) return `M ${at(0)} ${arc(0, 0.5)} ${arc(0.5, 1)} Z`;
  return `M 0 0 L ${at(from)} ${arc(from, to)} Z`;
}
