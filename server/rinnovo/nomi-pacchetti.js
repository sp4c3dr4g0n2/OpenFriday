/** Il file in cui sta un pacchetto quando le pagine si servono senza impacchettarle: "three/addons/x/Y.js" → "three-addons-x-Y.js". */
export const vendor = n => n.replace(/\.js$/, '').replace(/[^\w-]+/g, '-') + '.js';
