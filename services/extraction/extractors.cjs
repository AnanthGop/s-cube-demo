/**
 * Cloud LLM extractors (OpenAI + Claude) for PDF -> structured JSON.
 *
 * Keys are read from the environment (server-side only) and NEVER logged.
 * - Claude reads PDFs natively (base64 document block); non-PDF uploads fall
 *   back to text extraction.
 * - OpenAI uses extracted text + JSON response format.
 * Both results pass through the shared normalizers, so the response always
 * matches the exact shape the frontend expects.
 */

const { extractTextFromUploadedFile } = require("../../llm-file-context.cjs");
const {
  normalizeConsultantData,
  normalizeGrantData,
  parseModelJson,
  consultantInstruction,
  grantInstruction,
  buildConsultantPrompt,
  buildGrantPrompt,
} = require("./extractionShared.cjs");

// Interop-safe SDK imports (work whether the module exports the class as
// default, named, or module.exports directly).
const AnthropicMod = require("@anthropic-ai/sdk");
const Anthropic = AnthropicMod.Anthropic || AnthropicMod.default || AnthropicMod;
const OpenAIMod = require("openai");
const OpenAI = OpenAIMod.OpenAI || OpenAIMod.default || OpenAIMod;

const ANTHROPIC_MODEL = process.env.ANTHROPIC_MODEL || "claude-opus-5";
const OPENAI_MODEL = process.env.OPENAI_MODEL || "gpt-4o";
const MAX_TEXT_CHARS = 60000;

const providerHasKey = (provider) =>
  provider === "openai"
    ? Boolean(process.env.OPENAI_API_KEY)
    : Boolean(process.env.ANTHROPIC_API_KEY);

const configuredProviders = () => ({
  openai: Boolean(process.env.OPENAI_API_KEY),
  claude: Boolean(process.env.ANTHROPIC_API_KEY),
});

const modelFor = (provider) =>
  provider === "openai" ? OPENAI_MODEL : ANTHROPIC_MODEL;

// ── Claude ───────────────────────────────────────────────────────────────────
const callClaude = async (file, instruction) => {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

  const content = [];
  if (file.mimetype === "application/pdf") {
    // Claude reads the PDF natively — no local text extraction needed.
    content.push({
      type: "document",
      source: {
        type: "base64",
        media_type: "application/pdf",
        data: file.buffer.toString("base64"),
      },
    });
    content.push({ type: "text", text: instruction });
  } else {
    const { text } = await extractTextFromUploadedFile(file);
    content.push({
      type: "text",
      text: `${instruction}\n\nDOCUMENT TEXT:\n${String(text || "").slice(0, MAX_TEXT_CHARS)}`,
    });
  }

  // Only model / max_tokens / messages so this stays portable across model
  // choices (opus-5, sonnet-5, haiku-4-5, …). No thinking/effort params that
  // some models reject.
  const resp = await client.messages.create({
    model: ANTHROPIC_MODEL,
    max_tokens: 16000,
    messages: [{ role: "user", content }],
  });

  const textOut = (resp.content || [])
    .filter((b) => b && b.type === "text" && typeof b.text === "string")
    .map((b) => b.text)
    .join("\n");
  return parseModelJson(textOut);
};

// ── OpenAI ───────────────────────────────────────────────────────────────────
const callOpenAI = async (file, buildPrompt) => {
  const { text } = await extractTextFromUploadedFile(file);
  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const resp = await client.chat.completions.create({
    model: OPENAI_MODEL,
    messages: [
      {
        role: "user",
        content: buildPrompt(String(text || "").slice(0, MAX_TEXT_CHARS)),
      },
    ],
    response_format: { type: "json_object" },
    max_tokens: 4000,
  });
  return parseModelJson(resp.choices?.[0]?.message?.content);
};

// ── Public API ────────────────────────────────────────────────────────────────
const extractConsultant = async ({ file, provider }) => {
  const raw =
    provider === "openai"
      ? await callOpenAI(file, buildConsultantPrompt)
      : await callClaude(file, consultantInstruction);
  return {
    ...normalizeConsultantData(raw),
    __provider: provider,
    __model: modelFor(provider),
  };
};

const extractGrant = async ({ file, provider }) => {
  const raw =
    provider === "openai"
      ? await callOpenAI(file, buildGrantPrompt)
      : await callClaude(file, grantInstruction);
  return {
    ...normalizeGrantData(raw),
    __provider: provider,
    __model: modelFor(provider),
  };
};

module.exports = {
  extractConsultant,
  extractGrant,
  providerHasKey,
  configuredProviders,
};
