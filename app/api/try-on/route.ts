import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

interface TryOnRequest {
  customerImage?: string;
  productImage?: string;
  productName?: string;
  productCategory?: string;
  productDescription?: string;
}

const pickImageFromResponse = (data: unknown): string | null => {
  if (!data || typeof data !== 'object') return null;

  const record = data as Record<string, unknown>;
  const candidates = [
    record.imageUrl,
    record.image,
    record.output,
    record.result,
    record.generatedImage,
  ];

  for (const candidate of candidates) {
    if (typeof candidate === 'string') return candidate;
  }

  if (Array.isArray(record.data)) {
    const first = record.data[0];
    if (typeof first === 'string') return first;
    if (first && typeof first === 'object') {
      return pickImageFromResponse(first);
    }
  }

  return null;
};

const readConfiguredValue = (value: string | undefined, placeholders: string[]) => {
  const trimmed = value?.trim();
  if (!trimmed || placeholders.includes(trimmed)) return '';
  return trimmed;
};

const normalizeTryOnCategory = (category?: string, productName?: string) => {
  const text = `${category || ''} ${productName || ''}`.toLowerCase();

  if (text.includes('dress') || text.includes('saree') || text.includes('gown') || text.includes('kurti')) {
    return 'dresses';
  }

  if (text.includes('pant') || text.includes('jean') || text.includes('short') || text.includes('skirt')) {
    return 'lower_body';
  }

  return 'upper_body';
};

const runLocalTryOn = async (body: TryOnRequest, localTryOnUrl: string) => {
  const response = await fetch(localTryOnUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      person_image: body.customerImage,
      garment_image: body.productImage,
      customerImage: body.customerImage,
      productImage: body.productImage,
      cloth_image: body.productImage,
      productName: body.productName,
      category: body.productCategory,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || data.message || 'Local AI try-on server failed.');
  }

  const imageUrl = pickImageFromResponse(data);
  if (!imageUrl) {
    throw new Error('Local AI try-on server did not return an image.');
  }

  return imageUrl;
};

const runReplicateTryOn = async (body: TryOnRequest, token: string) => {
  const version = process.env.REPLICATE_IDM_VTON_VERSION || '906425dbca90663ff5427624839572cc56ea7d380343d13e2a4c4b09d3f0c30f';
  const category = normalizeTryOnCategory(body.productCategory, body.productName);
  const garmentDescription = [
    body.productName,
    body.productCategory,
    body.productDescription,
  ].filter(Boolean).join(' - ') || 'fashion garment';

  const createResponse = await fetch('https://api.replicate.com/v1/predictions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Prefer: 'wait=55',
      'Cancel-After': '90s',
    },
    body: JSON.stringify({
      version,
      input: {
        human_img: body.customerImage,
        garm_img: body.productImage,
        garment_des: garmentDescription,
        category,
        crop: true,
        steps: 30,
        seed: Math.floor(Math.random() * 100000),
      },
    }),
  });

  const prediction = await createResponse.json();

  if (!createResponse.ok) {
    throw new Error(prediction.detail || prediction.error || 'Hosted try-on model failed to start.');
  }

  let currentPrediction = prediction;
  for (let attempt = 0; attempt < 18; attempt += 1) {
    const imageUrl = pickImageFromResponse(currentPrediction);
    if (imageUrl && (currentPrediction.status === 'succeeded' || currentPrediction.status === 'successful' || !currentPrediction.status)) {
      return imageUrl;
    }

    if (currentPrediction.status === 'failed' || currentPrediction.status === 'canceled') {
      throw new Error(currentPrediction.error || 'Hosted try-on model failed.');
    }

    const getUrl = currentPrediction.urls?.get;
    if (!getUrl) break;

    await new Promise((resolve) => setTimeout(resolve, 2000));
    const pollResponse = await fetch(getUrl, {
      headers: { Authorization: `Bearer ${token}` },
    });
    currentPrediction = await pollResponse.json();
  }

  const imageUrl = pickImageFromResponse(currentPrediction);
  if (!imageUrl) {
    throw new Error('Hosted try-on model did not return an image in time.');
  }

  return imageUrl;
};

export async function POST(request: Request) {
  const localTryOnUrl = readConfiguredValue(process.env.LOCAL_TRYON_API_URL, []);
  const replicateToken = readConfiguredValue(process.env.REPLICATE_API_TOKEN, [
    'your_replicate_api_token',
    'your-token',
  ]);

  try {
    const body = await request.json() as TryOnRequest;
    const { customerImage, productImage } = body;
    const providerErrors: string[] = [];

    if (!customerImage || !productImage) {
      return NextResponse.json(
        { error: 'Customer image and product image are required.' },
        { status: 400 },
      );
    }

    if (localTryOnUrl) {
      try {
        const imageUrl = await runLocalTryOn(body, localTryOnUrl);
        return NextResponse.json({ imageUrl, provider: 'local' });
      } catch (error) {
        providerErrors.push(`Local model: ${error instanceof Error ? error.message : 'failed'}`);
      }
    }

    if (replicateToken) {
      try {
        const imageUrl = await runReplicateTryOn(body, replicateToken);
        return NextResponse.json({ imageUrl, provider: 'replicate-idm-vton' });
      } catch (error) {
        providerErrors.push(`Hosted IDM-VTON: ${error instanceof Error ? error.message : 'failed'}`);
      }
    }

    return NextResponse.json(
      {
        error: providerErrors.length > 0
          ? `Try-on providers failed. ${providerErrors.join(' ')}`
          : 'Try-on AI is not configured. Add LOCAL_TRYON_API_URL for your own free local model, or REPLICATE_API_TOKEN to use hosted IDM-VTON.',
      },
      { status: providerErrors.length > 0 ? 502 : 503 },
    );
  } catch (error) {
    console.error('Try-on generation error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Could not generate try-on image.' },
      { status: 502 },
    );
  }
}
