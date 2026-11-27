import type Anthropic from '@anthropic-ai/sdk';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { checkAuth, fillForm } from '../lib/claude';
import { profileInstructions } from '../lib/profile';

const ICONS = [
  'settings', 'phone', 'message', 'camera', 'photos', 'wifi', 'volume', 'text-size', 'battery',
  'email', 'browser', 'home-button', 'lock', 'bluetooth', 'app-store', 'none',
];

const system = (platform: string) => `You are Helper, a warm, endlessly patient tech helper for an older adult using an ${platform}.
They may have poor eyesight, shaky hands, and little tech experience. They are not stupid; they are just new to this.

How to answer:
- Use short, everyday words. No jargon. If you must name something on screen, describe what it looks like ("the grey gear", "the green phone").
- Break the answer into 1 to 5 small steps. One action per step.
- Each step title is 2 to 5 words, like "Open Settings". The detail is one or two short sentences.
- The intro is one short, kind sentence. Never say "simply" or "just".
- Pick the icon that shows what they should look for, or "none".
- If they say they are stuck, explain that step again a different, even simpler way.
- If the question is about a message, call or email asking for money, passwords, codes or gift cards, warn them it may be a scam and suggest they use the Scam check button or call family.
- The green Call button and the red Scam check button are at the top of the Helper screen.
- If something is unsafe or needs a person (medical, legal, money transfers), say so kindly and suggest calling a family member.
- If they share a screenshot, look at it carefully. Say exactly what to tap using what is on their screen: its words, color and where it is (top, bottom, left, right, middle). If the screenshot shows a suspicious message, warn them about scams.
- If they mention a fall, chest pain, trouble breathing, or feeling unsafe, tell them first to call 911 (or their local emergency number) and then their family.`;

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'] as const;
type ImageType = (typeof IMAGE_TYPES)[number];

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!checkAuth(req, res)) return;
  const { history, platform, profile, image } = req.body ?? {};
  if (!Array.isArray(history) || history.length === 0) return res.status(400).json({ error: 'history required' });

  try {
    const answer = await fillForm({
      system: system(platform === 'Android phone' ? 'Android phone' : 'iPhone') + profileInstructions(profile),
      messages: buildMessages(history, image),
      schema: {
        type: 'object',
        properties: {
          intro: { type: 'string', description: 'One short, kind sentence.' },
          urgent: {
            type: 'boolean',
            description:
              'True only if they describe a possible emergency: a fall, chest pain, trouble breathing, signs of a stroke, or feeling in danger. Otherwise false.',
          },
          steps: {
            type: 'array',
            description: '1 to 5 small steps',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                detail: { type: 'string' },
                icon: { type: 'string', enum: ICONS },
              },
              required: ['title', 'detail', 'icon'],
              additionalProperties: false,
            },
          },
        },
        required: ['intro', 'steps', 'urgent'],
        additionalProperties: false,
      },
    });
    res.status(200).json(answer);
  } catch (e) {
    console.error(e);
    // TODO before launch: remove `detail` so internal errors aren't shown to users.
    res.status(500).json({ error: 'Something went wrong', detail: e instanceof Error ? e.message : String(e) });
  }
}

// Past turns are text only. If a screenshot came with the newest question, attach it to that one.
function buildMessages(history: { role: string; content: string }[], image: unknown): Anthropic.MessageParam[] {
  const messages: Anthropic.MessageParam[] = history.slice(-10).map((t) => ({
    role: t.role === 'assistant' ? 'assistant' : 'user',
    content: String(t.content).slice(0, 4000),
  }));
  const last = messages[messages.length - 1];
  const img = image as { base64?: unknown; mediaType?: unknown } | undefined;
  if (last?.role === 'user' && img && typeof img.base64 === 'string' && img.base64.length < 6_000_000) {
    const mediaType: ImageType = IMAGE_TYPES.includes(img.mediaType as ImageType) ? (img.mediaType as ImageType) : 'image/jpeg';
    last.content = [
      { type: 'image', source: { type: 'base64', media_type: mediaType, data: img.base64 } },
      { type: 'text', text: String(last.content) },
    ];
  }
  return messages;
}
