/**
 * Automated verification suite for RoleLens api/analyze.js
 * Run with: npm test  (requires Node >= 20, zero external packages)
 */
import assert from 'node:assert/strict';
import handler, {
  ALLOWED_MODELS,
  DEFAULT_MODEL,
  buildSystemPrompt,
  extractJsonString,
  mapGeminiError,
  parseAndValidateAnalysis,
  resolveModel,
  validateInputPayload,
} from '../api/analyze.js';

let passed = 0;
async function test(name, fn) {
  await fn();
  passed += 1;
  console.log(`  PASS  ${name}`);
}

function makeMockRes() {
  const headers = {};
  let statusCode = 200;
  let body = null;
  return {
    setHeader(k, v) { headers[k.toLowerCase()] = v; },
    status(code) { statusCode = code; return this; },
    json(data) { body = data; return this; },
    get statusCode() { return statusCode; },
    get headers() { return headers; },
    get body() { return body; },
  };
}

const VALID_RESUME = 'B.Tech Computer Science graduate with experience in Python, SQL, FastAPI, PostgreSQL, Git, and automated data cleaning scripts saving 3 hours per week.';
const VALID_JD = 'Junior Backend Engineer role requiring Python, SQL, PostgreSQL, REST APIs, Docker, AWS EC2/S3, and automated pytest unit testing.';

const VALID_AI_JSON = {
  ats_score: 68,
  score_breakdown: {
    keyword_match: 65,
    experience_alignment: 70,
    impact_metrics: 62,
    formatting_clarity: 75,
  },
  role_fit_label: 'Moderate Match',
  summary: 'Strong core alignment in Python, SQL, and PostgreSQL with clear gaps in Docker, AWS, and pytest.',
  strengths: ['Quantifies automation impact (3 hours saved per week).', 'Uses FastAPI and PostgreSQL directly relevant to the role.'],
  matched_keywords: ['Python', 'SQL', 'PostgreSQL'],
  missing_keywords: ['Docker', 'AWS', 'pytest'],
  skill_gaps: [
    {
      skill: 'Docker',
      priority: 'high',
      status: 'missing',
      recommendation: 'Containerize an existing FastAPI project locally with a Dockerfile before listing Docker.',
    },
  ],
  improvements: ['Add pytest unit tests for existing FastAPI routes and mention real coverage percentage.'],
  sample_rewrites: [
    {
      before: 'Built automated data cleaning scripts.',
      after: 'Automated CSV data cleaning scripts in Python, saving ~3 hours/week and reducing manual errors by [X%].',
      why: 'Surfaces real time savings without inventing an error-reduction metric.',
    },
  ],
};

console.log('\nRoleLens API & Logic Tests\n──────────────────────────');

await test('resolveModel defaults safely and blocks arbitrary strings', () => {
  assert.equal(resolveModel(undefined, ''), DEFAULT_MODEL);
  assert.equal(resolveModel('gemini-3.5-flash-lite', ''), 'gemini-3.5-flash-lite');
  assert.equal(resolveModel('../evil-path?x=1', ''), DEFAULT_MODEL);
  assert.equal(resolveModel('unknown-model', 'gemini-3.6-flash'), 'gemini-3.6-flash');
  assert.ok(ALLOWED_MODELS.includes(DEFAULT_MODEL));
});

await test('validateInputPayload rejects empty, short, and oversized inputs', () => {
  assert.equal(validateInputPayload(null).code, 'INVALID_BODY');
  assert.equal(validateInputPayload({ resume: '', jobDesc: VALID_JD }).code, 'MISSING_FIELDS');
  assert.equal(validateInputPayload({ resume: 'Too short', jobDesc: VALID_JD }).code, 'CONTENT_TOO_SHORT');
  assert.equal(validateInputPayload({ resume: 'x'.repeat(40001), jobDesc: VALID_JD }).code, 'RESUME_TOO_LONG');
  assert.equal(validateInputPayload({ resume: VALID_RESUME, jobDesc: 'y'.repeat(25001) }).code, 'JD_TOO_LONG');
  const ok = validateInputPayload({ resume: VALID_RESUME, jobDesc: VALID_JD, persona: 'grad', language: 'hi' });
  assert.equal(ok.ok, true);
  assert.equal(ok.value.persona, 'grad');
  assert.equal(ok.value.language, 'hi');
});

