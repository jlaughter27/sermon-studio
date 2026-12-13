/** Font files imported from packages resolve to a URL in the Remotion bundle. */
declare module "*.woff2" {
  const url: string;
  export default url;
}
