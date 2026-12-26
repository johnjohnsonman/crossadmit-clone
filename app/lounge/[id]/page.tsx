import type { Metadata } from "next";
import { notFound } from "next/navigation";
import StructuredData from "@/components/StructuredData";
import CommunityPostDetailClient from "@/components/CommunityPostDetailClient";
import { getCommunityPostById, queryCommunityFeed } from "@/lib/communityStore";
import { sanitizeCommunityPost } from "@/lib/communityTypes";

const BASE_URL = "https://www.crossadmit.com";

export const revalidate = 60;

interface PageProps {
  params: Promise<{ id: string }> | { id: string };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await Promise.resolve(params);
  const post = await getCommunityPostById(decodeURIComponent(id), false);
  if (!post) {
    return {
      title: "Post Not Found | CrossAdmit Community",
      robots: { index: false, follow: true },
    };
  }

  const uniLabel =
    post.locale === "ko"
      ? post.universityNameKo || post.universityNameEn
      : post.universityNameEn || post.universityNameKo;

  const title = uniLabel
    ? `${post.title} — ${uniLabel} | CrossAdmit`
    : `${post.title} | CrossAdmit Community`;
  const description = post.content.replace(/\s+/g, " ").trim().slice(0, 155);

  // Google 2026 Quality Gate: only index substantial discussions (no thin 1-liner indexing bloat!)
  const totalPollVotes = post.poll
    ? post.poll.options.reduce((s, o) => s + o.votes, 0)
    : 0;
  const isIndexable =
    post.content.trim().length >= 90 ||
    post.comments.length >= 2 ||
    totalPollVotes >= 10;

  return {
    title,
    description,
    alternates: { canonical: `${BASE_URL}/lounge/${encodeURIComponent(post.id)}` },
    robots: { index: isIndexable, follow: true },
    openGraph: {
      title,
      description,
      url: `${BASE_URL}/lounge/${encodeURIComponent(post.id)}`,
      siteName: "CrossAdmit",
      type: "article",
    },
  };
}

export default async function CommunityPostDetailPage({ params }: PageProps) {
  const { id } = await Promise.resolve(params);
  const rawPost = await getCommunityPostById(decodeURIComponent(id), true);
  if (!rawPost) notFound();

  const post = sanitizeCommunityPost(rawPost);
  const relatedFeed = await queryCommunityFeed({
    locale: post.locale,
    school: post.universitySlug || undefined,
    board: post.universitySlug ? "all" : post.board,
    limit: 6,
  });
  const related = relatedFeed.posts.filter((p) => p.id !== post.id).slice(0, 5);

  // Reddit-style DiscussionForumPosting structured data for rich Google SERP snippets
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "DiscussionForumPosting",
    headline: post.title,
    text: post.content,
    url: `${BASE_URL}/lounge/${encodeURIComponent(post.id)}`,
    datePublished: post.createdAt,
    author: {
      "@type": "Person",
      name: post.author,
    },
    interactionStatistic: [
      {
        "@type": "InteractionCounter",
        interactionType: "https://schema.org/LikeAction",
        userInteractionCount: post.likes,
      },
      {
        "@type": "InteractionCounter",
        interactionType: "https://schema.org/CommentAction",
        userInteractionCount: post.comments.length,
      },
    ],
    ...(post.comments.length > 0
      ? {
          comment: post.comments.slice(0, 10).map((c) => ({
            "@type": "Comment",
            text: c.text,
            dateCreated: c.createdAt,
            author: { "@type": "Person", name: c.author },
            upvoteCount: c.likes,
          })),
        }
      : {}),
  };

  return (
    <>
      <StructuredData data={jsonLd} />
      <CommunityPostDetailClient
        initialPost={post}
        initialRelated={related}
        ssrLang={post.locale}
      />
    </>
  );
}
