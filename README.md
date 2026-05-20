# Simple Menu JSON Editor

A minimal Next.js app for a single user to upload a menu image, extract editable menu JSON, and copy the result.

## Setup

1. Create `.env.local` in the project root.
2. Add your OpenAI API key:

```text
OPENAI_API_KEY=your_api_key_here
```

3. Install dependencies:

```bash
npm install
```

4. Run the development server:

```bash
npm run dev
```

5. Open the site at `http://localhost:3000`.

## Deploying to the web

The app is built with Next.js and can be deployed to Vercel, Render, or any host that supports Node.js/Next.js serverless apps.

### Vercel (recommended)

1. Sign in to Vercel and create a new project from this repository.
2. Add the environment variable in Vercel project settings:

```text
OPENAI_API_KEY=your_api_key_here
```

3. Deploy the project.
4. Share the generated Vercel URL with your client.

> The app uses server-side API routes to call OpenAI, so it must run on a server-enabled host rather than a pure static site.

## How it works

- Upload one menu image.
- The app sends the image to OpenAI and asks it to extract a structured menu JSON.
- The parsed JSON is displayed in an editable textarea.
- You can edit, copy, or download the JSON before using it elsewhere.

## Notes

- No database is required.
- This is meant for a single user/boss to use locally.
- Keep `.env.local` private.