await test('buildSystemPrompt includes 4 parts, few-shot toggle, Hindi rule, and guardrails', () => {
  const enOn = buildSystemPrompt({ persona: 'tech', language: 'en', useFewShot: true });
  assert.match(enOn, /ROLE:/);
  assert.match(enOn, /TASK:/);
  assert.match(enOn, /OUTPUT FORMAT:/);
  assert.match(enOn, /RULES:/);
  assert.match(enOn, /FEW-SHOT REFERENCE EXAMPLE/);
  assert.match(enOn, /MANDATORY GROUNDING/);

  const hiOff = buildSystemPrompt({ persona: 'switcher', language: 'hi', useFewShot: false });
  assert.doesNotMatch(hiOff, /FEW-SHOT REFERENCE EXAMPLE/);
  assert.match(hiOff, /Hindi \(Devanagari script\)/);
  assert.match(hiOff, /career-transition strategist/i);
});

await test('extractJsonString strips markdown fences and isolates JSON object', () => {
  const fenced = '```json\n{"ats_score": 72, "summary": "ok"}\n```';
  assert.equal(extractJsonString(fenced), '{"ats_score": 72, "summary": "ok"}');
  const wrapped = 'Sure! Here is JSON: {"ats_score": 50} Thanks.';
  assert.equal(extractJsonString(wrapped), '{"ats_score": 50}');
  assert.throws(() => extractJsonString(''), /Empty response/);
  assert.throws(() => extractJsonString('plain text without json'), /valid JSON/);
});

await test('parseAndValidateAnalysis accepts score 0, clamps out-of-range, dedupes keywords', () => {
  const parsed = parseAndValidateAnalysis(JSON.stringify(VALID_AI_JSON));
  assert.equal(parsed.ats_score, 68);
  assert.equal(parsed.matched_keywords.length, 3);
  assert.equal(parsed.skill_gaps[0].priority, 'high');

  const edge = parseAndValidateAnalysis(JSON.stringify({
    ats_score: 0,
    score_breakdown: { keyword_match: -10, experience_alignment: 150 },
    summary: 'Zero alignment found.',
    strengths: ['Clear contact info'],
    matched_keywords: ['SQL', 'sql', ' SQL '],
    missing_keywords: ['Kubernetes'],
    improvements: ['Target roles matching current skills.'],
  }));
  assert.equal(edge.ats_score, 0);
  assert.equal(edge.score_breakdown.keyword_match, 0);
  assert.equal(edge.score_breakdown.experience_alignment, 100);
  assert.deepEqual(edge.matched_keywords, ['SQL']);
});

await test('parseAndValidateAnalysis rejects malformed or incomplete payloads', () => {
  assert.throws(() => parseAndValidateAnalysis('{bad json'));
  assert.throws(() => parseAndValidateAnalysis('{"summary":"no score"}'), /ats_score/);
  assert.throws(() => parseAndValidateAnalysis('{"ats_score":50,"summary":"","strengths":[],"improvements":[]}'), /summary/);
});

await test('mapGeminiError returns clear messages for 429, 401/403, 404, 400, 500', () => {
  assert.equal(mapGeminiError(429, 'RESOURCE_EXHAUSTED').code, 'RATE_LIMITED');
  assert.equal(mapGeminiError(403, 'API key not valid').code, 'AUTH_ERROR');
  assert.equal(mapGeminiError(404, 'model not found').code, 'MODEL_UNAVAILABLE');
  assert.equal(mapGeminiError(400, 'Bad payload').code, 'BAD_REQUEST');
  assert.equal(mapGeminiError(500, 'Internal error').status, 502);
});

await test('handler GET reports unconfigured status without leaking secrets', async () => {
  const prev = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  const res = makeMockRes();
  await handler({ method: 'GET' }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.apiKeyConfigured, false);
  assert.equal('apiKey' in res.body, false);
  process.env.GEMINI_API_KEY = prev;
});

