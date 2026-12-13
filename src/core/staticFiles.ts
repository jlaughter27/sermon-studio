/**
 * Which files are really in `public/` for this render.
 *
 * A copy of the studio that was shared with another church leaves out typefaces, photos and
 * textures that may not be passed on. Code that preloads such a file "just in case" should ask
 * here first, so an absent file costs nothing: no failed request, no error line, no cancelled render.
 *
 * Remotion writes the list of public files into the page when it bundles (and keeps it current in
 * the Studio). When that list is unavailable the answer is "unknown", and callers decide.
 */
interface RemotionStaticFile {
  name: string;
}

const listedFiles = (): Set<string> | null => {
  if (typeof window === "undefined") return null;
  const files = (window as unknown as { remotion_staticFiles?: RemotionStaticFile[] }).remotion_staticFiles;
  if (!Array.isArray(files)) return null;
  return new Set(files.map((file) => file.name.replace(/^\/+/, "")));
};

/** `true` / `false` when Remotion's file list is available, `null` when it is not. */
export function staticFileListed(relativePath: string): boolean | null {
  const files = listedFiles();
  return files ? files.has(relativePath.replace(/^\/+/, "")) : null;
}

/** For optional preloads: skip only when the file is known to be absent. */
export function staticFileMayExist(relativePath: string): boolean {
  return staticFileListed(relativePath) !== false;
}
