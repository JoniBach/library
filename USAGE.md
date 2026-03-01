# Usage Guide

## Table of Contents
- [Installation](#installation)
- [Using Built-in Providers](#using-built-in-providers)
- [Creating Custom Providers](#creating-custom-providers)
- [Advanced Examples](#advanced-examples)

## Installation

```bash
npm install ai-structured-tooling zod
```

Install provider SDKs as needed:
```bash
npm install openai @anthropic-ai/sdk @google/genai
```

## Using Built-in Providers

### Step 1: Register API Keys

```typescript
import { registerAPIKeys } from 'ai-structured-tooling';

registerAPIKeys({
  openai: process.env.OPENAI_API_KEY,
  anthropic: process.env.ANTHROPIC_API_KEY,
  google: process.env.GEMINI_API_KEY,
});
```

### Step 2: Make Requests

**Simple text response:**
```typescript
import { useAI } from 'ai-structured-tooling';

const response = await useAI({
  system: 'You are a helpful assistant.',
  content: 'What is TypeScript?',
  provider: 'anthropic',
});

const text = await response.chat();
console.log(text);
```

**Structured output:**
```typescript
import { z } from 'zod';

const UserSchema = z.object({
  name: z.string(),
  age: z.number(),
  email: z.string().email(),
});

const response = await useAI(
  {
    system: 'Extract user information.',
    content: 'John Doe is 30 years old, email: john@example.com',
    provider: 'openai',
  },
  UserSchema
);

const user = response.parsed();
console.log(user.name, user.age, user.email);
```

## Creating Custom Providers

### Basic Custom Provider

```typescript
import { 
  registerProvider, 
  registerAPIKey,
  getRequiredAPIKey,
  type ProviderFactory 
} from 'ai-structured-tooling';

const myProvider: ProviderFactory = async (request, zodSchema) => {
  const apiKey = getRequiredAPIKey('myprovider');
  
  // Make your API call
  const response = await fetch('https://api.example.com/chat', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messages: [
        { role: 'system', content: request.system },
        { role: 'user', content: request.content },
      ],
      model: request.model || 'default-model',
    }),
  });
  
  const data = await response.json();
  
  // Parse with the provided schema
  const parsed = zodSchema.parse(data.result);
  
  return {
    input: request,
    output: parsed,
  };
};

// Register the provider
registerProvider('myprovider', myProvider);
registerAPIKey('myprovider', 'your-api-key');

// Use it
const result = await useAI({
  content: 'Hello!',
  provider: 'myprovider',
});
```

### Advanced Custom Provider with Error Handling

```typescript
const robustProvider: ProviderFactory = async (request, zodSchema) => {
  const apiKey = getRequiredAPIKey('robust');
  
  try {
    const response = await fetch('https://api.example.com/generate', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        prompt: request.content,
        system: request.system,
        temperature: 0.7,
        max_tokens: 1000,
      }),
      signal: AbortSignal.timeout(30000), // 30s timeout
    });
    
    if (!response.ok) {
      throw new Error(`API error: ${response.status} ${response.statusText}`);
    }
    
    const data = await response.json();
    
    // Validate and parse
    const parsed = zodSchema.parse(data.output);
    
    return {
      input: request,
      output: parsed,
    };
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Provider 'robust' failed: ${error.message}`);
    }
    throw error;
  }
};

registerProvider('robust', robustProvider);
```

### Custom Provider with Streaming Support

```typescript
const streamingProvider: ProviderFactory = async (request, zodSchema) => {
  const apiKey = getRequiredAPIKey('streaming');
  
  const response = await fetch('https://api.example.com/stream', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      prompt: request.content,
      stream: false, // For structured output, we need complete response
    }),
  });
  
  const data = await response.json();
  const parsed = zodSchema.parse(data);
  
  return {
    input: request,
    output: parsed,
  };
};

registerProvider('streaming', streamingProvider);
```

## Advanced Examples

### Multi-Provider Fallback

```typescript
import { useAI, hasAPIKey } from 'ai-structured-tooling';

async function robustRequest(content: string, schema: z.ZodType) {
  const providers = ['openai', 'anthropic', 'google'];
  
  for (const provider of providers) {
    if (hasAPIKey(provider)) {
      try {
        const response = await useAI(
          { content, provider },
          schema
        );
        return response.parsed();
      } catch (error) {
        console.warn(`Provider ${provider} failed, trying next...`);
        continue;
      }
    }
  }
  
  throw new Error('All providers failed');
}
```

### Dynamic Schema Generation

```typescript
import { z } from 'zod';

function createAnalysisSchema(fields: string[]) {
  const shape: Record<string, z.ZodType> = {};
  
  fields.forEach(field => {
    shape[field] = z.string();
  });
  
  return z.object(shape);
}

const schema = createAnalysisSchema(['title', 'summary', 'sentiment']);

const response = await useAI(
  {
    content: 'Analyze this article...',
    provider: 'anthropic',
  },
  schema
);
```

### Batch Processing

```typescript
async function batchProcess(items: string[]) {
  const ResultSchema = z.object({
    processed: z.string(),
    category: z.string(),
  });
  
  const results = await Promise.all(
    items.map(item =>
      useAI(
        {
          content: `Process: ${item}`,
          provider: 'openai',
        },
        ResultSchema
      ).then(r => r.parsed())
    )
  );
  
  return results;
}
```

### Provider with Retry Logic

```typescript
const retryProvider: ProviderFactory = async (request, zodSchema) => {
  const apiKey = getRequiredAPIKey('retry');
  const maxRetries = 3;
  
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const response = await fetch('https://api.example.com/chat', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          prompt: request.content,
        }),
      });
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      
      const data = await response.json();
      const parsed = zodSchema.parse(data);
      
      return {
        input: request,
        output: parsed,
      };
    } catch (error) {
      if (attempt === maxRetries - 1) throw error;
      
      // Exponential backoff
      await new Promise(resolve => 
        setTimeout(resolve, Math.pow(2, attempt) * 1000)
      );
    }
  }
  
  throw new Error('Max retries exceeded');
};

registerProvider('retry', retryProvider);
```

## Best Practices

1. **Always validate API keys**: Use `hasAPIKey()` before making requests
2. **Handle errors gracefully**: Wrap provider calls in try-catch blocks
3. **Use specific schemas**: Define precise Zod schemas for better validation
4. **Implement timeouts**: Prevent hanging requests with timeouts
5. **Log appropriately**: Add logging for debugging custom providers
6. **Test thoroughly**: Test custom providers with various inputs
7. **Document your providers**: Add JSDoc comments to custom providers

## Troubleshooting

### Provider not found
```typescript
import { isProviderAvailable } from 'ai-structured-tooling';

if (!isProviderAvailable('myprovider')) {
  console.error('Provider not registered');
}
```

### API key issues
```typescript
import { hasAPIKey, getAPIKey } from 'ai-structured-tooling';

if (!hasAPIKey('openai')) {
  console.error('OpenAI API key not registered');
}
```

### Schema validation errors
```typescript
try {
  const response = await useAI({ content: '...' }, schema);
  const data = response.parsed();
} catch (error) {
  if (error instanceof z.ZodError) {
    console.error('Schema validation failed:', error.errors);
  }
}
```
