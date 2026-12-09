/** Heat: newest change -> warm, oldest -> cool (GitLens heatmap). */
export function heat(t: number) {
  const hot = [232, 89, 12];
  const cold = [75, 106, 136];
  const c = hot.map((h, i) => Math.round(h + (cold[i] - h) * t));
  return `rgb(${c.join(" ")})`;
}
