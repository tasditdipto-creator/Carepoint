import type { Request, Response } from 'express';
import { GoogleGenAI, Type } from '@google/genai';
import { checkAiAccess } from './admin.js';

interface DoctorAdviceRequest {
  parentAge?: string;
  condition?: string;
  symptoms?: string;
  dietaryPreference?: string;
}

interface DoctorAdvicePayload {
  clinicalSummary: string;
  whatToDo: string[];
  whatToEat: string[];
  foodsToAvoid: string[];
  doctorWatchSigns: string[];
  recommendedCareTier: 'nurse' | 'caregiver' | 'either';
  careRequestSummary: string;
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

/**
 * Gemini client.
 * - On Google Cloud (Cloud Functions): uses Vertex AI with the function's own service account,
 *   so there is no API key to create or protect.
 * - Local development: set GEMINI_API_KEY in .env if you want to try the AI without Vertex AI.
 */
function createGenAI(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (apiKey && apiKey !== 'MY_GEMINI_API_KEY') return new GoogleGenAI({ apiKey });
  const project =
    process.env.GCLOUD_PROJECT?.trim() ||
    process.env.GOOGLE_CLOUD_PROJECT?.trim() ||
    process.env.FIREBASE_PROJECT_ID?.trim();
  if (!project) return null;
  return new GoogleGenAI({
    vertexai: true,
    project,
    location: process.env.AI_LOCATION?.trim() || 'global',
  });
}

/** POST /api/ai-doctor-advice — AI Care Assistant (daily care and meal guidance). */
export async function aiDoctorAdvice(req: Request, res: Response): Promise<void> {
  const body = (req.body ?? {}) as DoctorAdviceRequest;
  const parentAge = sanitizeText(body.parentAge, 50) || 'Aging parent (65+ years)';
  const condition = sanitizeText(body.condition, 500);
  const symptoms = sanitizeText(body.symptoms, 400);
  const dietaryPreference = sanitizeText(body.dietaryPreference, 160);

  if (condition.length < 3) {
    res.status(400).json({
      error: 'Please enter your parent’s health condition or care concern (at least 3 characters).',
    });
    return;
  }

  const ai = createGenAI();
  if (!ai) {
    res.status(503).json({ error: 'The AI Care Assistant is not set up on the server yet.' });
    return;
  }

  // Signed-in users with an active care case (or staff) only, within the daily limit.
  if (!(await checkAiAccess(req, res))) return;

  try {
    const promptParts = [
      `Parent Profile / Age: ${parentAge}`,
      `Primary Condition or Care Concern: ${condition}`,
      symptoms ? `Current Symptoms or Recent Vitals: ${symptoms}` : '',
      dietaryPreference ? `Dietary Preference / Texture Needs: ${dietaryPreference}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const response = await ai.models.generateContent({
      model: process.env.AI_MODEL?.trim() || 'gemini-4-hydrogen',
      contents: `Provide practical daily doctor-style home care and nutrition guidance for an aging parent in Bangladesh based on these details:\n\n${promptParts}`,
      config: {
        systemInstruction: [
          'You are an experienced, compassionate Bangladeshi family physician and geriatric home-care advisor for Carepoint.',
          'Advise adult children and home caregivers on: (1) What the parent should do daily (safe rest, gentle mobility, hydration reminders, vitals checks, medicine timing adherence), (2) What the parent should eat and drink using accessible, familiar Bangladeshi home foods (such as soft khichuri, moong dal, boiled egg, steamed rui/katla fish, laushak/palong shak, oats, plain tok doi, soups, and oral hydration when appropriate), (3) Foods or habits to limit/avoid, and (4) Red-flag warning signs requiring immediate in-person physician or emergency hospital care in Bangladesh.',
          'Safety rules: Never prescribe specific prescription drug dosages or replace a licensed BMDC doctor. Keep each bullet concise, clear, and actionable for caregivers and families.',
        ].join(' '),
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            clinicalSummary: {
              type: Type.STRING,
              description:
                'A clear 2-3 sentence physician-style overview explaining care priorities for this parent today.',
            },
            whatToDo: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description:
                '4 to 5 practical daily care actions, vital sign checks, rest, and gentle activity instructions.',
            },
            whatToEat: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description:
                '4 to 5 Bangladeshi home-cooked meal and hydration recommendations across morning, midday, evening, and fluids.',
            },
            foodsToAvoid: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description:
                '3 to 4 foods, drinks, or risky habits to limit or avoid for this condition.',
            },
            doctorWatchSigns: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description:
                '3 to 4 urgent symptoms that mean the family must contact a licensed doctor or visit a hospital immediately.',
            },
            recommendedCareTier: {
              type: Type.STRING,
              enum: ['nurse', 'caregiver', 'either'],
              description:
                'Whether a Registered Nurse (nurse), Trained Caregiver (caregiver), or either (either) best fits this parent.',
            },
            careRequestSummary: {
              type: Type.STRING,
              description:
                'A concise 1-2 sentence summary (max 280 chars) ready to pre-fill a caregiver/nurse booking request.',
            },
          },
          required: [
            'clinicalSummary',
            'whatToDo',
            'whatToEat',
            'foodsToAvoid',
            'doctorWatchSigns',
            'recommendedCareTier',
            'careRequestSummary',
          ],
        },
      },
    });

    const rawText = response.text;
    if (!rawText) {
      throw new Error('Empty response received from Gemini.');
    }

    const parsed = JSON.parse(rawText) as Partial<DoctorAdvicePayload>;
    if (
      !parsed.clinicalSummary ||
      !Array.isArray(parsed.whatToDo) ||
      !Array.isArray(parsed.whatToEat) ||
      !Array.isArray(parsed.doctorWatchSigns)
    ) {
      throw new Error('Incomplete guidance structure returned by AI model.');
    }

    const payload: DoctorAdvicePayload = {
      clinicalSummary: String(parsed.clinicalSummary),
      whatToDo: parsed.whatToDo.map(String).slice(0, 6),
      whatToEat: parsed.whatToEat.map(String).slice(0, 6),
      foodsToAvoid: Array.isArray(parsed.foodsToAvoid)
        ? parsed.foodsToAvoid.map(String).slice(0, 5)
        : [],
      doctorWatchSigns: parsed.doctorWatchSigns.map(String).slice(0, 5),
      recommendedCareTier:
        parsed.recommendedCareTier === 'nurse' || parsed.recommendedCareTier === 'caregiver'
          ? parsed.recommendedCareTier
          : 'either',
      careRequestSummary: String(parsed.careRequestSummary || condition).slice(0, 320),
    };

    res.json(payload);
  } catch (err) {
    // Log the details for Carepoint's team; show the family a simple message.
    console.error('AI Care Assistant error:', err);
    res.status(502).json({
      error: 'The AI Care Assistant could not answer right now. Please try again in a few minutes.',
    });
  }
}
