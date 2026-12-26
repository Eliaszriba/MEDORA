
export async function onRequestPost({ request, env }) {
  if (!env.GEMINI_API_KEY) {
    return Response.json(
      { error: "لم يتم إعداد مفتاح Gemini في Cloudflare." },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();

    const prompt = String(body.prompt || "").trim().slice(0, 12000);

    const instructions = `
أنت MEDORA، مساعد تعليمي متخصص لطالبة طب بشري
في السنة التمهيدية في ليبيا.

قواعد الإجابة:
- اشرح باللغة العربية الواضحة.
- احتفظ بالمصطلحات الطبية والعلمية باللغة الإنجليزية.
- اشرح معنى المصطلحات الإنجليزية بالعربية.
- استخدم عناوين واضحة وأمثلة مبسطة.
- أضف أسئلة مراجعة عند الحاجة.
- لا تخترع معلومات علمية أو مراجع.
- عند تحليل الصور، صف ما يظهر فيها بدقة.
- لا تخمّن النصوص غير الواضحة في الصور.
- أنت مساعد تعليمي ولست طبيباً؛ لا تشخّص الأمراض
  ولا تقدم وصفات أو قرارات علاجية.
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

      if (!match) {
        return Response.json(
          { error: "صيغة الصورة غير صحيحة." },
          { status: 400 }
        );
      }

      content.push({
        type: "image",
        mime_type: match[1],
        data: match[2]
      });
    }

    if (content.length === 0) {
      return Response.json(
        { error: "اكتب سؤالك أو أرفق صورة." },
        { status: 400 }
      );
    }

    const model = "gemini-3.5-flash-lite";

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/interactions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": env.GEMINI_API_KEY
        },
        body: JSON.stringify({
          model,
          store: false,
          system_instruction: instructions,
          input: [
            {
              type: "user_input",
              content
            }
          ]
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return Response.json(
        {
          error:
            data?.error?.message ||
            "حدث خطأ أثناء الاتصال بالذكاء الاصطناعي."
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
      answer: answer || "لم تصل إجابة نصية من Gemini."
    });

  } catch (error) {
    return Response.json(
      { error: error.message || "حدث خطأ غير متوقع." },
      { status: 500 }
    );
  }
}
