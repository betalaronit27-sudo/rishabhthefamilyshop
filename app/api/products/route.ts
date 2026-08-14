import { NextRequest, NextResponse } from "next/server";
import { getProducts, removeProduct, replaceProducts, upsertProduct } from "@/lib/product-store";
import { isOwnerRequest, isSameOriginRequest } from "@/lib/owner-auth";
import type { Product } from "@/src/components/store/useStore";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function unauthorized() {
  return NextResponse.json({ message: "Owner access required." }, { status: 403 });
}

export async function GET() {
  try {
    const products = await getProducts();
    return NextResponse.json({ products });
  } catch (error) {
    return NextResponse.json({ message: (error as Error).message, products: [] }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ message: "Invalid request origin." }, { status: 403 });
  }

  if (!await isOwnerRequest(request)) {
    return unauthorized();
  }

  try {
    const body = await request.json();
    const products = await replaceProducts(Array.isArray(body.products) ? body.products : []);
    return NextResponse.json({ products });
  } catch (error) {
    return NextResponse.json({ message: (error as Error).message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ message: "Invalid request origin." }, { status: 403 });
  }

  if (!await isOwnerRequest(request)) {
    return unauthorized();
  }

  try {
    const product = (await request.json()) as Product;
    const savedProduct = await upsertProduct(product);

    return NextResponse.json({ product: savedProduct });
  } catch (error) {
    return NextResponse.json({ message: (error as Error).message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ message: "Invalid request origin." }, { status: 403 });
  }

  if (!await isOwnerRequest(request)) {
    return unauthorized();
  }

  try {
    const { searchParams } = request.nextUrl;
    const id = searchParams.get("id");

    if (!id) {
      const products = await replaceProducts([]);
      return NextResponse.json({ products });
    }

    const products = await removeProduct(id);

    return NextResponse.json({ id, products });
  } catch (error) {
    return NextResponse.json({ message: (error as Error).message }, { status: 500 });
  }
}
