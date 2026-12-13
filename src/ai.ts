// ============================================================================
// MU'EEN AI ENGINE — MULTI-PROVIDER WATERFALL FALLBACK (GEMINI + GROQ + OPENROUTER)
// ============================================================================

export interface ObjectiveQuestion {
    id: string;
    displayNumber: number;
    type: 'mcq' | 'tf';
    text: string;
    options: string[];
    correctIndex: number;
    points: number;
    reference: string;
    topic: string;
  }
  
  export interface EssayQuestion {
    id: string;
    displayNumber: number;
    text: string;
    modelAnswer: string;
    points: number;
    reference: string;
    topic: string;
  }
  
  export interface ExamVariant {
    modelLetter: string;
    totalObjectivePoints: number;
    totalEssayPoints: number;
    objectiveQuestions: ObjectiveQuestion[];
    essayQuestions: EssayQuestion[];
  }
  
  export interface GeneratedExam {
    id: string;
    title: string;
    subject: string;
    gradeLevel: string;
    createdAt: string;
    variants: Record<string, ExamVariant>;
  }
  
  interface GenerateExamPayload {
    sourceText: string;
    customInstructions?: string;
    uploadedFile?: File | null;
    subject: string;
    preset: string;
    customConfig: {
      totalQuestions: number;
      mcqPct: number;
      tfPct: number;
      essayPct: number;
      difficulty: string;
    };
    questionCount: number;
    variantsCount: number;
    examTitle: string;
    gradeLevel: string;
  }
  
  interface GradeSubmissionPayload {
    exam: GeneratedExam;
    modelLetter: string;
    answersMap: Record<string, number>;
    studentName: string;
    studentCode?: string;
    mode?: string;
  }
  
  // قراءة المفاتيح سواء في بيئة Vite أو Node
  function getEnvKey(keyName: string): string {
    try {
      const viteEnv = (import.meta as any)?.env;
      if (viteEnv && viteEnv[keyName]) return String(viteEnv[keyName]).trim();
    } catch {}
    try {
      if (typeof process !== 'undefined' && process.env && process.env[keyName]) {
        return String(process.env[keyName]).trim();
      }
    } catch {}
    return '';
  }
  
  // تحويل الملف المرفوع إلى Base64
  async function fileToBase64(file: File): Promise<{ base64: string; mimeType: string }> {
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    return {
      base64: btoa(binary),
      mimeType: file.type || 'application/pdf',
    };
  }
  
  // استخراج نص مبدئي من ملفات Word (.docx) أو النصوص في المتصفح لدعم Groq و OpenRouter
  async function extractFallbackTextFromFile(file: File): Promise<string> {
    const nameLower = file.name.toLowerCase();
    try {
      if (nameLower.endsWith('.txt') || nameLower.endsWith('.md')) {
        return await file.text();
      }
      if (nameLower.endsWith('.docx')) {
        // استخراج النصوص العربية والإنجليزية من داخل XML ملف Word المضغوط
        const buffer = await file.arrayBuffer();
        const decoder = new TextDecoder('utf-8', { fatal: false });
        const raw = decoder.decode(new Uint8Array(buffer));
        const xmlMatches = raw.match(/<w:t[^>]*>([^<]+)<\/w:t>/g);
        if (xmlMatches && xmlMatches.length > 0) {
          return xmlMatches
            .map((tag) => tag.replace(/<[^>]+>/g, ''))
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 28000);
        }
      }
    } catch {}
    return '';
  }
  
  // حساب توزيع الأسئلة بدقة بناءً على القالب المختار
  function computeQuestionBreakdown(payload: GenerateExamPayload) {
    const total = Math.max(5, Math.min(60, payload.questionCount || 10));
    let mcqPct = 60;
    let tfPct = 20;
    let essayPct = 20;
  
    switch (payload.preset) {
      case 'quick_quiz':
        mcqPct = 100; tfPct = 0; essayPct = 0;
        break;
      case 'monthly_exam':
        mcqPct = 50; tfPct = 20; essayPct = 30;
        break;
      case 'auto_grade':
        mcqPct = 70; tfPct = 30; essayPct = 0;
        break;
      case 'top_students':
        mcqPct = 60; tfPct = 0; essayPct = 40;
        break;
      case 'custom':
        mcqPct = payload.customConfig?.mcqPct ?? 60;
        tfPct = payload.customConfig?.tfPct ?? 20;
        essayPct = payload.customConfig?.essayPct ?? 20;
        break;
    }
  
    const sum = mcqPct + tfPct + essayPct || 100;
    const mcqCount = Math.round((total * mcqPct) / sum);
    const tfCount = Math.round((total * tfPct) / sum);
    let essayCount = Math.max(0, total - mcqCount - tfCount);
    const adjustedMcq = mcqCount + (total - (mcqCount + tfCount + essayCount));
  
    return {
      total,
      mcqCount: Math.max(0, adjustedMcq),
      tfCount: Math.max(0, tfCount),
      essayCount: Math.max(0, essayCount),
    };
  }
  
  // بناء موجه التعليمات الصارم بصيغة JSON موحدة لكل الموديلات
  function buildStrictExamPrompt(payload: GenerateExamPayload, extractedText: string): string {
    const { total, mcqCount, tfCount, essayCount } = computeQuestionBreakdown(payload);
    const difficultyNote =
      payload.preset === 'top_students'
        ? 'مستويات عليا من التفكير والفهم والتطبيق العميق'
        : 'متدرجة من السهل للمتوسط ثم أسئلة للتمييز';
  
    return `أنت خبير تربوي ومصمم امتحانات محترف للمناهج العربية.
  المطلوب: إعداد امتحان بعنوان "${payload.examTitle}" في مادة "${payload.subject}" للصف "${payload.gradeLevel}".
  
  القواعد الصارمة:
  1. التزم التزاماً تاماً بالمحتوى المرفق فقط (Zero Hallucination) ولا تضع أي سؤال من خارج النص أو الملف المرفق.
  2. إجمالي عدد الأسئلة المطلوبة بالضبط هو (${total}) سؤالاً موزعة كالتالي:
     - أسئلة اختيار من متعدد (mcq): ${mcqCount} سؤال (كل سؤال له 4 اختيارات بالضبط، وإجابة واحدة صحيحة).
     - أسئلة صح أم خطأ (tf): ${tfCount} سؤال (الاختيارات يجب أن تكون ["صواب", "خطأ"] بالضبط).
     - أسئلة مقالية قصيرة (essay): ${essayCount} سؤال (مع كتابة الإجابة النموذجية المختصرة).
  3. مستوى الصعوبة: ${difficultyNote}.
  4. اكتب لكل سؤال مرجعاً مختصراً من الدرس في حقل reference (مثل: "الفقرة الأولى" أو "ص 3") واسم الدرس أو الجزئية في حقل topic لتحديد نقاط ضعف الطالب لاحقاً.
  ${payload.customInstructions ? `5. توجيهات إضافية من المعلم يجب تنفيذها بدقة: ${payload.customInstructions}` : ''}
  
  أعد النتيجة بصيغة JSON صالحة فقط بدون أي نص خارجي أو علامات Markdown، مطابقاً للهيكل التالي تماماً:
  {
    "objectiveQuestions": [
      {
        "type": "mcq",
        "text": "نص السؤال هنا",
        "options": ["الاختيار الأول", "الاختيار الثاني", "الاختيار الثالث", "الاختيار الرابع"],
        "correctIndex": 0,
        "points": 1,
        "reference": "ص 1 - التعريف",
        "topic": "عنوان الدرس أو الجزئية"
      }
    ],
    "essayQuestions": [
      {
        "text": "نص السؤال المقالي هنا",
        "modelAnswer": "الإجابة النموذجية هنا",
        "points": 2,
        "reference": "ص 2",
        "topic": "عنوان الجزئية"
      }
    ]
  }
  
  ${extractedText ? `--- محتوى الدرس المرجعي ---\n${extractedText.slice(0, 32000)}` : ''}`;
  }
  
  // تنظيف وتحويل رد الموديل إلى كائن JSON مضمون
  function parseModelJsonResponse(rawText: string): {
    objectiveQuestions: any[];
    essayQuestions: any[];
  } {
    let cleaned = String(rawText || '').trim();
    // إزالة ```json و ``` إن وجدت
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
      cleaned = cleaned.slice(firstBrace, lastBrace + 1);
    }
  
    const parsed = JSON.parse(cleaned);
    if (!parsed || (!Array.isArray(parsed.objectiveQuestions) && !Array.isArray(parsed.essayQuestions))) {
      throw new Error('INVALID_JSON_STRUCTURE');
    }
  
    return {
      objectiveQuestions: Array.isArray(parsed.objectiveQuestions) ? parsed.objectiveQuestions : [],
      essayQuestions: Array.isArray(parsed.essayQuestions) ? parsed.essayQuestions : [],
    };
  }
  
  // خلط المصفوفة بشكل عشوائي لتوليد نماذج منع الغش (أ، ب، ج)
  function shuffleArray<T>(items: T[]): T[] {
    const arr = [...items];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
  
  // بناء النماذج المتعددة (أ، ب، ج) مع إعادة ترقيم الأسئلة وخلط اختيارات MCQ بأمان
  function buildExamVariants(
    rawObjective: any[],
    rawEssay: any[],
    variantsCount: number
  ): Record<string, ExamVariant> {
    const normalizedObjective: ObjectiveQuestion[] = rawObjective.map((q, idx) => {
      const isTf = q.type === 'tf' || (Array.isArray(q.options) && q.options.length === 2);
      const options: string[] = isTf
        ? ['صواب', 'خطأ']
        : Array.isArray(q.options) && q.options.length >= 2
        ? q.options.slice(0, 4).map(String)
        : ['الخيار أ', 'الخيار ب', 'الخيار ج', 'الخيار د'];
  
      const safeCorrectIdx =
        typeof q.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex < options.length
          ? q.correctIndex
          : 0;
  
      return {
        id: `obj_${idx + 1}`,
        displayNumber: idx + 1,
        type: isTf ? 'tf' : 'mcq',
        text: String(q.text || `سؤال رقم ${idx + 1}`),
        options,
        correctIndex: safeCorrectIdx,
        points: Number(q.points) > 0 ? Number(q.points) : 1,
        reference: String(q.reference || 'المصدر المرفق'),
        topic: String(q.topic || 'مفاهيم الدرس'),
      };
    });
  
    const normalizedEssay: EssayQuestion[] = rawEssay.map((eq, idx) => ({
      id: `essay_${idx + 1}`,
      displayNumber: normalizedObjective.length + idx + 1,
      text: String(eq.text || `سؤال مقالي رقم ${idx + 1}`),
      modelAnswer: String(eq.modelAnswer || 'راجع فقرة الشرح في الدرس.'),
      points: Number(eq.points) > 0 ? Number(eq.points) : 2,
      reference: String(eq.reference || 'المصدر المرفق'),
      topic: String(eq.topic || 'أسئلة الفهم والتطبيق'),
    }));
  
    const letters = ['أ', 'ب', 'ج'].slice(0, Math.max(1, Math.min(3, variantsCount || 1)));
    const variants: Record<string, ExamVariant> = {};
  
    letters.forEach((letter, vIdx) => {
      // النموذج (أ) يحافظ على الترتيب الأصلي، بينما (ب) و (ج) يبعثران الأسئلة والاختيارات لمنع الغش
      const objList = vIdx === 0 ? [...normalizedObjective] : shuffleArray(normalizedObjective);
      const essayList = vIdx === 0 ? [...normalizedEssay] : shuffleArray(normalizedEssay);
  
      const mappedObj = objList.map((q, idx) => {
        if (vIdx === 0 || q.type === 'tf') {
          return { ...q, displayNumber: idx + 1 };
        }
        // بعثرة اختيارات MCQ مع الحفاظ على فهرس الإجابة الصحيحة بدقة
        const correctText = q.options[q.correctIndex];
        const shuffledOptions = shuffleArray(q.options);
        const newCorrectIndex = Math.max(0, shuffledOptions.indexOf(correctText));
        return {
          ...q,
          displayNumber: idx + 1,
          options: shuffledOptions,
          correctIndex: newCorrectIndex,
        };
      });
  
      const mappedEssay = essayList.map((eq, idx) => ({
        ...eq,
        displayNumber: mappedObj.length + idx + 1,
      }));
  
      const totalObjectivePoints = mappedObj.reduce((sum, q) => sum + q.points, 0);
      const totalEssayPoints = mappedEssay.reduce((sum, eq) => sum + eq.points, 0);
  
      variants[letter] = {
        modelLetter: letter,
        totalObjectivePoints,
        totalEssayPoints,
        objectiveQuestions: mappedObj,
        essayQuestions: mappedEssay,
      };
    });
  
    return variants;
  }
  
  // ============================================================================
  // مزود ١ و ٢: استدعاء Google Gemini (يدعم PDF والصور والنصوص)
  // ============================================================================
  async function callGeminiProvider(
    modelName: string,
    promptText: string,
    fileData: { base64: string; mimeType: string } | null
  ): Promise<string> {
    const apiKey = getEnvKey('VITE_GEMINI_API_KEY');
    if (!apiKey) throw new Error('MISSING_GEMINI_KEY');
  
    const parts: any[] = [{ text: promptText }];
    if (fileData) {
      parts.unshift({
        inline_data: {
          mime_type: fileData.mimeType,
          data: fileData.base64,
        },
      });
    }
  
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: {
            temperature: 0.25,
            responseMimeType: 'application/json',
          },
        }),
      }
    );
  
    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(`GEMINI_${modelName}_HTTP_${response.status}: ${errText}`);
    }
  
    const data = await response.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error(`GEMINI_${modelName}_EMPTY_RESPONSE`);
    return text;
  }
  
  // ============================================================================
  // مزود ٣: استدعاء Groq السريع (Llama 3.3 70B) للنصوص وملفات Word
  // ============================================================================
  async function callGroqProvider(promptText: string): Promise<string> {
    const apiKey = getEnvKey('VITE_GROQ_API_KEY');
    if (!apiKey) throw new Error('MISSING_GROQ_KEY');
  
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        temperature: 0.25,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: 'أنت مساعد خبير في إعداد الامتحانات المدرسية باللغة العربية. أجب دائماً بصيغة JSON صالحة فقط.',
          },
          { role: 'user', content: promptText },
        ],
      }),
    });
  
    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(`GROQ_HTTP_${response.status}: ${errText}`);
    }
  
    const data = await response.json();
    const text = data?.choices?.[0]?.message?.content;
    if (!text) throw new Error('GROQ_EMPTY_RESPONSE');
    return text;
  }
  
  // ============================================================================
  // مزود ٤: استدعاء OpenRouter (توجيه تلقائي للموديلات المجانية + دعم الصور)
  // ============================================================================
  async function callOpenRouterProvider(
    promptText: string,
    fileData: { base64: string; mimeType: string } | null
  ): Promise<string> {
    const apiKey = getEnvKey('VITE_OPENROUTER_API_KEY');
    if (!apiKey) throw new Error('MISSING_OPENROUTER_KEY');
  
    const isImage = fileData && fileData.mimeType.startsWith('image/');
    const modelId = isImage ? 'google/gemini-2.0-flash-exp:free' : 'openrouter/free';
  
    const userContent: any = isImage
      ? [
          { type: 'text', text: promptText },
          {
            type: 'image_url',
            image_url: { url: `data:${fileData!.mimeType};base64,${fileData!.base64}` },
          },
        ]
      : promptText;
  
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'HTTP-Referer': typeof window !== 'undefined' ? window.location.origin : 'https://mueen.edu',
        'X-Title': 'Mueen AI Exam Generator',
      },
      body: JSON.stringify({
        model: modelId,
        temperature: 0.25,
        messages: [
          {
            role: 'system',
            content: 'أنت مساعد خبير في إعداد الامتحانات المدرسية باللغة العربية. أجب بصيغة JSON صالحة فقط بدون أي مقدمات.',
          },
          { role: 'user', content: userContent },
        ],
      }),
    });
  
    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(`OPENROUTER_HTTP_${response.status}: ${errText}`);
    }
  
    const data = await response.json();
    const text = data?.choices?.[0]?.message?.content;
    if (!text) throw new Error('OPENROUTER_EMPTY_RESPONSE');
    return text;
  }
  
  // ============================================================================
  // الخدمة الرئيسية المصدّرة لملف App.tsx
  // ============================================================================
  export const MuEenBackendService = {
    async generateExamFromSource(payload: GenerateExamPayload): Promise<GeneratedExam> {
      let fileData: { base64: string; mimeType: string } | null = null;
      let extractedText = (payload.sourceText || '').trim();
  
      if (payload.uploadedFile) {
        const nameLower = payload.uploadedFile.name.toLowerCase();
        const isDocx =
          nameLower.endsWith('.docx') ||
          payload.uploadedFile.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  
        // استخراج النص من ملف Word لدعم جميع الموديلات (Gemini + Groq + OpenRouter)
        if (isDocx) {
          const docxText = await extractFallbackTextFromFile(payload.uploadedFile);
          if (docxText) {
            extractedText = `${extractedText}\n${docxText}`.trim();
          }
        } else {
          // ملف PDF أو صورة يُجهَّز كـ Base64 لموديلات الرؤية والمستندات
          fileData = await fileToBase64(payload.uploadedFile);
          const fallbackTxt = await extractFallbackTextFromFile(payload.uploadedFile);
          if (fallbackTxt) {
            extractedText = `${extractedText}\n${fallbackTxt}`.trim();
          }
        }
      }
  
      const promptText = buildStrictExamPrompt(payload, extractedText);
      const isPdf = fileData?.mimeType === 'application/pdf';
      const isImage = fileData?.mimeType.startsWith('image/');
  
      // بناء سلسلة المحاولات الذكية حسب نوع المدخلات والمفاتيح المتوفرة
      const providers: Array<{ name: string; run: () => Promise<string> }> = [];
  
      // 1. إذا كان الإدخال نصياً فقط (أو Word مستخرج نصه) ومتاح Groq -> نضعه أو نضعه بعد Gemini
      if (getEnvKey('VITE_GEMINI_API_KEY')) {
        providers.push({
          name: 'Gemini 2.5 Flash',
          run: () => callGeminiProvider('gemini-2.5-flash', promptText, fileData),
        });
        providers.push({
          name: 'Gemini 2.5 Flash-Lite',
          run: () => callGeminiProvider('gemini-2.5-flash-lite', promptText, fileData),
        });
      }
  
      // 2. Groq يقبل النصوص (وليس PDF خام بدون نص مستخرج)
      if (getEnvKey('VITE_GROQ_API_KEY') && !isPdf && !isImage && extractedText.length > 20) {
        providers.push({
          name: 'Groq Llama 3.3 70B',
          run: () => callGroqProvider(promptText),
        });
      }
  
      // 3. OpenRouter يقبل النصوص والصور (وليس PDF خام)
      if (getEnvKey('VITE_OPENROUTER_API_KEY') && !isPdf && (isImage || extractedText.length > 20)) {
        providers.push({
          name: 'OpenRouter Free Auto',
          run: () => callOpenRouterProvider(promptText, fileData),
        });
      }
  
      if (providers.length === 0) {
        throw new Error(
          'لم يتم العثور على مفتاح API صالح في ملف .env (VITE_GEMINI_API_KEY أو VITE_GROQ_API_KEY أو VITE_OPENROUTER_API_KEY).'
        );
      }
  
      let rawJsonText = '';
      let lastError: any = null;
  
      for (const provider of providers) {
        try {
          rawJsonText = await provider.run();
          const parsed = parseModelJsonResponse(rawJsonText);
          const variants = buildExamVariants(
            parsed.objectiveQuestions,
            parsed.essayQuestions,
            payload.variantsCount
          );
  
          return {
            id: `exam_${Date.now().toString(36)}`,
            title: payload.examTitle,
            subject: payload.subject,
            gradeLevel: payload.gradeLevel,
            createdAt: new Date().toLocaleDateString('ar-EG'),
            variants,
          };
        } catch (err) {
          lastError = err;
          console.warn(`[Mu'een AI Fallback] تعذر التوليد عبر ${provider.name}، جاري الانتقال للبديل التالي...`, err);
        }
      }
  
      throw new Error(
        lastError?.message?.includes('429') || lastError?.message?.includes('503')
          ? 'يوجد ضغط مرتفع حالياً على جميع خوادم الذكاء الاصطناعي المجانية (high demand 503). انتظر ثواني وأعد المحاولة.'
          : 'تعذر توليد الامتحان من المحتوى المرفق. تأكد من وضوح النص أو صحة مفتاح الـ API وأعد المحاولة.'
      );
    },
  
    async gradeSubmissionServerSide(payload: GradeSubmissionPayload) {
      const variant = payload.exam.variants[payload.modelLetter] || payload.exam.variants['أ'];
      if (!variant) {
        throw new Error('نموذج الامتحان غير موجود');
      }
  
      let objectiveScore = 0;
      const weakTopicsSet = new Set<string>();
  
      variant.objectiveQuestions.forEach((q) => {
        const studentChoice = payload.answersMap[q.id];
        if (studentChoice !== undefined && studentChoice === q.correctIndex) {
          objectiveScore += q.points;
        } else {
          if (q.topic) weakTopicsSet.add(q.topic);
        }
      });
  
      return {
        id: `sub_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        examId: payload.exam.id,
        studentName: payload.studentName,
        modelLetter: payload.modelLetter,
        objectiveScore,
        maxObjectiveScore: variant.totalObjectivePoints,
        essayScore: 0,
        maxEssayScore: variant.totalEssayPoints,
        weakTopics: Array.from(weakTopicsSet),
        submittedAt: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
      };
    },
  };