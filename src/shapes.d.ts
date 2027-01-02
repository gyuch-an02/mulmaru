/** Made by `vite.config.ts` while the game is packed; empty everywhere else. */
declare module 'virtual:shapes' { /** Where the models lie. */ const urls: string[]; export default urls; /** The sheet of pictures, and the thing in each of its cells; nothing where the picture is no longer true. */ export const pictures: { url: string; names: (string | null)[] }; }
