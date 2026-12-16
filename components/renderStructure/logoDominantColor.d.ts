/**
 * The dominant colour of a logo image, for the split circle a pair from two teams shows.
 *
 * The image is drawn small onto a canvas and its opaque pixels counted in coarse colour buckets; the fullest
 * bucket's average is the colour. Near-white and near-black pixels (a logo's background and outline, usually) count
 * only when the logo has nothing else. An image the browser will not let a canvas read (another origin without CORS
 * headers) or cannot load has no colour, and the caller draws that half neutral.
 */
/** RGBA pixel data → `rgb(r, g, b)` of its dominant colour, or undefined when no pixel is opaque. */
export declare function dominantColor(data: ArrayLike<number>): string | undefined;
/** The logo's dominant colour, computed once per image address. */
export declare function logoDominantColor(src: string): Promise<string | undefined>;
