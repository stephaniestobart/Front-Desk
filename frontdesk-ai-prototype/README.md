# FrontDesk AI — SMB Agent & Owner Control Prototype

An interactive portfolio prototype built with **React, TypeScript, Tailwind CSS, and Gemini 2.5 Flash** demonstrating headless customer-communications agents (SMS, Email, Live Call) paired with 2-tap owner takeover, instant undo, and live-editable system instructions.

## Quick Start (Local)

```bash
npm install
npm run dev
```

*(Note: Locally without Vercel CLI, the app automatically runs in Interactive Sandbox mode so every scenario and live rule edit works immediately. Deploy to Vercel with `GEMINI_API_KEY` for live Gemini 2.5 Flash inference.)*

## Deploy to Vercel in 2 Minutes

1. Create a new GitHub repository and push all files in this folder to `main`.
2. In **Vercel**, click **Add New → Project** and import your repository (Framework Preset: **Vite**).
3. Under **Environment Variables**, add:
   - Key: `GEMINI_API_KEY`
   - Value: your Gemini API key from Google AI Studio
4. Click **Deploy**. Your `/api/agent` serverless function and Vite frontend will go live automatically.
