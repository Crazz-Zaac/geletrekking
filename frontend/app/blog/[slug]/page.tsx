import type { Metadata } from 'next';
import { cache } from 'react';
import { getAdminAbout, getBlogBySlug, getBlogs, type UiBlogPost } from '@/lib/api';
import { authorPath, findAuthor } from '@/lib/authors';
import { extractBlogFaqs } from '@/lib/blog-faq';
import BlogPostClient from './BlogPostClient';
import { notFound, permanentRedirect } from 'next/navigation';
import { JsonLd } from '@/components/json-ld';
import { articleJsonLd, breadcrumbJsonLd, buildMetadata, faqJsonLd, truncateDescription } from '@/lib/seo';

export const dynamic = 'force-dynamic';

interface BlogPostPageProps {
  params: Promise<{ slug: string }>;
}

// Team members with an author page; a post's byline links there when the names match.
const loadTeam = cache(async () => (await getAdminAbout().catch(() => null))?.teamMembers || []);

async function loadBlog(slug: string) {
  let post: UiBlogPost | null = null;
  let allPosts: UiBlogPost[] = [];

  try {
    const [apiPost, apiPosts] = await Promise.all([getBlogBySlug(slug), getBlogs()]);
    post = apiPost;
    allPosts = apiPosts;
  } catch {
    // API helpers only return backend blog content.
  }

  return { post, allPosts };
}

export async function generateMetadata({ params }: BlogPostPageProps): Promise<Metadata> {
  const { slug } = await params;
  const { post } = await loadBlog(slug);

  if (!post) {
    return buildMetadata({
      title: 'Blog Post Not Found',
      description: 'This Gele Trekking blog post could not be found.',
      path: `/blog/${slug}`,
    });
  }

  return buildMetadata({
    title: post.title,
    description: truncateDescription(post.excerpt || post.content, `Read ${post.title} from Gele Trekking.`),
    path: `/blog/${post.slug}`,
    image: post.image,
    type: 'article',
    publishedTime: post.date,
    modifiedTime: post.updatedAt || post.date,
    tags: post.hashtags,
  });
}

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const { slug } = await params;

  const { post, allPosts } = await loadBlog(slug);

  if (!post) {
    notFound();
  }

  // Reached through an earlier address of this post: send readers (and search engines) to the current one.
  if (post.slug && post.slug !== slug) {
    permanentRedirect(`/blog/${encodeURIComponent(post.slug)}`);
  }

  const author = findAuthor(await loadTeam(), post.author);
  const authorHref = author ? authorPath(author.name) : undefined;

  return (
    <>
      <JsonLd data={[
        articleJsonLd(post, `/blog/${post.slug}`, authorHref),
        faqJsonLd(extractBlogFaqs(post.content)),
        breadcrumbJsonLd([
          { name: 'Home', path: '/' },
          { name: 'Blog', path: '/blog' },
          { name: post.title, path: `/blog/${post.slug}` },
        ]),
      ]} />
      <BlogPostClient post={post} allPosts={allPosts} authorHref={authorHref} />
    </>
  );
}
