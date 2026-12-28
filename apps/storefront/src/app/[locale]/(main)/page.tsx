import {
  BannerSection,
  BlogSection,
  HeroCarousel,
  SlimBanner,
  HomeCategories,
  MobileCategories,
  ProductShelf,
  ShopByStyleSection,
} from "@/components/sections"
import { ForYouShelf } from "@/components/sections/ForYouShelf/ForYouShelf"
import { HomeFeed } from "@/components/sections/HomeFeed/HomeFeed"

import type { Metadata } from "next"
import { headers } from "next/headers"
import Script from "next/script"
import { listRegions } from "@/lib/data/regions"
import { getRankedProductIds } from "@/lib/data/feed"
import {
  buildHreflangAlternates,
  getStorefrontLocales,
  toHreflang,
} from "@/lib/helpers/hreflang"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await params

  const headersList = await headers()
  const host = headersList.get("host")
  const protocol = headersList.get("x-forwarded-proto") || "https"
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || `${protocol}://${host}`

  let locales: string[] = []
  try {
    locales = getStorefrontLocales(await listRegions())
  } catch {
    locales = [locale]
  }

  const { canonical, languages } = buildHreflangAlternates({
    baseUrl,
    path: "",
    locale,
    locales,
  })

  const title = "Home"
  const siteName =
    process.env.NEXT_PUBLIC_SITE_NAME || "Hybreed"
  const description =
    process.env.NEXT_PUBLIC_SITE_DESCRIPTION ||
    "Marketplace for Cameroon - buy, sell, and bid on everything. Every order protected by Hybreed Escrow."
  const ogImage = "/images/hero/banner-desktop-home.png"

  return {
    title,
    description,
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-video-preview": -1,
        "max-snippet": -1,
      },
    },
    alternates: {
      canonical,
      languages,
    },
    openGraph: {
      title: siteName,
      description,
      url: canonical,
      siteName,
      type: "website",
      images: [
        {
          url: ogImage.startsWith("http") ? ogImage : `${baseUrl}${ogImage}`,
          width: 1200,
          height: 630,
          alt: siteName,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: siteName,
      description,
      images: [ogImage.startsWith("http") ? ogImage : `${baseUrl}${ogImage}`],
    },
  }
}

export default async function Home({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params

  const headersList = await headers()
  const host = headersList.get("host")
  const protocol = headersList.get("x-forwarded-proto") || "https"
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || `${protocol}://${host}`

  const siteName = process.env.NEXT_PUBLIC_SITE_NAME || "Hybreed"

  const region = (await listRegions().catch(() => []))?.[0]
  const rankedIds = await getRankedProductIds({
    limit: 20,
    regionId: region?.id,
  }).catch(() => [])

  return (
    <main className="flex flex-col gap-8 row-start-2 items-center sm:items-start text-primary">
      <link
        rel="preload"
        as="image"
        href="/images/hero/Image.jpg"
        imageSrcSet="/images/hero/Image.jpg 700w"
        imageSizes="(min-width: 1024px) 50vw, 100vw"
      />
      <Script
        id="ld-org"
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Organization",
            name: siteName,
            url: `${baseUrl}/${locale}`,
            logo: `${baseUrl}/favicon.ico`,
          }),
        }}
      />
      <Script
        id="ld-website"
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebSite",
            name: siteName,
            url: `${baseUrl}/${locale}`,
            inLanguage: toHreflang(locale),
          }),
        }}
      />

      <SlimBanner />
      <HeroCarousel />
      <MobileCategories />
      <div className="px-[5px] lg:px-10 w-full">
        <HomeCategories heading="Shop by category" />
      </div>
      <ProductShelf
        locale={locale}
        withLocation
        rankedIds={rankedIds.slice(0, 10)}
      />
      <ForYouShelf locale={locale} />
      <BannerSection />
      <ProductShelf
        heading="More to love"
        locale={locale}
        rankedIds={rankedIds.slice(10, 20)}
      />
      <ShopByStyleSection />
      <BlogSection />
      <HomeFeed excludeIds={rankedIds} regionId={region?.id} />
    </main>
  )
}
