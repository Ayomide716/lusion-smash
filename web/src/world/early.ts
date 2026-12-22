/**
 * Runs before anything is drawn. Where the stills are certain (Data Saver, reduced motion, an old browser, or no graphics found a page ago),
 * the page takes their layout from the first moment, so links to a part of it and reloads land where they should.
 */
export const EARLY = `(function(d,n){var s;try{s=sessionStorage.stills}catch(e){}if(!/[?&]3d/.test(location.search)&&(matchMedia("(prefers-reduced-motion: reduce)").matches||(n.connection&&n.connection.saveData)||!window.DecompressionStream||s))d.dataset.world="off"})(document.documentElement,navigator)`;
