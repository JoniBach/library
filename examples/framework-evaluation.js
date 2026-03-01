/**
 * Static Framework Evaluation Demo
 *
 * Runs the same checks across built-in frameworks and reports:
 * - basic text generation
 * - structured output parsing
 * - context memory behavior
 * - streaming support (optional)
 *
 * Usage:
 *   npm run example:evaluate
 */

require("dotenv").config();

const { z } = require("zod");
const {
  setFramework,
  getActiveFrameworkName,
  useFramework,
  useStructured,
  useStream,
  createConversation,
  sendMessage,
  getConversation,
  setSystemMessage,
} = require("../dist");

const OPENAI_API_KEY = process.env.OPENAI_API_KEY || process.env.OPENAI_KEY;
const ANTHROPIC_API_KEY =
  process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_KEY;

const FRAMEWORK_CASES = [
  {
    name: "vercel-ai",
    config: {
      defaultProvider: OPENAI_API_KEY ? "openai" : "anthropic",
    },
  },
  {
    name: "langchain",
    config: {
      defaultProvider: OPENAI_API_KEY ? "openai" : "anthropic",
      ...(OPENAI_API_KEY ? { apiKey: OPENAI_API_KEY } : {}),
      ...(!OPENAI_API_KEY && ANTHROPIC_API_KEY
        ? { apiKey: ANTHROPIC_API_KEY }
        : {}),
    },
  },
  {
    name: "llamaindex",
    config: {
      defaultProvider: "openai",
      ...(OPENAI_API_KEY ? { apiKey: OPENAI_API_KEY } : {}),
    },
  },
  {
    name: "fixie",
    config: {
      defaultModel: "gpt-4o",
      ...(OPENAI_API_KEY ? { apiKey: OPENAI_API_KEY } : {}),
    },
  },
  { name: "native", config: {} },
];

const SummarySchema = z.object({
  topic: z.string(),
  bulletPoints: z.array(z.string()).min(2),
});

const ok = (value, detail = "") => ({ pass: true, value, detail });
const fail = (error) => ({
  pass: false,
  error: error?.message || String(error),
});

const capture = async (fn) => {
  try {
    return await fn();
  } catch (err) {
    return fail(err);
  }
};

async function runTextCheck() {
  const result = await capture(async () => {
    const response = await useFramework({
      prompt: "Reply with exactly: TEXT_CHECK_OK",
      temperature: 0,
      maxTokens: 40,
    });

    return ok(response.text || "", "Returned a text response");
  });

  return {
    name: "text",
    ...result,
  };
}

async function runStructuredCheck() {
  const result = await capture(async () => {
    const structured = await useStructured(
      {
        prompt:
          "Provide a concise JSON summary about API design with 2 bullet points.",
        temperature: 0,
        maxTokens: 220,
      },
      SummarySchema,
    );

    return ok(structured, "Parsed against Zod schema");
  });

  return {
    name: "structured",
    ...result,
  };
}

async function runContextCheck(frameworkName) {
  const result = await capture(async () => {
    const conversationId = createConversation();
    setSystemMessage(
      conversationId,
      "You are a precise assistant. Keep answers short and factual.",
    );

    await sendMessage(
      conversationId,
      "My name is James. Acknowledge in one sentence.",
      {
        provider: "openai",
        temperature: 0,
        maxTokens: 80,
      },
    );

    const followUp = await sendMessage(conversationId, "What is my name?", {
      provider: "openai",
      temperature: 0,
      maxTokens: 40,
    });

    const followUpText = (followUp.text || "").trim();
    const conversation = getConversation(conversationId);
    const hasHistory = Boolean(
      conversation && conversation.messages.length >= 4,
    );

    const inferredMemory = /james/i.test(followUpText);
    const pass = hasHistory && inferredMemory;

    return {
      pass,
      value: {
        response: followUpText,
        messageCount: conversation?.messages.length || 0,
      },
      detail: pass
        ? "Conversation persisted and follow-up referenced prior turn"
        : "Conversation exists, but follow-up did not clearly recall prior turn",
    };
  });

  return {
    name: "context",
    frameworkName,
    ...result,
  };
}

async function runStreamCheck() {
  const result = await capture(async () => {
    const stream = await useStream({
      prompt: "Return STREAM_OK in a short sentence.",
      temperature: 0,
      maxTokens: 40,
    });

    let combined = "";
    for await (const chunk of stream) {
      combined += chunk;
      if (combined.length > 500) {
        break;
      }
    }

    return ok(combined, "Stream API returned iterable chunks");
  });

  return {
    name: "stream",
    ...result,
  };
}

function summarizeChecks(checks) {
  const totals = checks.reduce(
    (acc, check) => {
      if (check.pass) acc.passed += 1;
      else acc.failed += 1;
      return acc;
    },
    { passed: 0, failed: 0 },
  );

  return `${totals.passed}/${checks.length} passed`;
}

async function evaluateFramework(entry) {
  const frameworkStart = Date.now();

  const activation = await capture(async () => {
    setFramework(entry.name, entry.config);
    return ok(getActiveFrameworkName(), "Framework activated");
  });

  if (!activation.pass) {
    return {
      framework: entry.name,
      active: "no",
      summary: "0/4 passed",
      durationMs: Date.now() - frameworkStart,
      checks: [
        {
          name: "activation",
          ...activation,
        },
      ],
    };
  }

  const checks = [];
  checks.push(await runTextCheck());
  checks.push(await runStructuredCheck());
  checks.push(await runContextCheck(entry.name));
  checks.push(await runStreamCheck());

  return {
    framework: entry.name,
    active: "yes",
    summary: summarizeChecks(checks),
    durationMs: Date.now() - frameworkStart,
    checks,
  };
}

function printFrameworkDetails(report) {
  console.log(`\n=== ${report.framework} (${report.summary}) ===`);
  for (const check of report.checks) {
    if (check.pass) {
      console.log(`✅ ${check.name}: ${check.detail || "ok"}`);
    } else {
      console.log(`❌ ${check.name}: ${check.error}`);
    }
  }
}

function printFinalTable(reports) {
  const tableRows = reports.map((r) => ({
    framework: r.framework,
    active: r.active,
    result: r.summary,
    durationMs: r.durationMs,
  }));

  console.log("\n=== Framework Evaluation Summary ===");
  console.table(tableRows);
}

async function main() {
  console.log("🧪 Static Framework Evaluation");
  console.log(
    "Running text, structured, context, and stream checks per framework...\n",
  );

  const reports = [];
  for (const entry of FRAMEWORK_CASES) {
    const report = await evaluateFramework(entry);
    reports.push(report);
    printFrameworkDetails(report);
  }

  printFinalTable(reports);

  const totalChecks = reports.reduce((sum, r) => sum + r.checks.length, 0);
  const totalPasses = reports.reduce(
    (sum, r) => sum + r.checks.filter((c) => c.pass).length,
    0,
  );

  console.log(`\nOverall: ${totalPasses}/${totalChecks} checks passed.`);
  console.log(
    "\nTip: failures can indicate missing dependencies, API keys, or adapter incompatibilities.",
  );
}

main().catch((err) => {
  console.error("Fatal error in framework evaluation:", err?.message || err);
  process.exit(1);
});
