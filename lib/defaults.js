export const DEFAULT_SETTINGS = {
  businessName: 'Academical',
  assistantName: 'Academical Assistant',
  aiEnabled: true,
  pauseAfterHandoff: true,
  tone: 'friendly',
  salesNumber: '',
  handoffMessage:
    "Thanks for your interest! 🙌 I've passed your request to our sales desk. You can also message them directly here: {link} and they'll sort you out quickly.",
  geminiModel: '',
  knowledge: `ABOUT ACADEMICAL
Academical helps students and aspirants with admission guidance, exam registration help and e-pins.

WHAT WE HELP WITH (edit this list to match your real services)
- Admission questions: requirements, cut-off marks, deadlines, how to apply
- Exam registration and result checking guidance
- E-pins (result checker pins, registration pins etc.)

RULES FOR THE ASSISTANT
- Never invent prices, dates or requirements. If you are not sure, say a team member will confirm.
- Anything about buying, paying or ordering an e-pin is handled by the sales desk, not by you.
- Keep answers short and easy to understand.

OFFICE HOURS
Monday to Saturday, 8am to 6pm.`,
  corrections: [],
};

export const TONES = {
  friendly: 'warm, friendly and relaxed, like a helpful senior student',
  professional: 'polite, clear and professional',
  playful: 'upbeat, casual and encouraging, with the occasional emoji',
};
