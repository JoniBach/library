import { UseAIRequest, UseAIRequestSchema, getRequiredAPIKey } from "./utils";
import { z as _z } from "zod";
import { GoogleGenAI } from "@google/genai";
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

  const client = new GoogleGenAI({
    apiKey: getRequiredAPIKey("google"),
  });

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
