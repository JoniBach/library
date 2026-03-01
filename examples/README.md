# AI Structured Tooling Examples

This directory contains examples demonstrating how to use the AI Structured Tooling library with API keys loaded from environment variables.

## Setup

1. Create a `.env` file in the root directory with your API keys:

```env
ANTHROPIC_API_KEY=sk-ant-...
OPENAI_API_KEY=sk-...
GEMINI_API_KEY=AIza...
OPENAI_ORG_ID=org-...
GEMINI_PROJECT_ID=your-project-id
```

2. Install dependencies:

```bash
npm install dotenv
```

3. Run the examples:

```bash
node examples/env-setup.js
```

For the config-driven agent example:

```bash
npm run example:config
```

## Available Examples

### `env-setup.js`

Demonstrates:

- Loading API keys from `.env` file using `dotenv`
- Registering multiple API keys at once
- Simple text responses
- Basic structured output (JSON parsing)
- Multi-provider usage
- Complex structured data extraction

### `zod-schemas.js`

Demonstrates:

- **Full Zod schema support** for type-safe structured output
- Person data extraction with validation
- Sentiment analysis with enums and number constraints
- Complex nested object schemas
- Cross-provider schema compatibility

### `config-agent-demo.js`

Demonstrates:

- Creating agents from JSON config files (`runtime.kind = provider/framework`)
- Structured output via `io.schemaRef`
- Tool wiring via `io.toolRefs`
- Registering schema/tool references with `registerAgentSchema` / `registerAgentTool`
- Per-agent API key resolution from config (`apiKeys` with `${ENV_VAR}` tokens)

## Zod Schema Support

**All providers (OpenAI, Anthropic, Google) support Zod schemas for structured output!**

### Usage

```javascript
import { z } from "zod";
import { useAI } from "../src/ai/providers/index.js";

const PersonSchema = z.object({
  name: z.string(),
  age: z.number(),
  hobbies: z.array(z.string()),
});

const response = await useAI(
  {
    system: "Extract person information",
    content: "Sarah is 25 and loves reading",
    provider: "openai",
  },
  PersonSchema,
);

const person = response.parsed(); // Fully typed and validated!
console.log(person.name); // "Sarah"
console.log(person.age); // 25
```

### Provider Implementation

- **OpenAI**: Uses `zodResponseFormat()` for native structured output
- **Anthropic**: Uses `betaZodOutputFormat()` for structured outputs
- **Google**: Converts Zod to JSON Schema for structured generation

### Schema Features Supported

- Primitive types (string, number, boolean)
- Arrays and objects
- Enums with validation
- Optional fields
- Nested objects
- Number constraints (min, max)
- String validation patterns

## API Key Management

The library provides several functions for managing API keys:

```typescript
import {
  registerAPIKey,
  registerAPIKeys,
  getAPIKey,
  hasAPIKey,
} from "../src/ai/providers/index.js";

// Register single key
registerAPIKey("openai", "sk-...");

// Register multiple keys
registerAPIKeys({
  anthropic: process.env.ANTHROPIC_API_KEY,
  openai: process.env.OPENAI_API_KEY,
  google: process.env.GEMINI_API_KEY,
});

// Check if key exists
if (hasAPIKey("anthropic")) {
  // Use anthropic provider
}
```

## Environment Variables

The example expects these environment variables:

- `ANTHROPIC_API_KEY` - Anthropic Claude API key
- `OPENAI_API_KEY` - OpenAI API key
- `OPENAI_ORG_ID` - OpenAI organization ID (optional)
- `GEMINI_API_KEY` - Google Gemini API key
- `GEMINI_PROJECT_ID` - Google Cloud project ID (optional)
