export async function onRequestPost({request, env}) {
 if (!env.GEMINI_API_KEY) return Response.json({error:"لم يتم إعداد مفتاح Gemini المجاني. راجعي دليل التشغيل."},{status:503});
 try {
  const body=await request.json(), prompt=String(body.prompt||"").slice(0,12000);
  const parts=[{text:`أنت MEDORA، مساعد تعليمي لطالبة طب بشري في السنة التمهيدية في ليبيا. اشرح بالعربية مع إبقاء المصطلحات العلمية بالإنجليزية وشرحها. نظّم الإجابة بعناوين وأمثلة وأسئلة مراجعة. لا تخترع معلومات. عند تحليل الصور صف الظاهر فقط ولا تخمّن. لا تشخّص ولا تقدم علاجاً.\n\nطلب الطالبة: ${prompt}`}];
  if(typeof body.image==="string" && body.image.startsWith("data:image/")) {
   const m=body.image.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/);
   if(m) parts.push({inline_data:{mime_type:m[1],data:m[2]}});
  }
  const model=env.GEMINI_MODEL||"gemini-2.5-flash";
  const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,{
   method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":env.GEMINI_API_KEY},
   body:JSON.stringify({contents:[{role:"user",parts}],generationConfig:{temperature:.35,maxOutputTokens:1800}})
  });
  const data=await r.json();
  if(!r.ok)return Response.json({error:data?.error?.message||"تعذر الوصول إلى الذكاء الاصطناعي."},{status:r.status});
  return Response.json({answer:(data.candidates?.[0]?.content?.parts||[]).map(p=>p.text||"").join("\n").trim()||"لم تصل إجابة نصية."});
 } catch(e){return Response.json({error:e.message||"حدث خطأ غير متوقع."},{status:500});}
}