import { NextResponse } from 'next/server';

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

export async function POST(request) {
  if (!OPENAI_API_KEY) {
    return NextResponse.json({ error: 'Missing OPENAI_API_KEY in environment.' }, { status: 500 });
  }

  const formData = await request.formData();
  const image = formData.get('image');

  if (!image || !('arrayBuffer' in image)) {
    return NextResponse.json({ error: 'No image file found in the request.' }, { status: 400 });
  }

  const buffer = Buffer.from(await image.arrayBuffer());
  const dataUrl = `data:${image.type};base64,${buffer.toString('base64')}`;

  const prompt = `Extract the menu text content and the visual design metadata from this image and return ONLY valid JSON.

Requirements:
- Return exactly one JSON object that follows the schema shown below. Do NOT add any explanatory text, lists, or commentary.
- Ignore all photographs, raster illustrations, or pictures of food (do not treat them as menu items). If decorative graphics exist, describe them in the "decorations" array; do not include or transcribe photo content.
- Provide styling and layout metadata (colors, fonts, placements, spacing, alignment) that are sufficient to visually recreate the menu in a web or print layout.
- For positions or sizes, use normalized percentages (0-100) relative to the image when possible.
- Some menu items may list multiple prices for the same product (for example: base only, combo meal, premium combo). If so, return all prices in the "prices" array in the same order shown.
- If you cannot determine an exact value, give a best-guess description (e.g., "bold sans-serif", "#b33a2c" or "dark red"), or omit the field.

Schema to return (only these fields and nested objects where present):
{
  "title": "...",
  "subtitle": "...",
  "style": {
    "palette": {
      "background": "#RRGGBB or descriptive",
      "primary": "#RRGGBB",
      "secondary": "#RRGGBB",
      "text": "#RRGGBB"
    },
    "fonts": {
      "heading": "descriptive name or CSS family",
      "body": "descriptive name or CSS family",
      "accent": "descriptive name or CSS family"
    },
    "layout": {
      "columns": 1|2|3,
      "alignment": "left|center|right",
      "headerPosition": "top|center|overlay",
      "sectionSpacing": "small|medium|large",
      "itemSpacing": "small|medium|large"
    },
    "decorations": [
      {
        "type": "divider|ornament|logo|badge",
        "style": "solid|dashed|double|hand-drawn",
        "color": "#RRGGBB or descriptive",
        "position": { "x": 50, "y": 10, "w": 80, "h": 1 } // percentages optional
      }
    ]
  },
  "sections": [
    {
      "name": "Section name",
      "description": "Optional section description.",
      "position": { "x": 0, "y": 0, "w": 100, "h": 10 }, // percentages optional
      "items": [
        {
          "name": "Item name",
          "prices": ["Base price", "Combo price", "Premium combo price"],
          "priceLabels": ["Base", "Combo", "Premium"], // optional labels when available
          "description": "Item description",
          "notes": "Optional modifiers or notes",
          "position": { "x": 0, "y": 0, "w": 100, "h": 3 } // percentages optional
        }
      ]
    }
  ],
  "notes": "Any remaining visual notes or display details."
}

Only return JSON that follows the structure above. Omit any fields that are not present in the image. If the menu contains images of food or product photos, ignore them completely (do not output image data or try to transcribe them).`;

  try {
    const response = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4.1-mini',
        input: [
          { role: 'user', content: prompt },
          {
            role: 'user',
            content: [{ type: 'input_image', image_url: dataUrl }],
          },
        ],
        max_output_tokens: 3000,
      }),
    });

    if (!response.ok) {
      const body = await response.text();
      return NextResponse.json({ error: `OpenAI request failed: ${body}` }, { status: 500 });
    }

    const result = await response.json();
    const outputEntries = Array.isArray(result.output) ? result.output : [];
    const textOutput = outputEntries
      .flatMap((entry) => (Array.isArray(entry.content) ? entry.content : []))
      .map((item) => (typeof item === 'string' ? item : item.text || ''))
      .join('')
      .trim();

    const extractJsonText = (raw) => {
      let text = raw.trim();

      const fenceMatch = text.match(/```(?:json)?\n([\s\S]*?)```/i);
      if (fenceMatch) {
        text = fenceMatch[1].trim();
      }

      const jsonMatch = text.match(/({[\s\S]*}|\[[\s\S]*\])/);
      if (jsonMatch) {
        text = jsonMatch[0].trim();
      }

      return text;
    };

    const balanceBrackets = (text) => {
      const count = (str, char) => (str.match(new RegExp(`\\${char}`, 'g')) || []).length;
      const openBraces = count(text, '{');
      const closeBraces = count(text, '}');
      const openBrackets = count(text, '[');
      const closeBrackets = count(text, ']');
      let repaired = text;
      if (openBraces > closeBraces) repaired += '}'.repeat(openBraces - closeBraces);
      if (openBrackets > closeBrackets) repaired += ']'.repeat(openBrackets - closeBrackets);
      return repaired;
    };

    const cleanedOutput = extractJsonText(textOutput);

    let parsed;
    try {
      parsed = JSON.parse(cleanedOutput);
    } catch (parseError) {
      const repaired = balanceBrackets(cleanedOutput);
      try {
        parsed = JSON.parse(repaired);
      } catch (repairError) {
        return NextResponse.json({
          error: 'OpenAI returned non-JSON output. Please try another image or refresh the page.',
          raw: cleanedOutput,
        }, { status: 500 });
      }
    }

    return NextResponse.json({ result: parsed });
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Unexpected server error.' }, { status: 500 });
  }
}
