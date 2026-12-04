// Turn off server-side rendering (SSR) for this page.
// p5 (from version 2.4.0) and ml5 both expect to run in a browser, and crash
// if SvelteKit tries to run them on the server first.
// With ssr = false, this page is built in the browser only. Nothing is lost:
// there is nothing useful for the server to show before the camera starts.
export const ssr = false;
