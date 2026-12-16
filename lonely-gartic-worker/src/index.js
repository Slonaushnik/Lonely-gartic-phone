
const TEXT_MODEL = "@cf/zai-org/glm-4.7-flash";
const IMAGE_MODEL = "@cf/black-forest-labs/flux-1-schnell";
const VISION_MODEL = "@cf/moondream/moondream3.1-9B-A2B";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};

// Добавление CORS-заголовков к ответу
function corsResponse(response) {
  const headers = new Headers(response.headers);

  Object.entries(corsHeaders).forEach(([key, value]) => {
    headers.set(key, value);
  });

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

// Генерация текста
async function generateText(env, prompt) {
  const result = await env.AI.run(TEXT_MODEL, {
    messages: [
      {
        role: "system",
        content: "Ты участник игры Gartic Phone. Придумывай необычные, абсурдные и смешные идеи. Отвечай только самой идеей на русском языке."
      },
      {
        role: "user",
        content: prompt || "Придумай одну случайную идею."
      }
    ],
    temperature: 1.2,
    chat_template_kwargs: {
      enable_thinking: false
    }
  });

  return result.choices?.[0]?.message?.content ?? result;
}

// Перевод описания на английский
async function translatePrompt(env, prompt) {
  const result = await env.AI.run(TEXT_MODEL, {
    messages: [
      {
        role: "system",
        content: "Translate the following image description into English. Preserve every detail, object, action and relationship. Do not add or remove anything. Return only the translation."
      },
      {
        role: "user",
        content: prompt
      }
    ],
    temperature: 0.2,
    chat_template_kwargs: {
      enable_thinking: false
    }
  });

  return result.choices?.[0]?.message?.content ?? result;
}


async function trimDescription(env, prompt) {
  const result = await env.AI.run(TEXT_MODEL, {
    messages: [
      {
        role: "system",
        content: `
			
			Rewrite the image description as exactly ONE short, natural sentence in Russian.

			IMPORTANT RULES:

			1. Describe ONLY the main subject and what it is doing.
			2. Completely ignore the background. NEVER mention the background, even if it is white or empty.
			3. Do not mention colors unless color is essential to identify the object (for example, a red traffic light).
			4. Do not mention outlines, contours, line thickness, shading, or other drawing details.
			5. Do not list every small visual feature. Keep only information necessary to understand what is depicted.
			6. Prefer common, simple words over overly specific descriptions.
			7. Never begin with phrases like "На белом фоне изображён..." or "На картинке нарисован...".

			Your goal is to describe the IDEA of the image, not to provide a detailed visual analysis.

			Example:

			Input: "A bright green balloon with a black outline and a thin gray wavy string is shown against a plain white background."
			Output: "Воздушный шарик висит на верёвочке."

			Input: "A small red car with black wheels is standing on a white road."
			Output: "Маленькая машина стоит на дороге."

			Return ONLY the Russian sentence. No explanations or quotation marks.`
      },
      {
        role: "user",
        content: prompt
      }
    ],
    temperature: 0.2,
    chat_template_kwargs: {
      enable_thinking: false
    }
  });

  return result.choices?.[0]?.message?.content ?? result;
}

// Генерация изображения
async function generateImage(env, prompt) {
  const englishPrompt = await translatePrompt(env, prompt);

  const style = `
    Draw as if you were a five-year-old child in a hurry.
    Use uneven lines, awkward proportions and simple shapes.
    Make it look like a quick amateur MS Paint drawing.
    Use a white background, no shadows or highlights.
    Keep the drawing simple, with minimal details.
  `;

  const result = await env.AI.run(IMAGE_MODEL, {
    prompt: englishPrompt + "\n\n" + style,
    steps: 4
  });

  const binary = atob(result.image);
  const bytes = Uint8Array.from(
    binary,
    char => char.charCodeAt(0)
  );

  return bytes;
}


async function describeImage(env, image) {
  const stream = await env.AI.run(VISION_MODEL, {
    task: "caption",
    image: image,
    caption_length: "long"
  });

  const reader = stream.getReader();
  const decoder = new TextDecoder();

  let rawResult = "";

  while (true) {
    const { done, value } = await reader.read();

    if (done) break;

    rawResult += decoder.decode(value, { stream: true });
  }

  rawResult += decoder.decode();

  const events = rawResult.split(/\r?\n\r?\n/);

  let description = "";

  for (const event of events) {
    const dataLines = event
      .split(/\r?\n/)
      .filter(line => line.startsWith("data:"));

    if (dataLines.length === 0) continue;

    const content = dataLines
      .map(line => line.slice(5).trim())
      .join("\n");

    if (!content || content === "[DONE]") continue;

    try {
      const data = JSON.parse(content);

      if (data.chunk?.caption) {
        description = data.chunk.caption;
      }

      if (data.output?.length) {
        const lastOutput = data.output[data.output.length - 1];

        if (lastOutput.caption) {
          description = lastOutput.caption;
        }
      }
    } catch (error) {
      console.log("Не удалось разобрать SSE-событие:", content);
    }
  }

  return trimDescription(env, description);
}


// Обработка запросов
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Обработка предварительного CORS-запроса
    if (request.method === "OPTIONS") {
      return corsResponse(new Response(null));
    }

    try {
      // Проверка метода запроса
      if (request.method !== "POST") {
        return corsResponse(Response.json({
          error: "Use POST requests"
        }, { status: 405 }));
      }

      const data = await request.json();

      // Генерация идеи
      if (url.pathname === "/text") {
        const result = await generateText(env, data.prompt);

        return corsResponse(Response.json({ result }));
      }

      // Генерация рисунка
      if (url.pathname === "/image") {
        if (!data.prompt) {
          return corsResponse(Response.json({
            error: "Prompt is missing"
          }, { status: 400 }));
        }

        const image = await generateImage(env, data.prompt);

        return corsResponse(new Response(image, {
          headers: {
            "Content-Type": "image/jpeg"
          }
        }));
      }

      // Описание рисунка
      if (url.pathname === "/describe") {
        if (!data.image) {
          return corsResponse(Response.json({
            error: "Image is missing"
          }, { status: 400 }));
        }

        const result = await describeImage(env, data.image);

        return corsResponse(Response.json(result));
      }

      // Неизвестный адрес
      return corsResponse(Response.json({
        error: "Unknown endpoint"
      }, { status: 404 }));

    } catch (error) {
      return corsResponse(Response.json({
        error: error.message
      }, { status: 500 }));
    }
  }
};
