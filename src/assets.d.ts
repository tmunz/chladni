/** Files that webpack bundles: importing a style sheet applies it, importing an image gives its address. */
declare module '*.css';

declare module '*.jpg' {
  const src: string;
  export default src;
}

declare module '*.png' {
  const src: string;
  export default src;
}
