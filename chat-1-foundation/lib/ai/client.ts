import Anthropic from '@anthropic-ai/sdk'

/** Shared Claude client and error handling for the app's AI features. Server-only. */

export const AI_MODEL = 'claude-opus-5-5'

export function isAiConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY)
}

let client: Anthropic | null = null
export function getClient(): Anthropic {
  client ??= new Anthropic({ timeout: 90_000, maxRetries: 2 })
  return client
}

/** Turn an SDK error into a calm, user-facing sentence, and log the detail. */
export function aiErrorMessage(error: unknown, feature: string): string {
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
    console.error(`[ai] ${feature} auth failed:`, error.message)
    return 'The AI features are not set up correctly yet. You can still enter things by hand.'
  }
  if (error instanceof Anthropic.RateLimitError) {
    return 'Too many requests at once. Give it a minute and try again.'
  }
  if (error instanceof Anthropic.APIError) {
    console.error(`[ai] ${feature} failed (${error.status}):`, error.message)
  } else {
    console.error(`[ai] ${feature} failed:`, error)
  }
  return "That didn't come through just now. Please try again, or enter it by hand."
}
