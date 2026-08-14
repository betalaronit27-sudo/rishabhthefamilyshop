import { NextResponse } from 'next/server';

const trendResponses = {
  women: [
    'Earthy toned sarees with handcrafted embroidery',
    'Structured blazers paired with flowing skirts',
    'Soft linen kurtis in neutral shades for daily wear'
  ],
  men: [
    'Relaxed-fit trousers with lightweight jackets',
    'Layered monochrome looks using cotton and denim',
    'Minimalist accessories with smart-casual shirts'
  ],
  kids: [
    'Bright pastel sets with playful prints',
    'Comfort-first athleisure looks for daily play',
    'Soft cotton frocks with fun embroidery details'
  ],
  sales: [
    'Revenue is strongest on weekends, especially for family and seasonal items.',
    'New arrivals and trending collections are lifting average order values.',
    'Focus on curated best-sellers and bundle offers to keep momentum.'
  ]
};

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { prompt } = body;

    if (!prompt) {
      return NextResponse.json({ error: 'Prompt is required.' }, { status: 400 });
    }

    const lowerPrompt = prompt.toLowerCase();
    let responseText = trendResponses.sales.join('\n');

    if (lowerPrompt.includes('women')) {
      responseText = trendResponses.women.map(item => `• ${item}`).join('\n');
    } else if (lowerPrompt.includes('men')) {
      responseText = trendResponses.men.map(item => `• ${item}`).join('\n');
    } else if (lowerPrompt.includes('kids')) {
      responseText = trendResponses.kids.map(item => `• ${item}`).join('\n');
    }

    return NextResponse.json({ text: responseText });
  } catch (error) {
    console.error('Get trends route error:', error);
    return NextResponse.json({ error: 'Failed to fetch trends.' }, { status: 500 });
  }
}
