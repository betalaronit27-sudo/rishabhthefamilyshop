# rishabhthefamilyshop

Website for Rishabh The Family Shop.

## Getting Started

First, run the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## AI Try-On Deployment

This shop includes a try-on frontend and API integration at `app/api/try-on/route.ts`.

- For local testing, run the website with `npm run dev`.
- Run the local try-on server at the repo root with `python local_tryon_server.py`.
- Set local environment values in `.env.local`. Do not commit `.env` files.

### Important Hosting Note

Netlify cannot host a GPU-backed AI model server. Use a separate GPU-capable backend host for the AI model, and deploy the Next.js website to Vercel, Render, or another static/Node host.
