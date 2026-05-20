import { NextResponse } from 'next/server';

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

export async function POST(request) {
  if (!OPENAI_API_KEY) {
    return NextResponse.json({ error: 'Missing OPENAI_API_KEY in environment.' }, { status: 500 });
  }

  let body;
  try {
    body = await request.json();
  } catch (err) {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const menu = body.menu;
  if (!menu) {
    return NextResponse.json({ error: 'Missing menu payload.' }, { status: 400 });
  }

  const prompt = `Generate a clean restaurant menu image from this JSON data.
Use item names, descriptions, and all listed prices.
If priceLabels exist, render each price variant with that label.
Do not include photographs of food; render a stylized text-based menu layout only.
Use style metadata for colors, fonts, and layout when available.

Menu JSON:
${JSON.stringify(menu, null, 2)}`;

  try {
    const response = await fetch('https://api.openai.com/v1/images/generations', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-image-2',
        prompt,
        size: '1024x1024',
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      return NextResponse.json({ error: `OpenAI image generation failed: ${errorText}` }, { status: 500 });
    }

    const data = await response.json();
    const imageUrl = data?.data?.[0]?.url;
    const b64 = data?.data?.[0]?.b64_json;

    if (!imageUrl && !b64) {
      return NextResponse.json({ error: 'OpenAI did not return an image.' }, { status: 500 });
    }

    return NextResponse.json({ image: imageUrl || `data:image/png;base64,${b64}` });
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Unexpected server error.' }, { status: 500 });
  }
}
