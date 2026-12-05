import 'server-only';
import cslb from '@/content/blog/authored/cslb-foreign-credential-evaluation.json';
import type { OfficeId } from '@/lib/contact';
import type { Locale } from '@/i18n/routing';

export type ArticleImage = {
  src: string;
  alt: string;
  width: number;
  height: number;
  caption: string;
  objectPosition?: string;
};

export type AuthoredPost = {
  slug: string;
  locale: Locale;
  title: string;
  description: string;
  introduction: string;
  reviewedAt: string;
  aiQuestion: string;
  leadImage?: ArticleImage;
  sections: { id: string; title: string; html: string; image?: ArticleImage }[];
  inquiry: {
    office: OfficeId;
    title: string;
    introduction: string;
    details: string[];
    notice: string;
  };
};

// Kept outside the generated legacy registry so imports never replace new prose.
const authoredPosts: Record<string, AuthoredPost> = {
  [cslb.slug]: cslb as AuthoredPost,
};

export function getAuthoredPost(slug: string): AuthoredPost | undefined {
  return authoredPosts[slug];
}
