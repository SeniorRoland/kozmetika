/* eslint-disable @next/next/no-img-element -- a képek már kicsinyítve, WebP-ként, CDN-cache-sel érkeznek */
import { imageUrl, type TreatmentImage } from "@/lib/images";

export default function TreatmentPicture({
  image,
  size = "thumb",
  fallbackAlt,
  className = "",
  eager = false,
}: {
  image: TreatmentImage;
  size?: "large" | "thumb";
  fallbackAlt: string;
  className?: string;
  eager?: boolean;
}) {
  const scale = size === "thumb" ? Math.min(1, 640 / Math.max(image.width, image.height)) : 1;
  return (
    <img
      src={imageUrl(image, size)}
      alt={image.alt || fallbackAlt}
      width={Math.round(image.width * scale)}
      height={Math.round(image.height * scale)}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      className={className}
    />
  );
}
