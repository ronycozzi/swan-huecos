import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/site-url';

export default function robots(): MetadataRoute.Robots {
  return {
    // `/admin` already sends `noindex,nofollow`. Let crawlers read that
    // directive: blocking it in robots.txt can prevent Google from seeing
    // the noindex and still leave an externally linked URL discoverable.
    rules: { userAgent: '*', allow: '/', disallow: ['/api/'] },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
