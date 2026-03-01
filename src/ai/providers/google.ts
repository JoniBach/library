import { UseAIRequest, UseAIRequestSchema, getRequiredAPIKey } from "./utils";
import { z as _z } from "zod";

let GoogleGenAI: any;
let cachedClient: any = null;
let cachedApiKey: string | null = null;
// Pure functional Google interface factory
export const useGoogle = async (
  request: UseAIRequest,
  zodSchema: _z.ZodType,
) => {
  const parsedRequest = UseAIRequestSchema.parse(request);
  const {
    system = "You are a helpful assistant.",
    content,
    provider = "google",
    model = "gemini-flash-latest",
    description = "A simple conversation",
  } = parsedRequest;

  if (!GoogleGenAI) {
    const googleModule = await import("@google/genai");
    GoogleGenAI = googleModule.GoogleGenAI;
  }

  const apiKey = parsedRequest.apiKey || getRequiredAPIKey("google");
  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new GoogleGenAI({ apiKey });
    cachedApiKey = apiKey;
  }
  const client = cachedClient;

  const schema = _z.toJSONSchema(zodSchema);

  const response = await client.models.generateContent({
    model: model,
    contents: [{ role: "user", parts: [{ text: content }] }],
    config: {
      responseMimeType: "application/json",
      responseJsonSchema: schema,
      systemInstruction: system,
    },
  });

  return {
    input: parsedRequest,
    output: zodSchema.parse(JSON.parse(response.text || "{}")),
  };
};
