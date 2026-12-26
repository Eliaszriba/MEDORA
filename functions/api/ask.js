
export async function onRequestPost({ request, env }) {
  if (!env.GEMINI_API_KEY) {
    return Response.json(
      { error: "لم يتم إعداد مفتاح Gemini." },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();
    const prompt = String(body.prompt || "").slice(0, 12000);

    if (!prompt && !body.image) {
      return Response.json(
        { error: "اكتب سؤالاً أو أرفق صورة." },
        { status: 400 }
      );
    }

    const instructions = `
أنت MEDORA، مساعد تعليمي لطالبة طب بشري في السنة التمهيدية في ليبيا.
اشرح بالعربية مع إبقاء المصطلحات العلمية بالإنجليزية وشرحها.
نظّم الإجابة بعناوين وأمثلة وأسئلة مراجعة.
لا تخترع معلومات. عند تحليل الصور صف الظاهر فقط ولا تخمّن.
لا تشخّص ولا تقدم علاجاً.
    `;

    const content = [];

    if (prompt) {
      content.push({
        type: "text",
        text: prompt
      });
    }

    if (
      typeof body.image === "string" &&
      body.image.startsWith("data:image/")
    ) {
      const match = body.image.match(
        /^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/
      );

      if (match) {
        content.push({
          type: "image",
          mime_type: match[1],
          data: match[2]
        });
      }
    }

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/interactions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": env.GEMINI_API_KEY
        },
        body: JSON.stringify({
          model: "gemini-3.5-flash-lite",
          store: false,
          system_instruction: instructions,
          input: [{
            type: "message",
            role: "user",
            content
          }]
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return Response.json(
        {
          error:
            data?.error?.message ||
            data?.message ||
            "تعذر الوصول إلى Gemini."
        },
        { status: response.status }
      );
    }

    const answer = (data.steps || [])
      .filter(step => step.type === "model_output")
      .flatMap(step => step.content || [])
      .filter(item => item.type === "text")
      .map(item => item.text || "")
      .join("\n")
      .trim();

    return Response.json({
      answer: answer || "لم تصل إجابة نصية."
    });

  } catch (error) {
    return Response.json(
      { error: error.message || "حدث خطأ غير متوقع." },
      { status: 500 }
    );
  }
}