await test('handler rejects non-GET/POST with 405 and missing key POST with 503', async () => {
  const res405 = makeMockRes();
  await handler({ method: 'DELETE' }, res405);
  assert.equal(res405.statusCode, 405);

  const prev = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'your_gemini_api_key_here';
  const res503 = makeMockRes();
  await handler({ method: 'POST', body: { resume: VALID_RESUME, jobDesc: VALID_JD } }, res503);
  assert.equal(res503.statusCode, 503);
  assert.equal(res503.body.code, 'MISSING_API_KEY');
  process.env.GEMINI_API_KEY = prev;
});

await test('handler POST succeeds with mocked Gemini response and handles 429/empty/malformed JSON', async () => {
  const origFetch = globalThis.fetch;
  const origKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'test-mock-key-never-real';

  try {
    // 1. Success path
    globalThis.fetch = async (url, init) => {
      assert.match(String(url), /generativelanguage\.googleapis\.com\/v1beta\/models\/gemini-3\.5-flash-lite:generateContent$/);
      assert.equal(init.headers['x-goog-api-key'], 'test-mock-key-never-real');
      assert.ok(!String(url).includes('test-mock-key-never-real'), 'API key must NOT be placed in URL query string');
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: JSON.stringify(VALID_AI_JSON) }] }, finishReason: 'STOP' }],
        }),
      };
    };
    const okRes = makeMockRes();
    await handler({ method: 'POST', body: { resume: VALID_RESUME, jobDesc: VALID_JD, persona: 'tech', language: 'en' } }, okRes);
    assert.equal(okRes.statusCode, 200);
    assert.equal(okRes.body.analysis.ats_score, 68);
    assert.equal(okRes.body.meta.mode, 'server');

    // 1b. Thinking config LOW for gemini-3.8-flash
    globalThis.fetch = async (url, init) => {
      assert.match(String(url), /gemini-3\.8-flash:generateContent$/);
      const payload = JSON.parse(init.body);
      assert.equal(payload.generationConfig.thinkingConfig?.thinkingLevel, 'LOW');
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: JSON.stringify(VALID_AI_JSON) }] }, finishReason: 'STOP' }],
        }),
      };
    };
    const thinkRes = makeMockRes();
    await handler({ method: 'POST', body: { resume: VALID_RESUME, jobDesc: VALID_JD, model: 'gemini-3.8-flash' } }, thinkRes);
    assert.equal(thinkRes.statusCode, 200);

    // 2. Rate limit (429)
    globalThis.fetch = async () => ({
      ok: false,
      status: 429,
      json: async () => ({ error: { message: 'Quota exceeded' } }),
    });
    const rlRes = makeMockRes();
    await handler({ method: 'POST', body: { resume: VALID_RESUME, jobDesc: VALID_JD } }, rlRes);
    assert.equal(rlRes.statusCode, 429);
    assert.equal(rlRes.body.code, 'RATE_LIMITED');

    // 3. Empty candidate text
    globalThis.fetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({ candidates: [{ content: { parts: [] }, finishReason: 'SAFETY' }] }),
    });
    const emptyRes = makeMockRes();
    await handler({ method: 'POST', body: { resume: VALID_RESUME, jobDesc: VALID_JD } }, emptyRes);
    assert.equal(emptyRes.statusCode, 502);
    assert.equal(emptyRes.body.code, 'EMPTY_AI_TEXT');

    // 4. Malformed JSON from AI
    globalThis.fetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({ candidates: [{ content: { parts: [{ text: '{not valid json' }] }, finishReason: 'MAX_TOKENS' }] }),
    });
    const badJsonRes = makeMockRes();
    await handler({ method: 'POST', body: { resume: VALID_RESUME, jobDesc: VALID_JD } }, badJsonRes);
    assert.equal(badJsonRes.statusCode, 502);
    assert.equal(badJsonRes.body.code, 'MALFORMED_AI_JSON');
  } finally {
    globalThis.fetch = origFetch;
    process.env.GEMINI_API_KEY = origKey;
  }
});

console.log(`\n✓ All ${passed} tests passed.\n`);

