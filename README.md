# Paper and Peach

Workspace for **Paper and Peach** — a custom pins (button badges) and stickers e-commerce brand featuring an interactive Design Studio and online Photobooth.

This repository keeps the existing Next.js website at the repository root (preserving full Vercel deployment compatibility) alongside a dedicated `business-proposal/` workspace.

---

## Workspace Structure

```text
paper-and-peach/
├── src/                        # Next.js App Router source code (app, components, hooks, lib, store, types)
├── public/                     # Static assets (logos, favicon, icons, SVGs)
├── data/                       # Local runtime order & design data (gitignored)
├── supabase/                   # Database schema (schema.sql)
├── business-proposal/          # Business plan proposal workspace
│   ├── research/               # Market research, competitor analysis, customer insights
│   ├── documents/              # Proposal drafts, outlines, and final proposal documents
│   ├── financial/              # Financial models, pricing, COGS, and projections
│   └── references/             # Official guidelines (e.g., SISTEMATIKA PROPOSAL BUSINESS PLAN.pdf) & references
├── brandGuidelines.md          # Paper and Peach visual identity & brand rules
├── gemini.md                   # Product specification & feature requirements
├── package.json                # Next.js project manifest and scripts
├── next.config.ts              # Next.js configuration
├── tsconfig.json               # TypeScript configuration
└── README.md                   # Workspace documentation
```

---

## Business Proposal Workspace

The `business-proposal/` directory organizes all business plan deliverables separately from the production website:

- `business-proposal/research/` — Industry research, target market analysis, and competitive benchmarks.
- `business-proposal/documents/` — Working drafts, section manuscripts, and final proposal documents.
- `business-proposal/financial/` — Unit economics, cost structures, break-even analysis, and financial projections.
- `business-proposal/references/` — Required proposal guidelines (place `SISTEMATIKA PROPOSAL BUSINESS PLAN.pdf` here) and supporting reference materials.

---

## Paper and Peach Website

This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app), built with React, TypeScript, Tailwind CSS, Konva/Fabric canvas tools, Zustand, and Supabase.

### Key Directories

- `src/app/` — App Router pages (`shop`, `studio`, `photobooth`, `cart`, `checkout`, `account`, `admin`, `size-guide`) and API routes (`api/`).
- `src/components/` — Modular UI components grouped by domain (`home`, `shop`, `studio`, `photobooth`, `admin`, `layout`, `ui`).
- `src/lib/` — Pricing, shipping, photo composition, studio actions, server order repository, and Supabase clients.
- `src/store/` — Client state stores (`useCartStore`, `useOrderStore`, `useStudioStore`).
- `supabase/schema.sql` — Database schema for Supabase setup.

### Environment Setup

Copy `.env.example` to `.env.local` and fill in your local configuration values. Never commit `.env.local` or secret credentials to version control.

### Available Scripts

- `npm run dev` — Start the Next.js development server.
- `npm run build` — Create an optimized production build.
- `npm run start` — Run the production server.
- `npm run lint` — Run ESLint checks.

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
