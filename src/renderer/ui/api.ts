import type { RealismApi } from '../../main/preload';
declare global { interface Window { realism: RealismApi } }
export const api = window.realism;
