// Swappable SEO module; phase B replaces these helpers with @chirag127/seo.
import type { Metadata } from 'next';

export const SITE = {
  name: 'Oriz Documents',
  brand: 'Oriz',
  url: 'https://oriz.in',
  locale: 'en_IN',
  tagline: 'Free browser-only PDF tools, invoice generator, and ATS resume builder.',
  defaultOgImage: '/pdf/og-default.png',
} as const;

export interface Crumb {
  readonly label: string;
  readonly href: string;
}

export interface HowToStep {
  readonly title: string;
  readonly text: string;
}

export interface FaqItem {
  readonly question: string;
  readonly answer: string;
}

export interface PageMetaInput {
  readonly title: string;
  readonly description: string;
  readonly pathname: string;
  readonly noindex?: boolean;
  readonly ogImage?: string;
}

export function absoluteUrl(pathname: string): string {
  const normalized = pathname.startsWith('/') ? pathname : `/${pathname}`;
  return new URL(normalized, SITE.url).href;
}

export function buildPageMetadata(input: PageMetaInput): Metadata {
  const canonical = absoluteUrl(input.pathname);
  const ogImage = absoluteUrl(input.ogImage ?? SITE.defaultOgImage);
  const fullTitle =
    input.title === SITE.name ? `${SITE.name}: ${SITE.tagline}` : `${input.title} | ${SITE.name}`;

  return {
    title: fullTitle,
    description: input.description,
    alternates: { canonical },
    robots: input.noindex ? { index: false, follow: false } : undefined,
    openGraph: {
      siteName: SITE.name,
      locale: SITE.locale,
      type: 'website',
      title: fullTitle,
      description: input.description,
      url: canonical,
      images: [{ url: ogImage, width: 1200, height: 630 }],
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description: input.description,
      images: [ogImage],
    },
  };
}

export function buildBreadcrumbJsonLd(items: readonly Crumb[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.label,
      item: absoluteUrl(item.href),
    })),
  };
}

export function buildWebAppJsonLd(params: {
  readonly name: string;
  readonly description: string;
  readonly pathname: string;
  readonly category?: string;
}): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: `${params.name} — ${SITE.name}`,
    applicationCategory: params.category ?? 'UtilitiesApplication',
    operatingSystem: 'Any (Web Browser)',
    browserRequirements: 'Requires JavaScript',
    url: absoluteUrl(params.pathname),
    description: params.description,
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
  };
}

export function buildHowToJsonLd(params: {
  readonly name: string;
  readonly description: string;
  readonly toolName: string;
  readonly pathname: string;
  readonly steps: readonly HowToStep[];
}): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: params.name,
    description: params.description,
    url: absoluteUrl(params.pathname),
    tool: [{ '@type': 'HowToTool', name: `${params.toolName} by ${SITE.brand}` }],
    step: params.steps.map((step, index) => ({
      '@type': 'HowToStep',
      position: index + 1,
      name: step.title,
      text: step.text,
    })),
  };
}

export function buildFaqJsonLd(faqs: readonly FaqItem[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}

export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
