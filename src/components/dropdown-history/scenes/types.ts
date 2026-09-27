export interface SceneProps {
  /** Show a short tip under the stage (e.g. "hold the button down"). */
  /** `plain` skips the "This is <year>." lead-in. */
  onHint: (text: string, plain?: boolean) => void;
}
