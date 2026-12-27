/** Something the user has to install, or point the extension at. */
export class MissingTool extends Error {
  constructor(
    readonly what: string,
    readonly how: string,
    /** The setting that names it, without `interviewpp.` */
    readonly setting: string,
    /** A page that says how to install it. */
    readonly help: string,
  ) {
    super(`${what} ${how}`);
  }
}
