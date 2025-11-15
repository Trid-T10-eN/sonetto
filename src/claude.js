import Anthropic from "@anthropic-ai/sdk";

const anthropic = process.env.ANTHROPIC_API_KEY
  ? new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
  : null;

/**
 * Ask Claude to phrase a short, friendly line.
 * Falls back to the original text if no key or any error.
 */
export async function speakWithClaude(text) {
  if (!anthropic) return text;
  try {
    const msg = await anthropic.messages.create({
      // use a current Sonnet; fall back is fine if your key/model differs
      model: "claude-3-sonnet-20240229",
      max_tokens: 1000,
      system:
        "You are Sonetto's voice. Respond in one short, friendly sentence. No fluff.",
      messages: [{ role: "user", content: text }]
    });
    return msg?.content?.[0]?.text?.trim() || text;
  } catch {
    return text;
  }
}
