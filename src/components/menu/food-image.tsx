"use client";

import Image from "next/image";
import { ImageIcon } from "lucide-react";
import { useState } from "react";
import { isMenuImageUrl } from "@/lib/menu-images";

export function FoodImage({ url, alt }: { url: string | null; alt: string }) {
  const [failedUrl, setFailedUrl] = useState<string>();

  return (
    <span className="absolute inset-0 flex items-center justify-center bg-[#f3eadc]">
      {url && url !== failedUrl && isMenuImageUrl(url) ? (
        <Image
          src={url}
          alt={alt}
          fill
          unoptimized
          referrerPolicy="no-referrer"
          className="object-cover"
          onError={() => setFailedUrl(url)}
        />
      ) : (
        <ImageIcon
          role="img"
          aria-label="No food photograph available"
          className="h-1/3 max-h-12 w-1/3 max-w-12 text-[#a8753b]"
        />
      )}
    </span>
  );
}
