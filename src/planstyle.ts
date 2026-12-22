// How the plan is drawn: 'photo' shows real materials and furniture seen from above, 'drawing' is the calm
// architect's plan with symbols (good for reading walls and for printing).

export type PlanStyle = 'photo' | 'drawing';
const KEY = 'fp.planStyle.v2';
let style: PlanStyle = localStorage.getItem(KEY) === 'drawing' ? 'drawing' : 'photo';
export const planStyle = () => style;
export function setPlanStyle(s: PlanStyle) { style = s; try { localStorage.setItem(KEY, s); } catch { /* private mode */ } }
