import { serializeJsonLd } from '@/lib/seo';

interface JsonLdProps {
  readonly items: readonly Record<string, unknown>[];
}

export function JsonLdScripts({ items }: JsonLdProps) {
  return (
    <>
      {items.map((item, index) => (
        <script
          // biome-ignore lint/suspicious/noArrayIndexKey: static build-time JSON-LD list
          key={index}
          type="application/ld+json"
          // biome-ignore lint/security/noDangerouslySetInnerHtml: escaped JSON-LD
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(item) }}
        />
      ))}
    </>
  );
}
