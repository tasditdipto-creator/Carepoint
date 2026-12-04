import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import { checkAiAccess, registerStaffRoutes } from './server/admin.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  registerStaffRoutes(app);

  app.post('/api/ai-doctor-advice', async (req: Request, res: Response) => {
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

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error:
          'AI Parent Doctor is unavailable right now because GEMINI_API_KEY is not configured on the server.',
      });
      return;
    }

    // Signed-in users with an active care case (or staff) only, within the daily limit.
    if (!(await checkAiAccess(req, res))) return;

    try {
      const ai = new GoogleGenAI({ apiKey });

      const promptParts = [
        `Parent Profile / Age: ${parentAge}`,
        `Primary Condition or Care Concern: ${condition}`,
        symptoms ? `Current Symptoms or Recent Vitals: ${symptoms}` : '',
        dietaryPreference ? `Dietary Preference / Texture Needs: ${dietaryPreference}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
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
      console.error('AI Parent Doctor error:', err);
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Unable to reach AI Parent Doctor service.';
      res.status(502).json({
        error: `Could not generate AI Doctor guidance: ${message}`,
      });
    }
  });

  if (isProduction) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);

    app.use('*', async (req: Request, res: Response, next: (err?: unknown) => void) => {
      if (req.originalUrl.startsWith('/api/')) {
        next();
        return;
      }
      try {
        const indexPath = path.resolve(__dirname, 'index.html');
        let template = fs.readFileSync(indexPath, 'utf-8');
        template = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Carepoint server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
