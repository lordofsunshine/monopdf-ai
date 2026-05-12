import pino from "pino";
import {
  DocumentContent,
  GenerateRequest,
  normalizeDocument,
} from "@/lib/document-schema";
import { requestedPageLimit } from "@/lib/page-intent";

const logger = pino({ name: "openrouter" });

type ChatMessage = {
  role: "system" | "user";
  content: string;
};

type ModelInfo = {
  id: string;
  contextLength: number;
};

type ModelCache = {
  expiresAt: number;
  models: ModelInfo[];
};

let modelCache: ModelCache | null = null;

const endpoint = "https://openrouter.ai/api/v1/chat/completions";
const modelsEndpoint = "https://openrouter.ai/api/v1/models";

function estimateTokens(value: string) {
  return Math.ceil(value.length / 3.6);
}

function outputBudget(request: GenerateRequest) {
  if (requestedPageLimit(request) === 1) {
    return 2200;
  }

  if (request.length === "short") {
    return 2600;
  }

  if (request.length === "long") {
    return 6200;
  }

  return 4200;
}

function pageRule(request: GenerateRequest) {
  const limit = requestedPageLimit(request);

  if (!limit) {
    return "Если пользователь указал желаемое количество страниц, строго учитывай это пожелание и меняй плотность, количество секций и длину текста под этот предел.";
  }

  if (limit === 1) {
    return "Пользователь хочет документ на одной странице. Верни компактную структуру, короткие абзацы, не больше 4-6 секций, без больших таблиц, с приоритетом самой важной информации. Итог должен поместиться на одну A4 страницу.";
  }

  return `Пользователь хочет документ максимум на ${limit} страниц. Подгони объем, структуру и таблицы так, чтобы PDF поместился в этот лимит.`;
}

function systemPrompt(request: GenerateRequest) {
  return `Ты профессиональный редактор, дизайнер документов и специалист по верстке PDF.
Пользователь хочет получить красивый, современный, хорошо структурированный PDF.
Верни строго валидный JSON без markdown, без пояснений, без \`\`\`.

Требования:
- Язык документа: ${request.language}.
- Тип документа: ${request.documentType}.
- Стиль: ${request.stylePreset}.
- Формат страницы: A4.
- Длина документа: ${request.length}.
- ${pageRule(request)}
- Учитывай все пожелания пользователя из запроса: количество страниц, тон, структуру, аудиторию, формат, обязательные разделы, ограничения и исходный текст.
- Если пользователь вставил большой исходный текст, сначала выдели главное, затем преврати это в документ нужного типа.
- Документ должен быть аккуратным, современным, легко читаемым.
- Не используй выдуманные факты, если пользователь их не дал.
- Если данных мало, создай универсальную полезную структуру и явно используй нейтральные формулировки.
- Не вставляй HTML.
- Не вставляй markdown.
- Не вставляй CSS.
- Верни только JSON по схеме.

JSON schema:
{
  "title": "string",
  "subtitle": "string",
  "language": "string",
  "documentType": "string",
  "tone": "string",
  "summary": "string",
  "sections": [
    {
      "heading": "string",
      "level": 1,
      "body": ["string"],
      "bullets": ["string"],
      "table": {
        "columns": ["string"],
        "rows": [["string"]]
      },
      "callout": {
        "type": "info | warning | success | quote",
        "text": "string"
      }
    }
  ],
  "footer": "string",
  "metadata": {
    "suggestedFileName": "string",
    "keywords": ["string"]
  }
}`;
}

