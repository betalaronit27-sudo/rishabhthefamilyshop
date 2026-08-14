This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## AI Try-On Deployment

This shop already includes a try-on frontend and API integration at `app/api/try-on/route.ts`.

- For local testing, run the website with `npm run dev`.
- Run the local try-on server at the repo root with `python local_tryon_server.py`.
- Set `LOCAL_TRYON_API_URL=http://127.0.0.1:7860/try-on` in `.env.local`.

### Setting up Real AI Models

To use actual virtual try-on instead of placeholders:

1. **OOTDiffusion Setup** (Recommended):
   ```bash
   bash setup_ootd.sh
   ```
   Then download models from Hugging Face and place in `OOTDiffusion/checkpoints/`.

2. **Replicate Hosted** (No GPU needed):
   Set `REPLICATE_API_TOKEN` in `.env.local` for cloud-based IDM-VTON.

### Important hosting note

Netlify cannot host a GPU-backed AI model server. Use a separate GPU-capable backend host for the AI model, and deploy the Next.js website to Vercel, Render, or another static/Node host. The frontend can still call the local or remote AI backend through the `/api/try-on` flow.
