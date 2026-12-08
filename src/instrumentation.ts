export async function register(): Promise<void> {
  if (
    process.env.NEXT_RUNTIME === "nodejs" &&
    process.env.NEXT_PHASE !== "phase-production-build"
  ) {
    const secret = process.env.JWT_SECRET;
    if (!secret || secret.trim().length < 16) {
      throw new Error(
        "Startup aborted: JWT_SECRET environment variable must be set (min 16 characters)."
      );
    }
  }
}