function buildUserPrompt(request: GenerateRequest) {
  const additions = [
    request.optionalBranding ? `Branding: ${request.optionalBranding}` : "",
    request.optionalSections?.length
      ? `Required sections: ${request.optionalSections.join(", ")}`
      : "",
    request.improvePrompt
      ? "Сначала мысленно улучши запрос, но в ответе верни только финальный JSON документа."
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  return `${request.prompt}${additions ? `\n\n${additions}` : ""}`;
}

function extractJson(text: string) {
  const trimmed = text.trim().replace(/^```(?:json)?/i, "").replace(/```$/g, "").trim();
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");

  if (start === -1 || end === -1 || end <= start) {
    throw new Error("OpenRouter response did not contain JSON");
  }

  return JSON.parse(trimmed.slice(start, end + 1));
}

async function fetchFreeModels() {
  if (modelCache && modelCache.expiresAt > Date.now()) {
    return modelCache.models;
  }

  try {
    const response = await fetch(modelsEndpoint, {
      headers: {
        Authorization: `Bearer ${process.env.OPENROUTER_API_KEY ?? ""}`,
      },
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(`Models API returned ${response.status}`);
    }

    const data = await response.json();
    const models: ModelInfo[] = Array.isArray(data?.data)
      ? data.data
          .map(
            (model: {
              id?: string;
              context_length?: number;
              pricing?: { prompt?: string; completion?: string };
            }) => {
              const id = model.id ?? "";
              const prompt = Number(model.pricing?.prompt ?? 1);
              const completion = Number(model.pricing?.completion ?? 1);
              const free = id.endsWith(":free") || (prompt === 0 && completion === 0);

              if (!free || !id) {
                return null;
              }

              return {
                id,
                contextLength: Number(model.context_length ?? 0),
              };
            },
          )
          .filter(Boolean)
          .sort((a: ModelInfo, b: ModelInfo) => b.contextLength - a.contextLength)
      : [];

    modelCache = {
      expiresAt: Date.now() + 15 * 60 * 1000,
      models,
    };

    return models;
  } catch (error) {
    logger.warn({ error }, "Could not fetch OpenRouter models");
    return [];
  }
}

async function modelCandidates(request: GenerateRequest) {
  const userPrompt = buildUserPrompt(request);
  const requiredContext = estimateTokens(userPrompt) + outputBudget(request) + 1800;
  const dynamicFreeModels = await fetchFreeModels();
  const longContextFree = dynamicFreeModels
    .filter((model) => model.contextLength === 0 || model.contextLength >= requiredContext)
    .slice(0, 8)
    .map((model) => model.id);
  const fallbackPaidModel = process.env.OPENROUTER_PAID_MODEL;
  const configured = process.env.OPENROUTER_MODEL;

  return [
    configured,
    "openrouter/free",
    ...longContextFree,
    "meta-llama/llama-3.2-3b-instruct:free",
    fallbackPaidModel,
  ].filter((model, index, array): model is string => {
    return Boolean(model) && array.indexOf(model) === index;
  });
}

async function chatCompletion(model: string, messages: ChatMessage[], maxTokens: number) {
  const key = process.env.OPENROUTER_API_KEY;

  if (!key) {
    throw new Error("OPENROUTER_API_KEY is missing");
  }

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      "HTTP-Referer": process.env.APP_URL ?? "http://localhost:3000",
      "X-Title": "MonoPDF AI",
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.35,
      max_tokens: maxTokens,
      response_format: {
        type: "json_object",
      },
    }),
  });

  const raw = await response.text();

  if (!response.ok) {
    throw new Error(`OpenRouter ${model} returned ${response.status}: ${raw.slice(0, 500)}`);
  }

  const data = JSON.parse(raw);
  const content = data?.choices?.[0]?.message?.content;

  if (typeof content === "string") {
    return content;
  }

  if (Array.isArray(content)) {
    return content.map((part) => part?.text ?? "").join("");
  }

  throw new Error("OpenRouter returned empty content");
}

async function runWithFallbacks(request: GenerateRequest, messages: ChatMessage[]) {
  const candidates = await modelCandidates(request);
  const attemptsPerModel = Number(process.env.OPENROUTER_MODEL_ATTEMPTS ?? 2);
  let lastError: unknown = null;

  for (const model of candidates) {
    for (let attempt = 0; attempt < attemptsPerModel; attempt += 1) {
      try {
        const retryMessage: ChatMessage[] =
          attempt === 0
            ? messages
            : [
                ...messages,
                {
                  role: "user",
                  content:
                    "Предыдущий ответ был непригоден: верни только валидный JSON строго по схеме, без markdown, без текста вокруг JSON.",
                },
              ];
        const text = await chatCompletion(model, retryMessage, outputBudget(request));
        const json = extractJson(text);
        return normalizeDocument(json);
      } catch (error) {
        lastError = error;
        logger.warn({ model, attempt: attempt + 1, error }, "OpenRouter attempt failed");
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error("All OpenRouter models failed");
}

export async function generateDocument(request: GenerateRequest): Promise<DocumentContent> {
  return runWithFallbacks(request, [
    {
      role: "system",
      content: systemPrompt(request),
    },
    {
      role: "user",
      content: buildUserPrompt(request),
    },
  ]);
}

export async function repairDocument(
  request: GenerateRequest,
  document: DocumentContent,
  issues: string[],
): Promise<DocumentContent> {
  return runWithFallbacks(request, [
    {
      role: "system",
      content: systemPrompt(request),
    },
    {
      role: "user",
      content: `Исправь структуру документа с учетом проблем визуальной проверки. Верни только валидный JSON по исходной схеме.

Проблемы:
${issues.slice(0, 12).map((issue) => `- ${issue}`).join("\n")}

Текущий JSON:
${JSON.stringify(document)}`,
    },
  ]);
}
