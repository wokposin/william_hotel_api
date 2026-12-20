/**
 * Custom HTTP Error class for handling API errors with status code.
 */
export default class HttpError extends Error {
  public status: number;

  /**
   * Create an instance of HttpError.
   * @param status - HTTP status code (e.g., 400, 404, 500).
   * @param message - Error message describing the issues.
   */
  constructor(status: number, message: string) {
    super(message)  // Instantiate in base class.
    this.status = status;

    // Restore prototype chain to allow instanceof checks.
    Object.setPrototypeOf(this, new.target.prototype);
  }
}
